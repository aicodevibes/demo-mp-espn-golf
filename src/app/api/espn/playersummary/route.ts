import { NextRequest } from 'next/server';
import {
  enrichPlayerSummaryWithCourseMetadata,
  determinePlayerSummaryLiveState,
  CoreEventPayload,
  PlayerSummaryPayload,
} from '@/lib/espn';
import {
  getCoreEventSnapshot,
  setCoreEventSnapshot,
  getInFlightCoreEventRequest,
  setInFlightCoreEventRequest,
  deleteInFlightCoreEventRequest,
} from '../serverCache';
import {
  LIVE_MAX_STALE_MS,
  RELAXED_MAX_STALE_MS,
  LIVE_REVALIDATE_SECONDS,
  RELAXED_REVALIDATE_SECONDS,
  LIVE_FRESH_TTL_MS,
  RELAXED_FRESH_TTL_MS,
  validateEspnQueryParams,
  isStatusActive,
  extractEventStatus,
  createUpstreamFetchOptions,
  proxyEspnEndpoint,
} from '../proxyUtils';

const CORE_EVENT_REVALIDATE_SECONDS = 3600;
const CORE_EVENT_MAX_AGE_MS = CORE_EVENT_REVALIDATE_SECONDS * 1000;

function resolvePlayerSummaryMaxAgeMs(data: unknown, isLive?: boolean): number {
  if (isLive !== undefined) {
    return isLive ? LIVE_MAX_STALE_MS : RELAXED_MAX_STALE_MS;
  }
  const status = extractEventStatus(data);
  if (status) {
    return isStatusActive(status) ? LIVE_MAX_STALE_MS : RELAXED_MAX_STALE_MS;
  }
  return LIVE_MAX_STALE_MS;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const validationError = validateEspnQueryParams(searchParams, {
    requireEventIdAndPlayerId: true,
  });
  if (validationError) return validationError;

  const eventId = searchParams.get('eventId') as string;
  const playerId = searchParams.get('playerId') as string;
  const season = searchParams.get('season') || new Date().getFullYear().toString();
  const isForce = searchParams.get('force') === 'true';

  const cacheKey = `playersummary:${eventId}:${playerId}:${season}`;

  return proxyEspnEndpoint<PlayerSummaryPayload>({
    cacheKey,
    isForce,
    freshTtlMs: (_data, isLive) => (isLive === false ? RELAXED_FRESH_TTL_MS : LIVE_FRESH_TTL_MS),
    maxStaleMs: resolvePlayerSummaryMaxAgeMs,
    fallbackErrorMessage: 'Failed to fetch ESPN Player Summary',
    executeFetch: async ({ isForce: force, priorLive }) => {
      const playerSummaryUrl = new URL(
        `https://site.web.api.espn.com/apis/site/v2/sports/golf/pga/leaderboard/${encodeURIComponent(eventId)}/playersummary`
      );
      playerSummaryUrl.searchParams.set('season', season);
      playerSummaryUrl.searchParams.set('player', playerId);

      const summaryRevalidate =
        priorLive === false ? RELAXED_REVALIDATE_SECONDS : LIVE_REVALIDATE_SECONDS;

      const playerSummaryFetchOptions = createUpstreamFetchOptions({
        isForce: force,
        revalidate: summaryRevalidate,
        tags: ['espn-playersummary'],
      });

      const cachedCoreEvent = getCoreEventSnapshot<CoreEventPayload>(eventId, CORE_EVENT_MAX_AGE_MS);
      const existingCoreInFlight =
        cachedCoreEvent === undefined
          ? getInFlightCoreEventRequest<CoreEventPayload>(eventId)
          : undefined;

      let resolveSharedCore: ((value: CoreEventPayload | undefined) => void) | null = null;
      let coreResponsePromise: Promise<Response | null> | null = null;

      if (cachedCoreEvent === undefined && !existingCoreInFlight) {
        const coreEventUrl = new URL(
          `https://sports.core.api.espn.com/v2/sports/golf/leagues/pga/events/${encodeURIComponent(eventId)}`
        );
        // Core course-hole par metadata stays on the 1-hour cache even during manual force=true refresh
        const coreEventFetchOptions = createUpstreamFetchOptions({
          isForce: false,
          revalidate: CORE_EVENT_REVALIDATE_SECONDS,
          tags: ['espn-core-event'],
          useNextRevalidate: true,
        });

        const sharedCorePromise = new Promise<CoreEventPayload | undefined>((resolve) => {
          resolveSharedCore = resolve;
        }).finally(() => {
          deleteInFlightCoreEventRequest(eventId);
        });
        setInFlightCoreEventRequest(eventId, sharedCorePromise);

        coreResponsePromise = fetch(coreEventUrl.toString(), coreEventFetchOptions).catch(() => null);
      }

      let resolvedCoreSettled = false;
      const settleSharedCore = (value: CoreEventPayload | undefined) => {
        if (!resolvedCoreSettled) {
          resolvedCoreSettled = true;
          resolveSharedCore?.(value);
        }
      };

      try {
        const summaryFetchPromise = fetch(playerSummaryUrl.toString(), playerSummaryFetchOptions);

        let res: Response;
        let eventRes: Response | null = null;
        let parsedCoreEventData: CoreEventPayload | undefined = cachedCoreEvent;

        if (coreResponsePromise) {
          [res, eventRes] = await Promise.all([summaryFetchPromise, coreResponsePromise]);
        } else if (existingCoreInFlight) {
          [res, parsedCoreEventData] = await Promise.all([summaryFetchPromise, existingCoreInFlight]);
        } else {
          res = await summaryFetchPromise;
        }

        if (!res.ok) {
          settleSharedCore(undefined);
          return {
            ok: false,
            status: res.status,
            error: `ESPN PlayerSummary API returned status ${res.status}`,
          };
        }

        const data = (await res.json()) as PlayerSummaryPayload;

        // Parse core event body after summary res.json() so shared Response mocks are never double-read
        if (coreResponsePromise) {
          if (eventRes && eventRes.ok && eventRes !== res && !eventRes.bodyUsed) {
            try {
              const rawCoreText = await eventRes.text();
              if (rawCoreText && rawCoreText.trim().length > 0) {
                parsedCoreEventData = JSON.parse(rawCoreText) as CoreEventPayload;
                setCoreEventSnapshot(eventId, parsedCoreEventData);
              }
            } catch {
              // Ignore non-JSON or unreadable core event bodies cleanly
            }
          }
          settleSharedCore(parsedCoreEventData);
        }

        const enriched = enrichPlayerSummaryWithCourseMetadata(data, parsedCoreEventData);
        const isLive = determinePlayerSummaryLiveState(enriched, parsedCoreEventData);

        return {
          ok: true,
          data: enriched,
          isLive,
        };
      } finally {
        settleSharedCore(undefined);
      }
    },
  });
}
