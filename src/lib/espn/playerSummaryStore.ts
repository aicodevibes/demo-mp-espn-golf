import { ESPNCompetitor } from '@/types/espn';
import { NormalizedPlayerSummary, normalizePlayerSummary } from './adapter';
import { normalizeSeason } from './eventHelpers';

export const DEFAULT_SUMMARY_MAX_ENTRIES = 100;
export const DEFAULT_LIVE_IDLE_TTL_MS = 120_000;
export const DEFAULT_RELAXED_TTL_MS = 300_000;
export const DEFAULT_LAGGING_TTL_MS = 15_000;
export const PREFETCH_MAX_CONCURRENCY = 3;
const DEFAULT_MAX_CONSUMED_NONCES = 50;

export type CompetitorWithDisplay = ESPNCompetitor & {
  scoreDisplay?: string;
  thruDisplay?: string;
};

export interface PlayerSummaryCacheEntry {
  summary: NormalizedPlayerSummary;
  fingerprint: string;
  timestamp: number;
  lagging?: boolean;
}

export interface PlayerSummaryStoreOptions {
  fetcher?: typeof fetch;
  now?: () => number;
  maxEntries?: number;
  maxConcurrency?: number;
  liveIdleTtlMs?: number;
  relaxedTtlMs?: number;
  laggingTtlMs?: number;
}

export interface GetPlayerSummaryRequest {
  eventId: string | undefined;
  competitor: CompetitorWithDisplay | null | undefined;
  season?: number;
  forceRefreshKey?: number | string;
  signal?: AbortSignal;
}

export interface GetPlayerSummaryResult {
  summary: NormalizedPlayerSummary | null;
  fromCache: boolean;
}

export interface PlayerSummaryStore {
  getCached: (cacheKey: string) => PlayerSummaryCacheEntry | undefined;
  getSyncSummary: (
    eventId: string | undefined,
    competitor: CompetitorWithDisplay | null | undefined,
    season?: number
  ) => NormalizedPlayerSummary | null;
  shouldFetch: (
    eventId: string | undefined,
    competitor: CompetitorWithDisplay | null | undefined,
    season?: number,
    forceRefreshKey?: number | string
  ) => boolean;
  getSummary: (request: GetPlayerSummaryRequest) => Promise<GetPlayerSummaryResult>;
  prefetchOne: (
    eventId: string,
    competitor: CompetitorWithDisplay | null | undefined,
    season?: number
  ) => Promise<NormalizedPlayerSummary | null>;
  prefetchBatch: (
    eventId: string,
    competitors: Array<CompetitorWithDisplay | null | undefined>,
    season?: number
  ) => Promise<void>;
  clear: () => void;
}

interface InFlightSummaryEntry {
  promise: Promise<NormalizedPlayerSummary | null>;
  controller: AbortController | null;
  waiters: number;
}

/**
 * Builds the season-isolated cache key for a golfer's tournament scorecard summary.
 */
export function buildPlayerSummaryCacheKey(
  eventId: string | undefined,
  competitorId: string | undefined,
  season?: number
): string {
  if (!eventId || !competitorId) return '';
  return `${eventId}_${competitorId}_${normalizeSeason(season)}`;
}

/**
 * Builds a change-detection fingerprint capturing period, thru, and live score.
 */
export function buildPlayerFingerprint(
  eventId: string | undefined,
  competitor: CompetitorWithDisplay | null | undefined,
  season?: number
): string {
  const competitorId = competitor?.athlete?.id || competitor?.id;
  const cacheKey = buildPlayerSummaryCacheKey(eventId, competitorId, season);
  if (!cacheKey) return '';

  const period = competitor?.status?.period ?? 1;
  const thru = competitor?.status?.thru ?? competitor?.thruDisplay ?? 0;

  const rawScore = competitor?.scoreDisplay || competitor?.score;
  const scoreDisplay =
    typeof rawScore === 'string' || typeof rawScore === 'number'
      ? String(rawScore)
      : rawScore &&
          typeof rawScore === 'object' &&
          'displayValue' in rawScore &&
          rawScore.displayValue !== undefined
        ? String(rawScore.displayValue)
        : '';

  const roundSig = Array.isArray(competitor?.linescores)
    ? competitor.linescores
        .filter((ls) => typeof ls?.value === 'number' && ls.value > 0)
        .map((ls, idx) => `${ls.period ?? idx + 1}:${ls.value}`)
        .sort()
        .join(',')
    : '';

  return roundSig
    ? `${cacheKey}_p${period}_t${thru}_s${scoreDisplay}_r${roundSig}`
    : `${cacheKey}_p${period}_t${thru}_s${scoreDisplay}`;
}

