import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  proxyEspnEndpoint,
  LIVE_MAX_STALE_MS,
  LIVE_CACHE_CONTROL,
  RELAXED_CACHE_CONTROL,
} from '../proxyUtils';
import { clearMemorySnapshots, setMemorySnapshot } from '../serverCache';

describe('proxyEspnEndpoint orchestrator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-10T12:00:00Z'));
    clearMemorySnapshots();
  });

  afterEach(() => {
    clearMemorySnapshots();
    vi.useRealTimers();
  });

  it('coalesces concurrent normal (non-force) requests for the same cacheKey onto one upstream fetch', async () => {
    let resolveUpstream!: (val: { ok: true; data: { ok: string }; isLive: boolean }) => void;
    const executeFetch = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpstream = resolve;
        })
    );

    const p1 = proxyEspnEndpoint({
      cacheKey: 'leaderboard:401811963',
      isForce: false,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch,
    });

    const p2 = proxyEspnEndpoint({
      cacheKey: 'leaderboard:401811963',
      isForce: false,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch,
    });

    expect(executeFetch).toHaveBeenCalledTimes(1);

    resolveUpstream({ ok: true, data: { ok: 'yes' }, isLive: true });
    const [res1, res2] = await Promise.all([p1, p2]);

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res1.headers.get('Cache-Control')).toBe(LIVE_CACHE_CONTROL);
    expect(res2.headers.get('X-Force-Coalesced')).toBeNull();
    expect(await res1.json()).toEqual({ ok: 'yes' });
    expect(await res2.json()).toEqual({ ok: 'yes' });
  });

  it('serves stale snapshot on upstream failure/timeout and enforces 10s force=true cooldown', async () => {
    setMemorySnapshot('test:1', { cached: true }, { isLive: false });
    vi.advanceTimersByTime(45_000);

    const failRes = await proxyEspnEndpoint({
      cacheKey: 'test:1',
      isForce: false,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch: async () => {
        throw new DOMException('Timed out', 'TimeoutError');
      },
    });

    expect(failRes.status).toBe(200);
    expect(failRes.headers.get('X-Cache-Stale')).toBe('true');
    expect(failRes.headers.get('X-Cache-Age')).toBe('45');
    expect(await failRes.json()).toEqual({ cached: true });

    // Timeout without stale fallback returns 504
    const timeoutRes = await proxyEspnEndpoint({
      cacheKey: 'test:missing',
      isForce: false,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch: async () => {
        throw new DOMException('Timed out', 'TimeoutError');
      },
    });
    expect(timeoutRes.status).toBe(504);

    // Force cooldown enforces 10s window
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, data: { fresh: 1 }, isLive: false });
    const force1 = await proxyEspnEndpoint({
      cacheKey: 'test:force',
      isForce: true,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch: fetchSpy,
    });
    expect(force1.headers.get('Cache-Control')).toBe('no-store');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(3_000);
    const force2 = await proxyEspnEndpoint({
      cacheKey: 'test:force',
      isForce: true,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch: fetchSpy,
    });
    expect(force2.headers.get('X-Force-Coalesced')).toBe('true');
    expect(force2.headers.get('X-Cache-Age')).toBe('3');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Non-force relaxed response uses RELAXED_CACHE_CONTROL
    const normalRes = await proxyEspnEndpoint({
      cacheKey: 'test:relaxed',
      isForce: false,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch: async () => ({ ok: true, data: { relaxed: true }, isLive: false }),
    });
    expect(normalRes.headers.get('Cache-Control')).toBe(RELAXED_CACHE_CONTROL);
  });

  it('serves normal requests from fresh memory TTL without upstream hits and re-fetches immediately once TTL expires', async () => {
    let callCount = 0;
    const executeFetch = vi.fn().mockImplementation(async () => {
      callCount += 1;
      return { ok: true as const, data: { version: callCount }, isLive: true };
    });

    const res1 = await proxyEspnEndpoint({
      cacheKey: 'test:fresh-ttl',
      isForce: false,
      freshTtlMs: 15_000,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch,
    });
    expect((await res1.json()).version).toBe(1);
    expect(executeFetch).toHaveBeenCalledTimes(1);

    // 10s later: within 15s fresh TTL -> 0 upstream calls
    vi.advanceTimersByTime(10_000);
    const res2 = await proxyEspnEndpoint({
      cacheKey: 'test:fresh-ttl',
      isForce: false,
      freshTtlMs: 15_000,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch,
    });
    expect((await res2.json()).version).toBe(1);
    expect(executeFetch).toHaveBeenCalledTimes(1);

    // 2 hours later: past 15s fresh TTL -> immediately fetches live upstream
    vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    const res3 = await proxyEspnEndpoint({
      cacheKey: 'test:fresh-ttl',
      isForce: false,
      freshTtlMs: 15_000,
      maxStaleMs: LIVE_MAX_STALE_MS,
      fallbackErrorMessage: 'Failed',
      executeFetch,
    });
    expect((await res3.json()).version).toBe(2);
    expect(executeFetch).toHaveBeenCalledTimes(2);
  });
});
