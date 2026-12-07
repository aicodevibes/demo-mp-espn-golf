import { NextRequest } from 'next/server';
import { parseESPNScoreboardResponse } from '@/lib/espn';
import {
  RELAXED_MAX_STALE_MS,
  validateEspnQueryParams,
  createUpstreamFetchOptions,
  proxyEspnEndpoint,
} from '../proxyUtils';

const SCOREBOARD_UPSTREAM_BASE = 'https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard';
const SCOREBOARD_REVALIDATE_SECONDS = 60;
const SCOREBOARD_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=120';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const validationError = validateEspnQueryParams(searchParams);
  if (validationError) return validationError;

  const eventId = searchParams.get('event');
  const isForce = searchParams.get('force') === 'true';
  const cacheKey = `scoreboard:${eventId || 'default'}`;

  return proxyEspnEndpoint({
    cacheKey,
    isForce,
    freshTtlMs: SCOREBOARD_REVALIDATE_SECONDS * 1000,
    maxStaleMs: RELAXED_MAX_STALE_MS,
    fallbackErrorMessage: 'Failed to fetch ESPN Scoreboard',
    executeFetch: async ({ isForce: force }) => {
      const upstreamUrl = new URL(SCOREBOARD_UPSTREAM_BASE);
      if (eventId) {
        upstreamUrl.searchParams.set('event', eventId);
      }

      const fetchOptions = createUpstreamFetchOptions({
        isForce: force,
        revalidate: SCOREBOARD_REVALIDATE_SECONDS,
        tags: ['espn-scoreboard'],
      });

      const res = await fetch(upstreamUrl.toString(), fetchOptions);
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          error: `ESPN API returned status ${res.status}`,
        };
      }

      const data: unknown = await res.json();
      const events = parseESPNScoreboardResponse(data);

      return {
        ok: true,
        data: { events },
        cacheControl: SCOREBOARD_CACHE_CONTROL,
      };
    },
  });
}
