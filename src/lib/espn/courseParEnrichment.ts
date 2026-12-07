import { ESPNEventStatus } from '@/types/espn';

export interface CoreCourseHole {
  number?: number;
  shotsToPar?: number;
}

export interface CoreCourse {
  id?: string | number;
  name?: string;
  shotsToPar?: number;
  holes?: CoreCourseHole[];
}

export interface CoreEventPayload {
  status?: ESPNEventStatus;
  competitions?: Array<{ status?: ESPNEventStatus }>;
  events?: Array<{ status?: ESPNEventStatus }>;
  courses?: CoreCourse[];
}

export interface PlayerSummaryRound {
  period?: number;
  value?: number;
  status?: ESPNEventStatus;
  courseId?: string | number;
  course?: { id?: string | number };
  courseHoles?: Array<number | undefined>;
  courseName?: string;
  shotsToPar?: number;
  [key: string]: unknown;
}

export interface PlayerSummaryPayload {
  status?: ESPNEventStatus;
  events?: Array<{ status?: ESPNEventStatus }>;
  courseId?: string | number;
  course?: { id?: string | number };
  competitor?: {
    courseId?: string | number;
    course?: { id?: string | number };
  };
  rounds?: PlayerSummaryRound[];
  courseHoles?: Array<number | undefined>;
  courseName?: string;
  shotsToPar?: number;
  [key: string]: unknown;
}

interface StatusCarrierPayload {
  status?: ESPNEventStatus;
  events?: Array<{ status?: ESPNEventStatus }>;
  competitions?: Array<{ status?: ESPNEventStatus }>;
}

/**
 * Determine whether an ESPNEventStatus represents an active in-progress tournament.
 */
export function isEspnStatusActive(status?: ESPNEventStatus): boolean {
  if (!status) return false;

  const state = status.type?.state;
  const name = status.type?.name;
  if (state === 'in' || name === 'STATUS_IN_PROGRESS' || name === 'STATUS_PLAYOFF') {
    return true;
  }

  const detail = (status.type?.detail || status.type?.description || '').toLowerCase();
  return detail.includes('in progress') || detail.includes('playoff');
}

/**
 * Extract the primary ESPNEventStatus from a scoreboard, leaderboard, or core event payload.
 */
export function extractEspnEventStatus(data: unknown): ESPNEventStatus | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const payload = data as StatusCarrierPayload;

  if (payload.status) return payload.status;
  if (Array.isArray(payload.events) && payload.events[0]?.status) {
    return payload.events[0].status;
  }
  if (Array.isArray(payload.competitions) && payload.competitions[0]?.status) {
    return payload.competitions[0].status;
  }
  return undefined;
}

/**
 * Check if any event in a leaderboard/scoreboard payload is actively in progress.
 */
export function isEspnEventActive(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const payload = data as StatusCarrierPayload;

  if (isEspnStatusActive(payload.status)) {
    return true;
  }
  if (Array.isArray(payload.events) && payload.events.length > 0) {
    return payload.events.some((event) => isEspnStatusActive(event?.status));
  }
  if (Array.isArray(payload.competitions) && payload.competitions.length > 0) {
    return payload.competitions.some((comp) => isEspnStatusActive(comp?.status));
  }
  return false;
}

function extractSummaryCourseId(data: PlayerSummaryPayload): string | number | undefined {
  const topLevelId = data.courseId ?? data.course?.id;
  if (topLevelId !== undefined && topLevelId !== null && String(topLevelId).trim() !== '') {
    return topLevelId;
  }

  const competitorCourseId = data.competitor?.courseId ?? data.competitor?.course?.id;
  if (
    competitorCourseId !== undefined &&
    competitorCourseId !== null &&
    String(competitorCourseId).trim() !== ''
  ) {
    return competitorCourseId;
  }

  if (Array.isArray(data.rounds) && data.rounds.length > 0) {
    for (let i = data.rounds.length - 1; i >= 0; i--) {
      const round = data.rounds[i];
      const roundCourseId = round?.courseId ?? round?.course?.id;
      if (
        roundCourseId !== undefined &&
        roundCourseId !== null &&
        String(roundCourseId).trim() !== ''
      ) {
        return roundCourseId;
      }
    }
  }

  return undefined;
}

function resolveCourseFromEvent(
  courses: CoreCourse[] | undefined,
  courseId?: string | number
): CoreCourse | undefined {
  if (!Array.isArray(courses) || courses.length === 0) return undefined;

  if (courseId !== undefined && courseId !== null && String(courseId).trim() !== '') {
    const matched = courses.find(
      (c) => c?.id !== undefined && c?.id !== null && String(c.id) === String(courseId)
    );
    if (matched) return matched;
  }

  return courses[0];
}

function withAttachedCourse<
  T extends {
    courseName?: string;
    shotsToPar?: number;
    courseHoles?: Array<number | undefined>;
  },
>(target: T, course: CoreCourse | undefined): T {
  if (!course) return target;
  const next = { ...target };
  if (course.name !== undefined) {
    next.courseName = course.name;
  }
  if (course.shotsToPar !== undefined) {
    next.shotsToPar = course.shotsToPar;
  }
  if (Array.isArray(course.holes) && course.holes.length > 0) {
    next.courseHoles = course.holes.map((h) => h.shotsToPar);
  }
  return next;
}

/**
 * Enrich a raw ESPN player summary payload with multi-course hole par metadata from the
 * core event payload without mutating the caller's input objects.
 */
export function enrichPlayerSummaryWithCourseMetadata(
  summaryData: PlayerSummaryPayload,
  coreEventData?: CoreEventPayload
): PlayerSummaryPayload {
  const courses = coreEventData?.courses;
  if (!Array.isArray(courses) || courses.length === 0) {
    return summaryData;
  }

  const targetCourseId = extractSummaryCourseId(summaryData);
  const topCourse = resolveCourseFromEvent(courses, targetCourseId);
  const enriched = withAttachedCourse(summaryData, topCourse);

  if (Array.isArray(summaryData.rounds)) {
    enriched.rounds = summaryData.rounds.map((round) => {
      const roundCourseId = round?.courseId ?? round?.course?.id;
      if (
        roundCourseId !== undefined &&
        roundCourseId !== null &&
        String(roundCourseId).trim() !== ''
      ) {
        const matchedRoundCourse = resolveCourseFromEvent(courses, roundCourseId);
        return withAttachedCourse(round, matchedRoundCourse);
      }
      return { ...round };
    });
  }

  return enriched;
}

/**
 * Infer whether a player summary payload belongs to an active in-progress tournament.
 */
export function determinePlayerSummaryLiveState(
  summaryData: PlayerSummaryPayload,
  coreEventData?: CoreEventPayload
): boolean | undefined {
  const coreStatus = extractEspnEventStatus(coreEventData);
  if (coreStatus) {
    return isEspnStatusActive(coreStatus);
  }

  const summaryStatus = extractEspnEventStatus(summaryData);
  if (summaryStatus) {
    return isEspnStatusActive(summaryStatus);
  }

  if (Array.isArray(summaryData.rounds) && summaryData.rounds.length > 0) {
    if (summaryData.rounds.some((round) => isEspnStatusActive(round?.status))) {
      return true;
    }
    if (
      summaryData.rounds.length >= 4 &&
      summaryData.rounds.every(
        (round) =>
          round?.status?.type?.state === 'post' || round?.status?.type?.completed === true
      )
    ) {
      return false;
    }
  }

  return undefined;
}