function resolveFreshnessTtlMs(
  competitor: CompetitorWithDisplay | null | undefined,
  liveIdleTtlMs: number,
  relaxedTtlMs: number
): number {
  const rawThru = competitor?.status?.thru !== undefined ? Number(competitor.status.thru) : NaN;
  const isCompletedRound =
    rawThru === 18 ||
    competitor?.thruDisplay === 'F' ||
    competitor?.status?.type?.completed === true ||
    competitor?.status?.type?.state === 'post';

  const isActivelyPlaying =
    !isCompletedRound &&
    (competitor?.status?.type?.state === 'in' || (!isNaN(rawThru) && rawThru > 0 && rawThru < 18));

  return isActivelyPlaying ? liveIdleTtlMs : relaxedTtlMs;
}

interface RawSummaryRoundShape {
  period?: number;
  value?: number;
  displayValue?: string;
  linescores?: Array<{ value?: number }>;
}

/**
 * Detects when a raw ESPN playersummary response lags behind the competitor's live round/thru
 * (e.g., stale SWR cache missing Round 2 or returning fewer holes than `competitor.status.thru`).
 */
export function isRawSummaryBehindCompetitor(
  rawData: unknown,
  competitor: CompetitorWithDisplay | null | undefined
): boolean {
  const compPeriod = competitor?.status?.period;
  const rawThru = competitor?.status?.thru;
  const compThru =
    typeof rawThru === 'number'
      ? rawThru
      : typeof rawThru === 'string' && /^\d+$/.test(rawThru.trim())
        ? Number(rawThru.trim())
        : NaN;

  const rounds = (rawData as { rounds?: RawSummaryRoundShape[] } | null | undefined)?.rounds;

  // 1. Active in-progress round check (when status.thru > 0)
  if (typeof compPeriod === 'number' && compPeriod >= 1 && !Number.isNaN(compThru) && compThru > 0) {
    if (!Array.isArray(rounds)) {
      return true;
    }

    const roundObj = rounds.find((r) => r?.period === compPeriod);
    if (!roundObj) {
      return true;
    }

    const playedHoles = Array.isArray(roundObj.linescores)
      ? roundObj.linescores.filter((h) => typeof h?.value === 'number' && h.value > 0).length
      : 0;

    const hasStartedScore =
      (typeof roundObj.value === 'number' && roundObj.value > 0) ||
      Boolean(
        typeof roundObj.displayValue === 'string' &&
          roundObj.displayValue.trim() !== '' &&
          roundObj.displayValue.trim() !== '-'
      );

    if (playedHoles === 0 && !hasStartedScore) {
      return true;
    }
    if (playedHoles > 0 && playedHoles < compThru) {
      return true;
    }
  }

  // 2. Between-rounds / overnight check via competitor.linescores (when status.thru === 0)
  if (Array.isArray(competitor?.linescores) && competitor.linescores.length > 0) {
    const startedCompRounds = competitor.linescores.filter(
      (ls) => typeof ls?.value === 'number' && ls.value > 0
    );
    if (startedCompRounds.length > 0) {
      if (!Array.isArray(rounds)) {
        return true;
      }

      for (let idx = 0; idx < startedCompRounds.length; idx++) {
        const compLs = startedCompRounds[idx];
        const rdPeriod = compLs.period ?? idx + 1;
        const rawRound = rounds.find((r) => r?.period === rdPeriod);
        if (!rawRound) {
          return true;
        }

        const playedHoles = Array.isArray(rawRound.linescores)
          ? rawRound.linescores.filter((h) => typeof h?.value === 'number' && h.value > 0).length
          : 0;
        const hasNumericValue = typeof rawRound.value === 'number' && rawRound.value > 0;
        const hasStartedDisplayVal =
          typeof rawRound.displayValue === 'string' &&
          rawRound.displayValue.trim() !== '' &&
          rawRound.displayValue.trim() !== '-';

        if (compLs.value >= 50) {
          if (
            (hasNumericValue && rawRound.value! < 50) ||
            (playedHoles === 0 && !hasNumericValue && !hasStartedDisplayVal)
          ) {
            return true;
          }
        } else if (playedHoles === 0 && !hasNumericValue && !hasStartedDisplayVal) {
          return true;
        }
      }
    }
  }

  return false;
}

