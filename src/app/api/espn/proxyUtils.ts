import { NextResponse } from 'next/server';
import {
  isEspnStatusActive,
  extractEspnEventStatus,
  isEspnEventActive,
} from '@/lib/espn';
import {
  SnapshotResult,
  getMemorySnapshot,
  getFreshMemorySnapshot,
  getRecentMemorySnapshot,
  peekMemorySnapshotLiveState,
  setMemorySnapshot,
  getInFlightRequest,
  setInFlightRequest,
  deleteInFlightRequest,
  getInFlightForceRequest,
  setInFlightForceRequest,
  deleteInFlightForceRequest,
} from './serverCache';

export const ESPN_ID_REGEX = /^\d{1,12}$/;
export const SEASON_REGEX = /^\d{4}$/;

export const UPSTREAM_TIMEOUT_MS = 8000;
export const FORCE_COOLDOWN_MS = 10 * 1000;
export const LIVE_MAX_STALE_MS = 30 * 60 * 1000;
export const RELAXED_MAX_STALE_MS = 24 * 60 * 60 * 1000;

export const LIVE_REVALIDATE_SECONDS = 15;
export const RELAXED_REVALIDATE_SECONDS = 300;
export const LIVE_FRESH_TTL_MS = LIVE_REVALIDATE_SECONDS * 1000;
export const RELAXED_FRESH_TTL_MS = RELAXED_REVALIDATE_SECONDS * 1000;

export const LIVE_CACHE_CONTROL = 'public, s-maxage=15, stale-while-revalidate=30';
export const RELAXED_CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=600';
export const NO_STORE_CACHE_CONTROL = 'no-store';

export const ESPN_USER_AGENT_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

export const isStatusActive = isEspnStatusActive;
export const extractEventStatus = extractEspnEventStatus;
export const isEventActive = isEspnEventActive;

/**
 * Validate ESPN proxy query parameters (`event`, `eventId`, `playerId`, `season`).
 * Returns a 400 NextResponse if validation fails, or null when valid.
 */
export function validateEspnQueryParams(
  searchParams: URLSearchParams,
  options?: { requireEventIdAndPlayerId?: boolean }
): NextResponse | null {
  if (options?.requireEventIdAndPlayerId) {
    const eventId = searchParams.get('eventId');
    const playerId = searchParams.get('playerId');
    if (!eventId || !playerId) {
      return NextResponse.json(
        { error: 'Parameters eventId and playerId are required' },
        { status: 400 }
      );
    }
  }

  for (const idParam of ['event', 'eventId', 'playerId'] as const) {
    if (searchParams.has(idParam)) {
      const value = searchParams.get(idParam) ?? '';
      if (!ESPN_ID_REGEX.test(value)) {
        return NextResponse.json(
          { error: `Invalid ${idParam} parameter` },
          { status: 400 }
        );
      }
    }
  }

  if (searchParams.has('season')) {
    const season = searchParams.get('season') ?? '';
    if (!SEASON_REGEX.test(season)) {
      return NextResponse.json(
        { error: 'Invalid season parameter' },
        { status: 400 }
      );
    }
  }

  return null;
}

/**
 * Build fetch options enforcing the 8-second upstream timeout.
 * Dynamic endpoints fetch live (`cache: 'no-store'`) on server fresh-TTL expiry so Next.js disk SWR
 * never serves hours-old stale payloads; static core metadata opts into `useNextRevalidate`.
 */
export function createUpstreamFetchOptions(options: {
  isForce: boolean;
  revalidate: number;
  tags: string[];
  useNextRevalidate?: boolean;
}): RequestInit {
  const signal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);

  if (options.useNextRevalidate && !options.isForce) {
    return {
      next: {
        revalidate: options.revalidate,
        tags: options.tags,
      },
      headers: ESPN_USER_AGENT_HEADERS,
      signal,
    } as RequestInit;
  }

  return {
    cache: 'no-store',
    headers: ESPN_USER_AGENT_HEADERS,
    signal,
  };
}

