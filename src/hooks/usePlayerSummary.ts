import { useState, useEffect, useMemo, useRef } from 'react';
import {
  NormalizedPlayerSummary,
  resolveEventSeason,
  normalizeSeason,
  defaultPlayerSummaryStore,
  buildPlayerSummaryCacheKey,
  buildPlayerFingerprint,
  PREFETCH_MAX_CONCURRENCY,
  type PlayerSummaryCacheEntry,
  type PlayerSummaryStore,
  type CompetitorWithDisplay,
} from '@/lib/espn';

export {
  resolveEventSeason,
  buildPlayerSummaryCacheKey,
  buildPlayerFingerprint,
  PREFETCH_MAX_CONCURRENCY,
};

export type CacheEntry = PlayerSummaryCacheEntry;

export function clearPlayerSummaryCache(): void {
  defaultPlayerSummaryStore.clear();
}

export function getCachedPlayerSummary(cacheKey: string): CacheEntry | undefined {
  return defaultPlayerSummaryStore.getCached(cacheKey);
}

/**
 * Pre-fetch a single golfer's player summary in the background and warm the client cache.
 */
export async function prefetchPlayerSummary(
  eventId: string,
  competitor: CompetitorWithDisplay | null | undefined,
  season?: number
): Promise<NormalizedPlayerSummary | null> {
  return defaultPlayerSummaryStore.prefetchOne(eventId, competitor, season);
}

/**
 * Concurrently pre-fetch player summaries for a list of competitors (e.g. drafted golfers),
 * bounded to at most 3 concurrent network requests.
 */
export async function prefetchPlayerSummaries(
  eventId: string,
  competitors: Array<CompetitorWithDisplay | null | undefined>,
  season?: number
): Promise<void> {
  return defaultPlayerSummaryStore.prefetchBatch(eventId, competitors, season);
}

export interface UsePlayerSummaryOptions {
  eventId: string | undefined;
  competitor: CompetitorWithDisplay | null | undefined;
  season?: number;
  forceRefreshKey?: number | string;
  refreshTick?: number;
  store?: PlayerSummaryStore;
}

export interface UsePlayerSummaryResult {
  summary: NormalizedPlayerSummary | null;
  /** True ONLY during initial cold-start before any player summary or fallback exists. */
  isLoading: boolean;
  /** True during background network requests to fetch detailed hole-by-hole linescores. */
  isFetching: boolean;
}

/**
 * Custom hook to fetch, cache, and fallback-hydrate hole-by-hole ESPN player summaries.
 * Delegates caching, fingerprint freshness, and symmetric coalescing to a PlayerSummaryStore.
 */
export function usePlayerSummary({
  eventId,
  competitor,
  season,
  forceRefreshKey,
  refreshTick,
  store = defaultPlayerSummaryStore,
}: UsePlayerSummaryOptions): UsePlayerSummaryResult {
  const competitorId = competitor?.athlete?.id || competitor?.id;
  const resolvedSeason = normalizeSeason(season);

  const cacheKey = buildPlayerSummaryCacheKey(eventId, competitorId, resolvedSeason);
  const fingerprint = buildPlayerFingerprint(eventId, competitor, resolvedSeason);

  // Keep ref to latest competitor so effects read fresh fields without re-subscribing on object identity
  const competitorRef = useRef(competitor);
  useEffect(() => {
    competitorRef.current = competitor;
  }, [competitor]);

  // Synchronously compute cached summary or fallback summary during render to prevent 1-frame stale state tearing
  const currentSummary = useMemo(() => {
    return store.getSyncSummary(eventId, competitor, resolvedSeason);
  }, [store, eventId, competitor, resolvedSeason]);

  const [fetchedSummary, setFetchedSummary] = useState<NormalizedPlayerSummary | null>(null);
  const [fetchedFingerprint, setFetchedFingerprint] = useState<string>('');
  const [fetchingTarget, setFetchingTarget] = useState<string | null>(null);

  // Use fetched summary if it matches current fingerprint, otherwise use currentSummary
  const summary =
    fetchedFingerprint === fingerprint && fetchedSummary ? fetchedSummary : currentSummary;

  const hasValidTarget = Boolean(eventId && competitorId && cacheKey);
  const currentTarget = hasValidTarget ? `${cacheKey}:${fingerprint}` : null;

  useEffect(() => {
    const activeCompetitor = competitorRef.current;
    if (!eventId || !competitorId || !cacheKey || !currentTarget || !activeCompetitor) {
      return;
    }

    if (!store.shouldFetch(eventId, activeCompetitor, resolvedSeason, forceRefreshKey)) {
      return;
    }

    const controller = new AbortController();
    let isMounted = true;
    const activeTarget = currentTarget;

    async function loadSummary() {
      setFetchingTarget(activeTarget);
      try {
        const result = await store.getSummary({
          eventId,
          competitor: competitorRef.current ?? activeCompetitor,
          season: resolvedSeason,
          forceRefreshKey,
          signal: controller.signal,
        });

        if (isMounted && !controller.signal.aborted && result.summary) {
          setFetchedFingerprint(fingerprint);
          setFetchedSummary(result.summary);
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setFetchingTarget((prev) => (prev === activeTarget ? null : prev));
        }
      }
    }

    void loadSummary();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [store, eventId, competitorId, resolvedSeason, cacheKey, fingerprint, currentTarget, forceRefreshKey, refreshTick]);

  const isLoading = summary === null;
  const isFetching = Boolean(currentTarget && fetchingTarget === currentTarget);

  return {
    summary,
    isLoading,
    isFetching,
  };
}