function isNormalizedRoundStarted(rd: NormalizedPlayerSummary['rounds'][number] | undefined): boolean {
  if (!rd) return false;
  return Boolean(
    rd.totalStrokes > 0 ||
      (rd.displayValue && rd.displayValue.trim() !== '' && rd.displayValue.trim() !== '-') ||
      (rd.formattedScore && rd.formattedScore.trim() !== '' && rd.formattedScore.trim() !== '-')
  );
}

/**
 * Deep store module encapsulating player summary caching, fingerprint-driven freshness,
 * symmetric in-flight request coalescing, and bounded watchlist pre-fetching.
 */
export function createPlayerSummaryStore(
  options: PlayerSummaryStoreOptions = {}
): PlayerSummaryStore {
  const fetcher: typeof fetch = options.fetcher ?? ((...args) => fetch(...args));
  const now = options.now ?? (() => Date.now());
  const maxEntries = Math.max(1, Math.floor(options.maxEntries ?? DEFAULT_SUMMARY_MAX_ENTRIES));
  const maxConcurrency = Math.max(
    1,
    Math.floor(options.maxConcurrency ?? PREFETCH_MAX_CONCURRENCY)
  );
  const liveIdleTtlMs = options.liveIdleTtlMs ?? DEFAULT_LIVE_IDLE_TTL_MS;
  const relaxedTtlMs = options.relaxedTtlMs ?? DEFAULT_RELAXED_TTL_MS;
  const laggingTtlMs = options.laggingTtlMs ?? DEFAULT_LAGGING_TTL_MS;

  const cache = new Map<string, PlayerSummaryCacheEntry>();
  const inFlightRequests = new Map<string, InFlightSummaryEntry>();
  const consumedForceRefreshKeys = new Set<number | string>();

  function writeCacheEntry(cacheKey: string, entry: PlayerSummaryCacheEntry): void {
    if (cache.has(cacheKey)) {
      cache.delete(cacheKey);
    }
    cache.set(cacheKey, entry);
    while (cache.size > maxEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) break;
      cache.delete(oldestKey);
    }
  }

  function getCached(cacheKey: string): PlayerSummaryCacheEntry | undefined {
    const entry = cache.get(cacheKey);
    if (!entry) return undefined;
    // Refresh LRU recency
    cache.delete(cacheKey);
    cache.set(cacheKey, entry);
    return entry;
  }

  function recordConsumedNonce(key: number | string): void {
    if (consumedForceRefreshKeys.has(key)) {
      consumedForceRefreshKeys.delete(key);
    }
    consumedForceRefreshKeys.add(key);
    while (consumedForceRefreshKeys.size > DEFAULT_MAX_CONSUMED_NONCES) {
      const oldest = consumedForceRefreshKeys.values().next().value;
      if (oldest === undefined) break;
      consumedForceRefreshKeys.delete(oldest);
    }
  }

  function isEntryFresh(
    cacheKey: string,
    fingerprint: string,
    competitor: CompetitorWithDisplay | null | undefined
  ): PlayerSummaryCacheEntry | undefined {
    const cached = cache.get(cacheKey);
    if (!cached || cached.fingerprint !== fingerprint) return undefined;
    const baseTtlMs = resolveFreshnessTtlMs(competitor, liveIdleTtlMs, relaxedTtlMs);
    const ttlMs = cached.lagging ? Math.min(baseTtlMs, laggingTtlMs) : baseTtlMs;
    if (now() - cached.timestamp >= ttlMs) return undefined;
    return getCached(cacheKey);
  }

  function getSyncSummary(
    eventId: string | undefined,
    competitor: CompetitorWithDisplay | null | undefined,
    season?: number
  ): NormalizedPlayerSummary | null {
    const competitorId = competitor?.athlete?.id || competitor?.id;
    const cacheKey = buildPlayerSummaryCacheKey(eventId, competitorId, season);
    if (!cacheKey || !competitor) return null;
    const cached = getCached(cacheKey);
    if (cached) {
      const fingerprint = buildPlayerFingerprint(eventId, competitor, season);
      if (cached.fingerprint !== fingerprint) {
        const fallback = normalizePlayerSummary(null, competitor);
        const cachedByPeriod = new Map(cached.summary.rounds.map((r) => [r.period, r]));
        const hasNewlyStartedRound = fallback.rounds.some(
          (fbRound) => isNormalizedRoundStarted(fbRound) && !isNormalizedRoundStarted(cachedByPeriod.get(fbRound.period))
        );
        if (hasNewlyStartedRound) {
          const mergedMap = new Map(cachedByPeriod);
          for (const fbRound of fallback.rounds) {
            const existing = mergedMap.get(fbRound.period);
            if (!isNormalizedRoundStarted(existing) && isNormalizedRoundStarted(fbRound)) {
              mergedMap.set(fbRound.period, fbRound);
            }
          }
          const mergedRounds = Array.from(mergedMap.values()).sort((a, b) => a.period - b.period);
          return {
            ...cached.summary,
            rounds: mergedRounds,
          };
        }
      }
      return cached.summary;
    }
    return normalizePlayerSummary(null, competitor);
  }

  function shouldFetch(
    eventId: string | undefined,
    competitor: CompetitorWithDisplay | null | undefined,
    season?: number,
    forceRefreshKey?: number | string
  ): boolean {
    const competitorId = competitor?.athlete?.id || competitor?.id;
    const cacheKey = buildPlayerSummaryCacheKey(eventId, competitorId, season);
    if (!cacheKey || !competitor) return false;

    const isForced =
      Boolean(forceRefreshKey) &&
      !consumedForceRefreshKeys.has(forceRefreshKey as number | string);
    if (isForced) return true;

    const fingerprint = buildPlayerFingerprint(eventId, competitor, season);
    return !isEntryFresh(cacheKey, fingerprint, competitor);
  }

  function attachWaiterAbort(
    cacheKey: string,
    entry: InFlightSummaryEntry,
    signal?: AbortSignal
  ): () => void {
    if (!signal) return () => {};
    const onAbort = () => {
      entry.waiters = Math.max(0, entry.waiters - 1);
      if (entry.waiters === 0) {
        entry.controller?.abort();
        if (inFlightRequests.get(cacheKey) === entry) {
          inFlightRequests.delete(cacheKey);
        }
      }
    };
    if (signal.aborted) {
      onAbort();
      return () => {};
    }
    signal.addEventListener('abort', onAbort, { once: true });
    return () => signal.removeEventListener('abort', onAbort);
  }

  async function executeSummaryFetch(
    request: GetPlayerSummaryRequest,
    silentErrors: boolean
  ): Promise<GetPlayerSummaryResult> {
    const { eventId, competitor, season, forceRefreshKey, signal } = request;
    const competitorId = competitor?.athlete?.id || competitor?.id;
    const resolvedSeason = normalizeSeason(season);
    const cacheKey = buildPlayerSummaryCacheKey(eventId, competitorId, resolvedSeason);

    if (!cacheKey || !competitor || !eventId || !competitorId) {
      return { summary: null, fromCache: false };
    }

    const shouldForceFetch =
      Boolean(forceRefreshKey) &&
      !consumedForceRefreshKeys.has(forceRefreshKey as number | string);

    const fingerprint = buildPlayerFingerprint(eventId, competitor, resolvedSeason);

    if (!shouldForceFetch) {
      const fresh = isEntryFresh(cacheKey, fingerprint, competitor);
      if (fresh) {
        return { summary: fresh.summary, fromCache: true };
      }

      const existing = inFlightRequests.get(cacheKey);
      if (existing) {
        existing.waiters += 1;
        const detach = attachWaiterAbort(cacheKey, existing, signal);
        try {
          const awaited = await existing.promise;
          return { summary: awaited, fromCache: false };
        } finally {
          detach();
        }
      }
    } else if (forceRefreshKey !== undefined) {
      recordConsumedNonce(forceRefreshKey);
    }

    if (signal?.aborted) {
      return { summary: null, fromCache: false };
    }

    const controller = signal ? new AbortController() : null;
    const forceParam = shouldForceFetch ? '&force=true' : '';
    const url = `/api/espn/playersummary?eventId=${eventId}&playerId=${competitorId}&season=${resolvedSeason}${forceParam}`;

    const entry: InFlightSummaryEntry = {
      promise: Promise.resolve(null),
      controller,
      waiters: 1,
    };

    const promise = (async (): Promise<NormalizedPlayerSummary | null> => {
      try {
        const res = controller
          ? await fetcher(url, { signal: controller.signal })
          : await fetcher(url);

        if (res.ok) {
          let data: unknown = await res.json();
          let lagging = isRawSummaryBehindCompetitor(data, competitor);

          if (!shouldForceFetch && lagging && !controller?.signal.aborted) {
            const forcedUrl = `${url}&force=true`;
            try {
              const retryRes = controller
                ? await fetcher(forcedUrl, { signal: controller.signal })
                : await fetcher(forcedUrl);
              if (retryRes.ok) {
                data = await retryRes.json();
                lagging = isRawSummaryBehindCompetitor(data, competitor);
              }
            } catch (retryErr: unknown) {
              if (retryErr instanceof Error && retryErr.name === 'AbortError') {
                throw retryErr;
              }
              // Keep initial response if forced retry fails transiently
            }
          }

          const formatted = normalizePlayerSummary(data, competitor);
          writeCacheEntry(cacheKey, {
            summary: formatted,
            fingerprint,
            timestamp: now(),
            lagging,
          });
          return formatted;
        }

        if (res.status === 404) {
          const fallback = normalizePlayerSummary(null, competitor);
          writeCacheEntry(cacheKey, {
            summary: fallback,
            fingerprint,
            timestamp: now(),
          });
          return fallback;
        }

        return null;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return null;
        }
        if (!silentErrors) {
          console.error('[usePlayerSummary] Failed to fetch player summary from ESPN API:', err);
        }
        return null;
      } finally {
        if (inFlightRequests.get(cacheKey) === entry) {
          inFlightRequests.delete(cacheKey);
        }
      }
    })();

    entry.promise = promise;
    inFlightRequests.set(cacheKey, entry);

    const detach = attachWaiterAbort(cacheKey, entry, signal);
    try {
      const summary = await promise;
      return { summary, fromCache: false };
    } finally {
      detach();
    }
  }

  async function prefetchOne(
    eventId: string,
    competitor: CompetitorWithDisplay | null | undefined,
    season?: number
  ): Promise<NormalizedPlayerSummary | null> {
    const result = await executeSummaryFetch({ eventId, competitor, season }, true);
    return result.summary;
  }

  async function prefetchBatch(
    eventId: string,
    competitors: Array<CompetitorWithDisplay | null | undefined>,
    season?: number
  ): Promise<void> {
    if (!eventId || !competitors.length) return;

    const seenIds = new Set<string>();
    const uniqueCompetitors: CompetitorWithDisplay[] = [];
    for (const comp of competitors) {
      const id = comp?.athlete?.id || comp?.id;
      if (comp && id && !seenIds.has(id)) {
        seenIds.add(id);
        uniqueCompetitors.push(comp);
      }
    }

    if (uniqueCompetitors.length === 0) return;

    let nextIndex = 0;
    const workerCount = Math.min(maxConcurrency, uniqueCompetitors.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (nextIndex < uniqueCompetitors.length) {
        const currentIndex = nextIndex++;
        await prefetchOne(eventId, uniqueCompetitors[currentIndex], season);
      }
    });

    await Promise.allSettled(workers);
  }

  function clear(): void {
    cache.clear();
    inFlightRequests.clear();
    consumedForceRefreshKeys.clear();
  }

  return {
    getCached,
    getSyncSummary,
    shouldFetch,
    getSummary: (request) => executeSummaryFetch(request, false),
    prefetchOne,
    prefetchBatch,
    clear,
  };
}

export const defaultPlayerSummaryStore = createPlayerSummaryStore();