export type ProxyJsonResult<T = unknown> =
  | {
      ok: true;
      data: T;
      cacheControl: string;
      isStale?: false;
    }
  | {
      ok: true;
      data: T;
      cacheControl: string;
      isStale: true;
      ageSeconds: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export type ProxyUpstreamOutcome<T = unknown> =
  | {
      ok: true;
      data: T;
      isLive?: boolean;
      cacheControl?: string;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export interface ProxyEspnEndpointOptions<T = unknown> {
  cacheKey: string;
  isForce: boolean;
  freshTtlMs?: number | ((data: T, isLive?: boolean) => number);
  maxStaleMs: number | ((data: T, isLive?: boolean) => number);
  fallbackErrorMessage: string;
  executeFetch: (context: {
    isForce: boolean;
    priorLive: boolean | undefined;
  }) => Promise<ProxyUpstreamOutcome<T>>;
}

export function buildUpstreamErrorResult(error: unknown, fallbackMessage: string): ProxyJsonResult<never> {
  const isTimeout = error instanceof Error && error.name === 'TimeoutError';
  const message = error instanceof Error ? error.message : fallbackMessage;
  return {
    ok: false,
    status: isTimeout ? 504 : 500,
    error: message,
  };
}

export function buildStaleFallbackResult<T>(snapshot: SnapshotResult<T>): ProxyJsonResult<T> {
  return {
    ok: true,
    data: snapshot.data,
    cacheControl: NO_STORE_CACHE_CONTROL,
    isStale: true,
    ageSeconds: snapshot.ageSeconds,
  };
}

function proxyResultToResponse<T>(
  result: ProxyJsonResult<T>,
  options: { coalesced: boolean }
): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  if (result.isStale) {
    const headers: Record<string, string> = {
      'Cache-Control': NO_STORE_CACHE_CONTROL,
      'X-Cache-Stale': 'true',
      'X-Cache-Age': String(result.ageSeconds),
    };
    if (options.coalesced) {
      headers['X-Force-Coalesced'] = 'true';
    }
    return NextResponse.json(result.data, { headers });
  }

  const headers: Record<string, string> = {
    'Cache-Control': options.coalesced ? NO_STORE_CACHE_CONTROL : result.cacheControl,
  };
  if (options.coalesced) {
    headers['X-Force-Coalesced'] = 'true';
    headers['X-Cache-Age'] = '0';
  }
  return NextResponse.json(result.data, { headers });
}

/**
 * Execute an ESPN proxy fetch with 10-second per-key force=true cooldown and in-flight coalescing.
 */
export async function executeWithForceCooldown<T>(options: {
  cacheKey: string;
  isForce: boolean;
  fetchUpstream: () => Promise<ProxyJsonResult<T>>;
}): Promise<NextResponse> {
  if (!options.isForce) {
    const result = await options.fetchUpstream();
    return proxyResultToResponse(result, { coalesced: false });
  }

  const existing = getInFlightForceRequest<ProxyJsonResult<T>>(options.cacheKey);
  if (existing) {
    const result = await existing;
    return proxyResultToResponse(result, { coalesced: true });
  }

  const recentSnapshot = getRecentMemorySnapshot<T>(options.cacheKey, FORCE_COOLDOWN_MS);
  if (recentSnapshot) {
    return NextResponse.json(recentSnapshot.data, {
      headers: {
        'Cache-Control': NO_STORE_CACHE_CONTROL,
        'X-Force-Coalesced': 'true',
        'X-Cache-Age': String(recentSnapshot.ageSeconds),
      },
    });
  }

  const promise = options.fetchUpstream().finally(() => {
    deleteInFlightForceRequest(options.cacheKey);
  });
  setInFlightForceRequest(options.cacheKey, promise);

  const result = await promise;
  return proxyResultToResponse(result, { coalesced: false });
}

/**
 * Deep ESPN Proxy Orchestrator enforcing ADR-0005 caching, bounded LRU snapshot fallback,
 * 8-second upstream timeout, normal-path in-flight coalescing, and 10s force=true cooldown.
 */
export async function proxyEspnEndpoint<T>(
  options: ProxyEspnEndpointOptions<T>
): Promise<NextResponse> {
  const { cacheKey, isForce, freshTtlMs, maxStaleMs, fallbackErrorMessage, executeFetch } = options;

  if (!isForce) {
    const freshSnapshot = getFreshMemorySnapshot<T>(cacheKey);
    if (freshSnapshot) {
      const cacheControl =
        freshSnapshot.cacheControl ??
        (freshSnapshot.isLive === false ? RELAXED_CACHE_CONTROL : LIVE_CACHE_CONTROL);
      return NextResponse.json(freshSnapshot.data, {
        headers: {
          'Cache-Control': cacheControl,
        },
      });
    }
  }

  const runUpstream = async (): Promise<ProxyJsonResult<T>> => {
    try {
      const priorLive = peekMemorySnapshotLiveState(cacheKey);
      const outcome = await executeFetch({ isForce, priorLive });

      if (!outcome.ok) {
        const staleSnapshot = getMemorySnapshot<T>(cacheKey, maxStaleMs);
        if (staleSnapshot) {
          return buildStaleFallbackResult(staleSnapshot);
        }
        return outcome;
      }

      const resolvedFreshTtlMs =
        typeof freshTtlMs === 'function'
          ? freshTtlMs(outcome.data, outcome.isLive)
          : typeof freshTtlMs === 'number'
            ? freshTtlMs
            : outcome.isLive === false
              ? RELAXED_FRESH_TTL_MS
              : LIVE_FRESH_TTL_MS;

      const storedCacheControl =
        outcome.cacheControl ??
        (outcome.isLive === false ? RELAXED_CACHE_CONTROL : LIVE_CACHE_CONTROL);

      setMemorySnapshot(cacheKey, outcome.data, {
        ...(outcome.isLive !== undefined ? { isLive: outcome.isLive } : {}),
        freshTtlMs: resolvedFreshTtlMs,
        cacheControl: storedCacheControl,
      });

      const cacheControl = isForce ? NO_STORE_CACHE_CONTROL : storedCacheControl;

      return {
        ok: true,
        data: outcome.data,
        cacheControl,
      };
    } catch (error: unknown) {
      const staleSnapshot = getMemorySnapshot<T>(cacheKey, maxStaleMs);
      if (staleSnapshot) {
        return buildStaleFallbackResult(staleSnapshot);
      }
      return buildUpstreamErrorResult(error, fallbackErrorMessage);
    }
  };

  if (isForce) {
    return executeWithForceCooldown({
      cacheKey,
      isForce: true,
      fetchUpstream: runUpstream,
    });
  }

  const existing = getInFlightRequest<ProxyJsonResult<T>>(cacheKey);
  if (existing) {
    const result = await existing;
    return proxyResultToResponse(result, { coalesced: false });
  }

  const promise = runUpstream().finally(() => {
    deleteInFlightRequest(cacheKey);
  });
  setInFlightRequest(cacheKey, promise);

  const result = await promise;
  return proxyResultToResponse(result, { coalesced: false });
}
