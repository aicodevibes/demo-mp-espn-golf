import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createPlayerSummaryStore,
  buildPlayerSummaryCacheKey,
} from '../playerSummaryStore';
import { ESPNCompetitor } from '@/types/espn';

function makeLiveCompetitor(id: string, name: string, thru: number, score: string): ESPNCompetitor {
  return {
    id,
    score,
    athlete: { id, displayName: name },
    status: {
      period: 2,
      thru,
      type: { state: 'in', completed: thru === 18 },
    },
  } as ESPNCompetitor;
}

describe('PlayerSummaryStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-10T14:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps unchanged live golfer fingerprint fresh across 35s polls up to 120s, then re-fetches immediately on fingerprint change or after 120s', async () => {
    const fetchSpy = vi.fn().mockImplementation((url: string) => {
      const id = /playerId=([^&]+)/.exec(url)?.[1] ?? 'p1';
      return Promise.resolve({
        ok: true,
        json: async () => ({
          profile: { id, displayName: 'Scottie Scheffler' },
          rounds: [{ period: 2, displayValue: '-4', linescores: [] }],
        }),
      });
    });

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const compHole8 = makeLiveCompetitor('4397140', 'Scottie Scheffler', 8, '-4');

    const first = await store.getSummary({
      eventId: '401811963',
      competitor: compHole8,
      season: 2026,
    });
    expect(first.fromCache).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // 35s later (first adaptive poll), fingerprint unchanged -> cache hit, 0 fetches
    vi.advanceTimersByTime(35_000);
    expect(store.shouldFetch('401811963', compHole8, 2026)).toBe(false);
    const second = await store.getSummary({
      eventId: '401811963',
      competitor: compHole8,
      season: 2026,
    });
    expect(second.fromCache).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // 70s total (second adaptive poll), fingerprint still unchanged -> cache hit
    vi.advanceTimersByTime(35_000);
    const third = await store.getSummary({
      eventId: '401811963',
      competitor: compHole8,
      season: 2026,
    });
    expect(third.fromCache).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Golfer completes hole 9 and moves to -5 -> immediate invalidation despite < 120s
    const compHole9 = makeLiveCompetitor('4397140', 'Scottie Scheffler', 9, '-5');
    expect(store.shouldFetch('401811963', compHole9, 2026)).toBe(true);
    const fourth = await store.getSummary({
      eventId: '401811963',
      competitor: compHole9,
      season: 2026,
    });
    expect(fourth.fromCache).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Advance past 120s idle TTL -> expires even with identical fingerprint
    vi.advanceTimersByTime(120_000);
    expect(store.shouldFetch('401811963', compHole9, 2026)).toBe(true);
    await store.getSummary({
      eventId: '401811963',
      competitor: compHole9,
      season: 2026,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('uses relaxed 300s TTL for completed golfers (thru 18) even while tournament state is in progress', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        profile: { id: '3470', displayName: 'Rory McIlroy' },
        rounds: [{ period: 2, displayValue: '-3', linescores: [] }],
      }),
    });

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const finishedComp = makeLiveCompetitor('3470', 'Rory McIlroy', 18, '-3');
    await store.getSummary({ eventId: '401811963', competitor: finishedComp, season: 2026 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // At 200s (> 120s live idle TTL, < 300s relaxed TTL), completed golfer stays fresh
    vi.advanceTimersByTime(200_000);
    expect(store.shouldFetch('401811963', finishedComp, 2026)).toBe(false);
    const hit = await store.getSummary({ eventId: '401811963', competitor: finishedComp, season: 2026 });
    expect(hit.fromCache).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // At 300s total, relaxed TTL expires
    vi.advanceTimersByTime(100_000);
    expect(store.shouldFetch('401811963', finishedComp, 2026)).toBe(true);
  });

  it('coalesces in-flight requests symmetrically in both directions and only aborts upstream when all waiters abort', async () => {
    let resolvePending!: (value: unknown) => void;
    let capturedSignal: AbortSignal | null | undefined;

    const fetchSpy = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal;
      return new Promise((resolve) => {
        resolvePending = resolve;
      });
    });

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const comp = makeLiveCompetitor('111', 'Golfer A', 5, '-1');

    // Direction 1: hook (with signal) starts first, prefetch joins second
    const hookController = new AbortController();
    const hookPromise = store.getSummary({
      eventId: '401811963',
      competitor: comp,
      season: 2026,
      signal: hookController.signal,
    });
    const prefetchPromise = store.prefetchOne('401811963', comp, 2026);

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Hook aborts while prefetch is still waiting -> upstream fetch must NOT abort
    hookController.abort();
    expect(capturedSignal?.aborted).toBe(false);

    resolvePending({
      ok: true,
      json: async () => ({
        profile: { id: '111', displayName: 'Golfer A' },
        rounds: [{ period: 2, displayValue: '-1', linescores: [] }],
      }),
    });

    const [, prefetched] = await Promise.all([hookPromise, prefetchPromise]);
    expect(prefetched?.player.displayName).toBe('Golfer A');
    expect(store.getCached(buildPlayerSummaryCacheKey('401811963', '111', 2026))).toBeDefined();

    // Direction 2: sole hook waiter aborts -> upstream signal MUST abort
    store.clear();
    const soleController = new AbortController();
    const solePromise = store.getSummary({
      eventId: '401811963',
      competitor: comp,
      season: 2026,
      signal: soleController.signal,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(capturedSignal?.aborted).toBe(false);

    soleController.abort();
    expect(capturedSignal?.aborted).toBe(true);

    // Resolve lingering mock promise cleanly
    resolvePending({ ok: false, status: 500 });
    await solePromise;
  });

  it('evicts least-recently-used entries past maxEntries and isolates independent store instances', async () => {
    const fetchSpy = vi.fn().mockImplementation((url: string) => {
      const id = /playerId=([^&]+)/.exec(url)?.[1] ?? 'x';
      return Promise.resolve({
        ok: true,
        json: async () => ({
          profile: { id, displayName: `Golfer ${id}` },
          rounds: [],
        }),
      });
    });

    const storeA = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      maxEntries: 2,
    });
    const storeB = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      maxEntries: 2,
    });

    const c1 = makeLiveCompetitor('g1', 'Golfer 1', 1, 'E');
    const c2 = makeLiveCompetitor('g2', 'Golfer 2', 2, '-1');
    const c3 = makeLiveCompetitor('g3', 'Golfer 3', 3, '-2');

    await storeA.getSummary({ eventId: '401', competitor: c1, season: 2026 });
    await storeA.getSummary({ eventId: '401', competitor: c2, season: 2026 });

    // Touch g1 so g2 becomes least-recently-used
    expect(storeA.getCached(buildPlayerSummaryCacheKey('401', 'g1', 2026))).toBeDefined();

    // Insert g3 -> evicts g2
    await storeA.getSummary({ eventId: '401', competitor: c3, season: 2026 });

    expect(storeA.getCached(buildPlayerSummaryCacheKey('401', 'g2', 2026))).toBeUndefined();
    expect(storeA.getCached(buildPlayerSummaryCacheKey('401', 'g1', 2026))).toBeDefined();
    expect(storeA.getCached(buildPlayerSummaryCacheKey('401', 'g3', 2026))).toBeDefined();

    // Independent storeB has empty cache without touching global resets
    expect(storeB.getCached(buildPlayerSummaryCacheKey('401', 'g1', 2026))).toBeUndefined();
  });

  it('retries once with &force=true when non-forced summary omits active Round 2 while competitor is thru 3', async () => {
    const fetchSpy = vi.fn().mockImplementation((url: string) => {
      const isForced = url.includes('&force=true');
      return Promise.resolve({
        ok: true,
        json: async () => ({
          profile: { id: '4419142', displayName: 'Akshay Bhatia' },
          rounds: isForced
            ? [
                {
                  period: 1,
                  value: 74,
                  displayValue: '+2',
                  linescores: Array.from({ length: 18 }, (_, i) => ({
                    period: i + 1,
                    value: 4,
                    par: 4,
                  })),
                },
                {
                  period: 2,
                  value: 11,
                  displayValue: '-1',
                  linescores: [
                    { period: 1, value: 4, par: 4 },
                    { period: 2, value: 3, par: 3 },
                    { period: 3, value: 4, par: 5 },
                  ],
                },
              ]
            : [
                {
                  period: 1,
                  value: 74,
                  displayValue: '+2',
                  linescores: Array.from({ length: 18 }, (_, i) => ({
                    period: i + 1,
                    value: 4,
                    par: 4,
                  })),
                },
                { period: 2 },
              ],
        }),
      });
    });

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const compR2 = makeLiveCompetitor('4419142', 'Akshay Bhatia', 3, '-1');
    const result = await store.getSummary({
      eventId: '401850982',
      competitor: compR2,
      season: 2026,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[0][0])).not.toContain('&force=true');
    expect(String(fetchSpy.mock.calls[1][0])).toContain('&force=true');
    expect(result.summary?.rounds).toHaveLength(2);
    expect(result.summary?.rounds[1]?.period).toBe(2);
    expect(result.summary?.rounds[1]?.holes.filter((h) => h.isPlayed)).toHaveLength(3);
  });

  it('retries stale partial Round 2 hole lists with &force=true and uses 15s laggingTtlMs if still behind', async () => {
    const fetchSpy = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: async () => ({
          profile: { id: '4419142', displayName: 'Akshay Bhatia' },
          rounds: [
            { period: 1, value: 74, displayValue: '+2', linescores: [] },
            {
              period: 2,
              value: 4,
              displayValue: 'E',
              linescores: [{ period: 1, value: 4, par: 4 }],
            },
          ],
        }),
      })
    );

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const compR2 = makeLiveCompetitor('4419142', 'Akshay Bhatia', 3, '-1');
    await store.getSummary({
      eventId: '401850982',
      competitor: compR2,
      season: 2026,
    });

    // Initial non-forced fetch + 1 forced retry
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[1][0])).toContain('&force=true');

    // Within 15s lagging TTL, cache remains fresh
    vi.advanceTimersByTime(10_000);
    expect(store.shouldFetch('401850982', compR2, 2026)).toBe(false);

    // At 15s (before 120s normal idle TTL), lagging entry expires for re-fetch
    vi.advanceTimersByTime(5_000);
    expect(store.shouldFetch('401850982', compR2, 2026)).toBe(true);
  });

  it('getSyncSummary merges newly started Round 2 from competitor onto cached Round 1 summary', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        profile: { id: '4419142', displayName: 'Akshay Bhatia' },
        rounds: [
          {
            period: 1,
            value: 74,
            displayValue: '+2',
            linescores: [{ period: 1, value: 4, par: 4 }],
          },
        ],
      }),
    });

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const compR1: ESPNCompetitor = {
      id: '4419142',
      score: '+2',
      athlete: { id: '4419142', displayName: 'Akshay Bhatia' },
      status: { period: 1, thru: 18, type: { state: 'post', completed: true } },
      linescores: [{ period: 1, value: 74, displayValue: '+2' }],
    };

    await store.getSummary({ eventId: '401850982', competitor: compR1, season: 2026 });

    const compR2Started: ESPNCompetitor = {
      id: '4419142',
      score: '+1',
      athlete: { id: '4419142', displayName: 'Akshay Bhatia' },
      status: { period: 2, thru: 3, type: { state: 'in', completed: false } },
      linescores: [
        { period: 1, value: 74, displayValue: '+2' },
        { period: 2, value: 11, displayValue: '-1' },
      ],
    };

    const syncSummary = store.getSyncSummary('401850982', compR2Started, 2026);
    expect(syncSummary?.rounds).toHaveLength(2);
    expect(syncSummary?.rounds[0]?.holes[0]?.strokes).toBe(4);
    expect(syncSummary?.rounds[1]?.period).toBe(2);
    expect(syncSummary?.rounds[1]?.formattedScore).toBe('-1');
  });

  it('detects between-rounds lag when status.thru is 0 overnight and retries with &force=true', async () => {
    const fetchSpy = vi.fn().mockImplementation((url: string) => {
      const isForced = url.includes('&force=true');
      return Promise.resolve({
        ok: true,
        json: async () => ({
          profile: { id: '462', displayName: 'Tiger Woods' },
          rounds: isForced
            ? [
                {
                  period: 1,
                  value: 77,
                  displayValue: '+5',
                  linescores: Array.from({ length: 18 }, (_, i) => ({ period: i + 1, value: 4, par: 4 })),
                },
                {
                  period: 2,
                  value: 73,
                  displayValue: '+1',
                  linescores: Array.from({ length: 18 }, (_, i) => ({ period: i + 1, value: 4, par: 4 })),
                },
                {
                  period: 3,
                  value: 71,
                  displayValue: '-1',
                  linescores: Array.from({ length: 18 }, (_, i) => ({ period: i + 1, value: 4, par: 4 })),
                },
              ]
            : [
                {
                  period: 1,
                  value: 77,
                  displayValue: '+5',
                  linescores: Array.from({ length: 18 }, (_, i) => ({ period: i + 1, value: 4, par: 4 })),
                },
                {
                  period: 2,
                  value: 14,
                  displayValue: '+2',
                  linescores: [
                    { period: 1, value: 5, par: 4 },
                    { period: 2, value: 4, par: 3 },
                    { period: 3, value: 5, par: 5 },
                  ],
                },
                { period: 3 },
              ],
        }),
      });
    });

    const store = createPlayerSummaryStore({
      fetcher: fetchSpy as unknown as typeof fetch,
      now: () => Date.now(),
    });

    const betweenRoundsComp: ESPNCompetitor = {
      id: '462',
      score: '+5',
      athlete: { id: '462', displayName: 'Tiger Woods' },
      status: { period: 4, thru: 0, type: { state: 'pre', completed: false } },
      linescores: [
        { period: 1, value: 77, displayValue: '+5' },
        { period: 2, value: 73, displayValue: '+1' },
        { period: 3, value: 71, displayValue: '-1' },
      ],
    };

    const result = await store.getSummary({
      eventId: '401850982',
      competitor: betweenRoundsComp,
      season: 2026,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[0][0])).not.toContain('&force=true');
    expect(String(fetchSpy.mock.calls[1][0])).toContain('&force=true');
    expect(result.summary?.rounds).toHaveLength(3);
    expect(result.summary?.rounds[1]?.holes.filter((h) => h.isPlayed)).toHaveLength(18);
    expect(result.summary?.rounds[2]?.holes.filter((h) => h.isPlayed)).toHaveLength(18);
  });
});
