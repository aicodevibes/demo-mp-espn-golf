import { NextRequest } from 'next/server';
import {
  LIVE_MAX_STALE_MS,
  RELAXED_MAX_STALE_MS,
  LIVE_REVALIDATE_SECONDS,
  RELAXED_REVALIDATE_SECONDS,
  LIVE_FRESH_TTL_MS,
  RELAXED_FRESH_TTL_MS,
  validateEspnQueryParams,
  isEventActive,
  createUpstreamFetchOptions,
  proxyEspnEndpoint,
} from '../proxyUtils';

const LEADERBOARD_UPSTREAM_BASE = 'https://site.web.api.espn.com/apis/site/v2/sports/golf/leaderboard';
const SCOREBOARD_UPSTREAM_BASE = 'https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard';

interface UpstreamErrorPayload {
  message?: string;
  error?: string;
}

function resolveLeaderboardMaxAgeMs(data: unknown, isLive?: boolean): number {
  const active = isLive ?? isEventActive(data);
  return active ? LIVE_MAX_STALE_MS : RELAXED_MAX_STALE_MS;
}

function resolveLeaderboardFreshTtlMs(data: unknown, isLive?: boolean): number {
  const active = isLive ?? isEventActive(data);
  return active ? LIVE_FRESH_TTL_MS : RELAXED_FRESH_TTL_MS;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const validationError = validateEspnQueryParams(searchParams);
  if (validationError) return validationError;

  const eventId = searchParams.get('event');
  const isForce = searchParams.get('force') === 'true';
  const cacheKey = `leaderboard:${eventId || 'default'}`;

  return proxyEspnEndpoint({
    cacheKey,
    isForce,
    freshTtlMs: resolveLeaderboardFreshTtlMs,
    maxStaleMs: resolveLeaderboardMaxAgeMs,
    fallbackErrorMessage: 'Failed to fetch ESPN Leaderboard',
    executeFetch: async ({ isForce: force, priorLive }) => {
      const upstreamUrl = eventId
        ? new URL(LEADERBOARD_UPSTREAM_BASE)
        : new URL(SCOREBOARD_UPSTREAM_BASE);
      if (eventId) {
        upstreamUrl.searchParams.set('event', eventId);
      }

      const revalidate =
        priorLive === false ? RELAXED_REVALIDATE_SECONDS : LIVE_REVALIDATE_SECONDS;

      const fetchOptions = createUpstreamFetchOptions({
        isForce: force,
        revalidate,
        tags: ['espn-leaderboard'],
      });

      const res = await fetch(upstreamUrl.toString(), fetchOptions);
      if (!res.ok) {
        let errorMessage = `ESPN Leaderboard API returned status ${res.status}`;
        try {
          const errorData = (await res.json()) as UpstreamErrorPayload;
          if (errorData && (errorData.message || errorData.error)) {
            errorMessage = errorData.message || errorData.error || errorMessage;
          }
        } catch {
          // Fall back to default status string on non-JSON body
        }
        return {
          ok: false,
          status: res.status,
          error: errorMessage,
        };
      }

      const data: unknown = await res.json();
      const active = isEventActive(data);

      return {
        ok: true,
        data,
        isLive: active,
      };
    },
  });
}
