import { ESPNCompetitor, ESPNCompetitorScore, ESPNCourse, ESPNEvent, ESPNEventStatus, ESPNCalendarItem } from '@/types/espn';

const MIN_VALID_SEASON_YEAR = 1900;
const MAX_VALID_SEASON_YEAR = 9999;

/**
 * Normalizes a candidate 4-digit PGA Tour season year, falling back to the current calendar year.
 */
export function normalizeSeason(season?: number): number {
  if (
    typeof season === 'number' &&
    Number.isInteger(season) &&
    season >= MIN_VALID_SEASON_YEAR &&
    season <= MAX_VALID_SEASON_YEAR
  ) {
    return season;
  }
  return new Date().getFullYear();
}

/**
 * Resolve the 4-digit PGA Tour season year from an ESPN event, falling back to
 * UTC year of `event.date` and finally the current calendar year.
 */
export function resolveEventSeason(
  event?: Pick<ESPNEvent, 'season' | 'date'> | null
): number {
  const explicitYear = event?.season?.year;
  if (
    typeof explicitYear === 'number' &&
    Number.isInteger(explicitYear) &&
    explicitYear >= MIN_VALID_SEASON_YEAR &&
    explicitYear <= MAX_VALID_SEASON_YEAR
  ) {
    return explicitYear;
  }

  if (event?.date) {
    const parsed = new Date(event.date);
    if (!Number.isNaN(parsed.getTime())) {
      const utcYear = parsed.getUTCFullYear();
      if (utcYear >= MIN_VALID_SEASON_YEAR && utcYear <= MAX_VALID_SEASON_YEAR) {
        return utcYear;
      }
    }
  }

  return new Date().getFullYear();
}

export interface CourseParResolutionOptions {
  eventCourses?: ESPNCourse[] | null;
  eventCourseHoles?: number[];
  eventStatus?: ESPNEventStatus | null;
  hasCut?: boolean;
}

/**
 * Parses an explicit ESPN relative score string (e.g. "-2", "+1", "E", "EVEN", "0").
 * Returns null for non-numeric or out-of-range strings.
 */
function parseRelativeScoreString(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && Math.abs(raw) <= 30) {
    return Math.trunc(raw);
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  if (trimmed === 'E' || trimmed === 'EVEN' || trimmed === '0') {
    return 0;
  }
  if (/^[+-]\d+$/.test(trimmed)) {
    const parsed = parseInt(trimmed.replace('+', ''), 10);
    if (!isNaN(parsed) && Math.abs(parsed) <= 30) {
      return parsed;
    }
  }
  return null;
}

/**
 * Resolves ESPN course par from `event.courses` (matching `courseId` when present, falling back to `courses[0]`)
 * or an 18-hole `eventCourseHoles` array.
 */
export function resolveEspnCoursePar(
  eventCourses?: ESPNCourse[] | null,
  eventCourseHoles?: number[],
  courseId?: string | number | null
): number | null {
  if (Array.isArray(eventCourses) && eventCourses.length > 0) {
    const matched =
      courseId !== undefined && courseId !== null && String(courseId).trim() !== ''
        ? eventCourses.find(
            (c) => c?.id !== undefined && c?.id !== null && String(c.id) === String(courseId)
          )
        : undefined;
    const course = matched || eventCourses[0];
    if (course) {
      if (typeof course.shotsToPar === 'number' && course.shotsToPar > 50) {
        return course.shotsToPar;
      }
      if (Array.isArray(course.holes) && course.holes.length > 0) {
        const sum = course.holes.reduce(
          (acc, h) => acc + (typeof h?.shotsToPar === 'number' && h.shotsToPar > 0 ? h.shotsToPar : 4),
          0
        );
        if (sum > 50) return sum;
      }
    }
  }

  if (Array.isArray(eventCourseHoles) && eventCourseHoles.length > 0) {
    const sum = eventCourseHoles.reduce(
      (acc, p) => acc + (typeof p === 'number' && p > 0 ? p : 4),
      0
    );
    if (sum > 50) return sum;
  }

  return null;
}

export function formatEventDates(startDate?: string, endDate?: string): string {
  if (!startDate) return '';
  try {
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : start;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const startMonth = months[start.getUTCMonth()];
    const startDay = start.getUTCDate();
    const endMonth = months[end.getUTCMonth()];
    const endDay = end.getUTCDate();
    const year = end.getUTCFullYear();

    if (startMonth === endMonth) {
      return `${startMonth} ${startDay} – ${endDay}, ${year}`;
    }
    return `${startMonth} ${startDay} – ${endMonth} ${endDay}, ${year}`;
  } catch (err) {
    return '';
  }
}

export function formatScoreDisplay(score: ESPNCompetitorScore, eventStatus?: any): string {
  const state = eventStatus?.type?.state || eventStatus?.state;
  const typeName = eventStatus?.type?.name;
  const thru = eventStatus?.thru;

  const isPreEvent =
    state === 'pre' ||
    typeName === 'STATUS_SCHEDULED' ||
    (thru === 0 && eventStatus?.type?.completed === false && eventStatus?.type?.description === 'Scheduled');

  if (score === null || score === undefined || score === '') return isPreEvent ? '-' : 'E';
  if (typeof score === 'string') {
    const trimmed = score.trim();
    if (trimmed === '' || trimmed === '0' || trimmed === 'EVEN') return isPreEvent ? '-' : 'E';
    if (trimmed === 'E' && isPreEvent) return '-';
    if (trimmed === 'E' || trimmed === 'EVEN') return 'E';
    return trimmed;
  }
  if (typeof score === 'number') {
    if (score === 0) return isPreEvent ? '-' : 'E';
    return score > 0 ? `+${score}` : String(score);
  }
  if (typeof score === 'object') {
    if (score.displayValue !== undefined && score.displayValue !== null) {
      const disp = String(score.displayValue).trim();
      if (disp === '-' && isPreEvent) return '-';
      if (disp === '' || disp === '0' || disp === 'EVEN') return isPreEvent ? '-' : 'E';
      if (disp === 'E' && isPreEvent) return '-';
      if (disp === 'E' || disp === 'EVEN') return 'E';
      return disp;
    }
    if (score.value !== undefined && score.value !== null) {
      const val = Number(score.value);
      if (isNaN(val) || val === 0) return isPreEvent ? '-' : 'E';
      return val > 0 ? `+${val}` : String(val);
    }
  }
  return isPreEvent ? '-' : 'E';
}

export interface ScoreMeta {
  formattedScore: string;
  isUnderPar: boolean;
  isOverPar: boolean;
}

export function getScoreMeta(score: ESPNCompetitorScore, eventStatus?: any): ScoreMeta {
  const formattedScore = formatScoreDisplay(score, eventStatus);
  const isUnderPar = formattedScore.startsWith('-');
  const isOverPar = formattedScore.startsWith('+');
  return { formattedScore, isUnderPar, isOverPar };
}

/**
 * Formats a competitor's Thru display string ('-', '14', 'F', 'CUT', 'WD', 'DQ')
 */
export function formatThruDisplay(
  comp?: ESPNCompetitor | null,
  eventStatus?: ESPNEventStatus | null,
  hasCut: boolean = true
): string {
  if (!comp) return '-';
  const statusInfo = getPlayerStatusInfo(comp, eventStatus, hasCut);
  if (statusInfo.isCut) return 'CUT';
  if (statusInfo.isWD) return 'WD';
  if (statusInfo.isDQ) return 'DQ';

  const thru = comp.status?.thru;
  const compState = comp.status?.type?.state;
  const eventState = eventStatus?.type?.state;

  // Check if competitor has completed any rounds (e.g. Round 1 complete with Round 2 scheduled)
  const completedRounds = (comp.linescores || []).filter(
    (ls: any) => typeof ls.value === 'number' && ls.value > 0
  ).length;

  // 1. If currently playing a live round on the course
  if (compState === 'in' && typeof thru === 'number' && thru > 0) {
    if (thru === 18) return 'F';
    return `${thru}`;
  }

  // 2. If finished 18 holes, post-round, or full tournament post
  if (thru === 18 || compState === 'post' || comp.status?.type?.completed === true || eventState === 'post') {
    return 'F';
  }

  // 3. If between rounds (completed previous round(s), but next round has not yet teed off)
  if (completedRounds > 0 && (compState === 'pre' || thru === 0 || thru === null || thru === undefined)) {
    return 'F';
  }

  // 4. Pre-tournament or unstarted player with no completed rounds
  return '-';
}

/**
 * Calculates a competitor's real-time cumulative score to par across all completed and in-progress rounds.
 * Enforces strict par precedence:
 * 1. Admin ContestConfig.coursePar override (> 50)
 * 2. ESPN event.courses shotsToPar / holes sum (matching courseId when present)
 * 3. Direct ESPN statistics scoreToPar / displayValue
 * 4. 72 fallback only as last resort
 */
export function getGolferCumulativeScoreToPar(
  comp: ESPNCompetitor,
  eventStatus?: ESPNEventStatus | null,
  courseParOrHasCut?: number | boolean | null,
  options?: CourseParResolutionOptions
): ScoreMeta {
  if (!comp) return getScoreMeta('-', eventStatus);

  const coursePar = typeof courseParOrHasCut === 'number' ? courseParOrHasCut : null;
  const hasCut =
    typeof courseParOrHasCut === 'boolean' ? courseParOrHasCut : (options?.hasCut ?? true);

  const statusInfo = getPlayerStatusInfo(comp, eventStatus, hasCut);
  if (statusInfo.isCut) return { formattedScore: 'CUT', isUnderPar: false, isOverPar: false };
  if (statusInfo.isWD) return { formattedScore: 'WD', isUnderPar: false, isOverPar: false };
  if (statusInfo.isDQ) return { formattedScore: 'DQ', isUnderPar: false, isOverPar: false };

  const adminCoursePar = typeof coursePar === 'number' && coursePar > 50 ? coursePar : null;
  const eventCourses = options?.eventCourses ?? null;
  const eventCourseHoles = options?.eventCourseHoles;
  const hasAuthoritativePar =
    adminCoursePar !== null ||
    resolveEspnCoursePar(eventCourses, eventCourseHoles, comp.courseId ?? comp.course?.id) !== null;

  const extractStatScoreMeta = (): ScoreMeta | null => {
    if (!comp.statistics || !Array.isArray(comp.statistics)) return null;
    const statScore = comp.statistics.find((s: any) => s?.name === 'scoreToPar');
    if (statScore?.displayValue) {
      const dv = String(statScore.displayValue).trim();
      if (dv === 'E' || dv === 'EVEN' || dv.startsWith('+') || dv.startsWith('-')) {
        const fmt = dv === 'EVEN' || dv === 'E' ? 'E' : dv;
        return { formattedScore: fmt, isUnderPar: fmt.startsWith('-'), isOverPar: fmt.startsWith('+') };
      }
    } else if (typeof statScore?.value === 'number') {
      const val = statScore.value;
      const fmt = val === 0 ? 'E' : val > 0 ? `+${val}` : `${val}`;
      return { formattedScore: fmt, isUnderPar: fmt.startsWith('-'), isOverPar: fmt.startsWith('+') };
    }
    return null;
  };

  const computeFromLinescores = (requireAuthoritativeOnly: boolean): ScoreMeta | null => {
    if (!comp.linescores || !Array.isArray(comp.linescores) || comp.linescores.length === 0) {
      return null;
    }

    let cumulative = 0;
    let hasValidRound = false;

    for (const ls of comp.linescores) {
      if (!ls) continue;

      if (typeof ls.value === 'number' && ls.value > 0) {
        // If evaluating under authoritative par override, avoid guessing unlabelled partial rounds when statistics exist
        if (requireAuthoritativeOnly && ls.value < 50 && parseRelativeScoreString(ls.displayValue) === null) {
          return null;
        }
        const rd = ls.period || 1;
        const res = evaluateGolferRoundScore(comp, rd, adminCoursePar, eventCourseHoles, {
          eventCourses,
          eventStatus,
          hasCut,
        });
        if (res.scoreToPar !== null) {
          cumulative += res.scoreToPar;
          hasValidRound = true;
        }
      } else if (ls.displayValue) {
        const parsed = parseRelativeScoreString(ls.displayValue);
        if (parsed !== null) {
          cumulative += parsed;
          hasValidRound = true;
        }
      }
    }

    if (!hasValidRound) return null;
    const formattedScore = cumulative === 0 ? 'E' : cumulative > 0 ? `+${cumulative}` : `${cumulative}`;
    return {
      formattedScore,
      isUnderPar: formattedScore.startsWith('-'),
      isOverPar: formattedScore.startsWith('+'),
    };
  };

  // 1 & 2. When Admin coursePar or ESPN course par is known, evaluate linescores with authoritative par first
  if (hasAuthoritativePar) {
    const authResult = computeFromLinescores(true);
    if (authResult) return authResult;
  }

  // 3a. Direct ESPN statistics array 'scoreToPar'
  const statMeta = extractStatScoreMeta();
  if (statMeta) return statMeta;

  // 3b & 4. Sum linescores (uses direct ls.displayValue / comp.score inference first, 72 fallback last)
  const linescoreMeta = computeFromLinescores(false);
  if (linescoreMeta) return linescoreMeta;

  // 3c. Check if comp.score is a simple top-level string (e.g. "-4", "+2", "E") or object fallback
  if (comp.score !== null && comp.score !== undefined) {
    if (typeof comp.score === 'string') {
      const trimmed = comp.score.trim();
      if (trimmed.startsWith('-') || trimmed.startsWith('+') || trimmed === 'E' || trimmed === 'EVEN') {
        const fmt = trimmed === 'EVEN' || trimmed === 'E' ? 'E' : trimmed;
        return { formattedScore: fmt, isUnderPar: fmt.startsWith('-'), isOverPar: fmt.startsWith('+') };
      }
    } else if (typeof comp.score === 'object') {
      const dv = comp.score.displayValue ? String(comp.score.displayValue).trim() : '';
      if (dv.startsWith('-') || dv.startsWith('+') || dv === 'E' || dv === 'EVEN') {
        const fmt = dv === 'EVEN' || dv === 'E' ? 'E' : dv;
        return { formattedScore: fmt, isUnderPar: fmt.startsWith('-'), isOverPar: fmt.startsWith('+') };
      }
    }
  }

  // Fallback to default score meta formatting
  return getScoreMeta(comp.score, comp.status || eventStatus);
}



export interface ESPNScoreboardPayload {
  events?: ESPNEvent[];
  leagues?: Array<{
    calendar?: ESPNCalendarItem[];
  }>;
}

export function parseESPNScoreboardResponse(data: ESPNScoreboardPayload | unknown): ESPNEvent[] {
  if (!data || typeof data !== 'object') return [];
  const payload = data as ESPNScoreboardPayload;
  const liveEvents: ESPNEvent[] = payload.events || [];
  const liveEventsMap = new Map(liveEvents.map((e) => [e.id, e]));

  const calendarItems: ESPNCalendarItem[] = payload.leagues?.[0]?.calendar || [];
  const calendarEvents: ESPNEvent[] = calendarItems.map((item) => {
    if (liveEventsMap.has(item.id)) {
      return liveEventsMap.get(item.id)!;
    }
    return {
      id: item.id,
      name: item.label || item.name || 'PGA Event',
      shortName: item.label || item.name,
      date: item.startDate || item.date,
      endDate: item.endDate,
      status: item.status || {
        type: {
          name: 'STATUS_SCHEDULED',
          description: 'Scheduled',
          detail: '',
          state: 'pre',
        },
      },
    };
  });

  return calendarEvents.length > 0 ? calendarEvents : liveEvents;
}

/**
 * Resolves the active ESPN event metadata immediately from scoreboard fallback
 * while detailed event leaderboard payload is loading asynchronously.
 */
export function resolveActiveEvent(
  events: ESPNEvent[] = [],
  activeEventObj: ESPNEvent | null = null,
  activeEventId?: string | null
): ESPNEvent | null {
  if (activeEventObj && (!activeEventId || activeEventObj.id === activeEventId)) {
    return activeEventObj;
  }
  if (activeEventId && events.length > 0) {
    const found = events.find((e) => e.id === activeEventId);
    if (found) return found;
  }
  if (events.length > 0) {
    // Look for live in-progress event
    const liveEvent = events.find(
      (e) =>
        e.status?.type?.state === 'in' ||
        e.status?.type?.description?.toLowerCase().includes('in progress') ||
        e.status?.type?.detail?.toLowerCase().includes('in progress')
    );
    if (liveEvent) return liveEvent;
    return events[0] || null;
  }
  return activeEventObj || null;
}

/**
 * Merges tournament-level `event.status` with competition-level `event.competitions[0].status`.
 * Preserves tournament-level `type.state` / `type.completed` so a round-end `STATUS_PLAY_COMPLETE`
 * (`state: 'post'`) never falsely marks an active multi-round tournament as final.
 */
export function resolveEffectiveEventStatus(event?: ESPNEvent | null): ESPNEventStatus | undefined {
  const evStatus = event?.status;
  const compStatus = event?.competitions?.[0]?.status;

  if (!evStatus && !compStatus) return undefined;
  if (!compStatus) return evStatus;
  if (!evStatus) return compStatus;

  const period =
    typeof evStatus.period === 'number' && evStatus.period > 0
      ? evStatus.period
      : (compStatus.period ?? evStatus.period);

  const detail =
    evStatus.type?.detail ||
    compStatus.type?.detail ||
    evStatus.type?.description ||
    compStatus.type?.description;

  const shortDetail =
    evStatus.type?.shortDetail ||
    compStatus.type?.shortDetail ||
    evStatus.type?.detail ||
    compStatus.type?.detail;

  return {
    ...evStatus,
    period,
    type: {
      ...(compStatus.type || {}),
      ...(evStatus.type || {}),
      state: evStatus.type?.state || compStatus.type?.state,
      completed:
        evStatus.type?.completed !== undefined
          ? evStatus.type.completed
          : compStatus.type?.completed,
      detail,
      shortDetail,
    },
    roundStatus: compStatus,
  };
}

/**
 * Returns true when competition roundStatus confirms the specified round has completed play.
 */
export function isRoundPlayComplete(
  eventStatus?: ESPNEventStatus | null,
  round?: number
): boolean {
  if (typeof round !== 'number' || round <= 0) return false;
  const rs = eventStatus?.roundStatus;
  if (!rs || typeof rs.period !== 'number') return false;
  if (rs.period > round) return true;
  if (rs.period === round) {
    const name = (rs.type?.name || '').toUpperCase();
    const detail = (rs.type?.detail || '').toLowerCase();
    return Boolean(
      name === 'STATUS_PLAY_COMPLETE' ||
        rs.type?.state === 'post' ||
        rs.type?.completed === true ||
        detail.includes('play complete')
    );
  }
  return false;
}

/**
 * Attaches nested hole-by-hole `linescores` from scoreboard competitors onto leaderboard
 * competitors when the leaderboard payload omits hole-level arrays.
 */
export function mergeCompetitorHoleLinescores(
  leaderboardComps: ESPNCompetitor[],
  scoreboardComps?: ESPNCompetitor[] | null
): ESPNCompetitor[] {
  if (!Array.isArray(leaderboardComps) || leaderboardComps.length === 0) {
    return leaderboardComps || [];
  }
  if (!Array.isArray(scoreboardComps) || scoreboardComps.length === 0) {
    return leaderboardComps;
  }

  const scoreboardMap = new Map<string, ESPNCompetitor>();
  scoreboardComps.forEach((c) => {
    const id = c?.athlete?.id || c?.id;
    if (id) scoreboardMap.set(id, c);
  });

  return leaderboardComps.map((comp) => {
    const id = comp?.athlete?.id || comp?.id;
    const sbComp = id ? scoreboardMap.get(id) : undefined;
    if (
      !sbComp ||
      !Array.isArray(sbComp.linescores) ||
      sbComp.linescores.length === 0 ||
      !Array.isArray(comp.linescores) ||
      comp.linescores.length === 0
    ) {
      return comp;
    }

    const sbRoundsByPeriod = new Map<number, NonNullable<ESPNCompetitor['linescores']>[number]>();
    sbComp.linescores.forEach((ls, idx) => {
      const period = ls.period ?? idx + 1;
      sbRoundsByPeriod.set(period, ls);
    });

    let changed = false;
    const mergedLinescores = comp.linescores.map((ls, idx) => {
      if (Array.isArray(ls.linescores) && ls.linescores.length > 0) {
        return ls;
      }
      const period = ls.period ?? idx + 1;
      const sbRound = sbRoundsByPeriod.get(period);
      if (sbRound && Array.isArray(sbRound.linescores) && sbRound.linescores.length > 0) {
        changed = true;
        return {
          ...ls,
          linescores: sbRound.linescores,
        };
      }
      return ls;
    });

    return changed ? { ...comp, linescores: mergedLinescores } : comp;
  });
}

export interface WinnerStatusInfo {
  isWinner: boolean;
  isPlayoff: boolean;
  badgeLabel: string;
}

/**
 * Returns true if the event status indicates the tournament is final/completed.
 */
export function isEventFinal(eventStatus?: ESPNEventStatus | null): boolean {
  return Boolean(
    eventStatus?.type?.state === 'post' ||
      eventStatus?.type?.completed === true ||
      eventStatus?.type?.detail?.toLowerCase().includes('final')
  );
}

function hasPlayableRawScore(score: ESPNCompetitorScore): boolean {
  if (score === undefined || score === null || score === '' || score === '-') return false;
  if (typeof score === 'object') {
    const dv = score.displayValue !== undefined && score.displayValue !== null ? String(score.displayValue).trim() : '';
    const hasDv = dv !== '' && dv !== '-';
    const hasNum = score.value !== undefined && score.value !== null && !Number.isNaN(Number(score.value));
    return hasDv || hasNum;
  }
  return true;
}

/**
 * Compares two competitors' normalized score values rather than raw object references.
 */
export function areCompetitorScoresEqual(
  compA?: ESPNCompetitor | null,
  compB?: ESPNCompetitor | null,
  eventStatus?: ESPNEventStatus | null
): boolean {
  if (!compA || !compB) return false;
  if (!hasPlayableRawScore(compA.score) || !hasPlayableRawScore(compB.score)) {
    return false;
  }
  const fmtA = formatScoreDisplay(compA.score, eventStatus);
  const fmtB = formatScoreDisplay(compB.score, eventStatus);
  if (!fmtA || !fmtB || fmtA === '-' || fmtB === '-' || fmtA === 'CUT' || fmtA === 'WD' || fmtA === 'DQ') {
    return false;
  }
  return fmtA === fmtB;
}

/**
 * Determines whether a completed tournament was decided by a playoff.
 * Strictly gated on final/completed status so Round 1-3 ties are never marked as playoffs.
 */
export function isTournamentPlayoff(
  eventStatus?: ESPNEventStatus | null,
  allCompetitors: ESPNCompetitor[] = []
): boolean {
  if (!isEventFinal(eventStatus)) return false;

  const detailText = (eventStatus?.type?.detail || eventStatus?.type?.description || '').toLowerCase();
  const hasPlayoffText = detailText.includes('playoff') || detailText.includes('extra');
  const runnerUpPos = allCompetitors[1]?.status?.position?.displayName || '';
  const runnerUpHasSameScore =
    allCompetitors.length >= 2 &&
    areCompetitorScoresEqual(allCompetitors[0], allCompetitors[1], eventStatus) &&
    (runnerUpPos.includes('P') || runnerUpPos.includes('T'));

  return hasPlayoffText || runnerUpHasSameScore;
}

export function getWinnerStatus(
  comp: ESPNCompetitor,
  eventStatus?: ESPNEventStatus | null,
  allCompetitors: ESPNCompetitor[] = []
): WinnerStatusInfo {
  if (!isEventFinal(eventStatus)) {
    return { isWinner: false, isPlayoff: false, badgeLabel: '' };
  }

  const positionStr = comp.status?.position?.displayName || `${comp.order || ''}`;
  const isPlayoff = isTournamentPlayoff(eventStatus, allCompetitors);

  const isFirst = comp.order === 1 || positionStr === '1';
  const isSecond = comp.order === 2 || positionStr === 'P2' || positionStr === '2';

  if (isFirst) {
    return {
      isWinner: true,
      isPlayoff,
      badgeLabel: isPlayoff ? '🏆 Champion (Playoff)' : '🏆 Champion',
    };
  }

  if (isSecond && isPlayoff) {
    return {
      isWinner: false,
      isPlayoff: true,
      badgeLabel: '2nd (Playoff)',
    };
  }

  return { isWinner: false, isPlayoff: false, badgeLabel: '' };
}

export interface PlayerStatusInfo {
  isCut: boolean;
  isWD: boolean;
  isDQ: boolean;
  isMDF: boolean;
  isInactive: boolean;
  badgeLabel: string;
}

/**
 * Evaluates a competitor's tournament status (CUT, WD, DQ, MDF) using explicit
 * ESPN status fields and context-aware 36-hole cut inference.
 */
export function getPlayerStatusInfo(
  comp: ESPNCompetitor,
  eventStatus?: ESPNEventStatus | null,
  hasCut: boolean = true
): PlayerStatusInfo {
  if (!comp) {
    return { isCut: false, isWD: false, isDQ: false, isMDF: false, isInactive: false, badgeLabel: '' };
  }

  // String-based status checks (only meaningful when ESPN does populate status fields)
  const pos = (comp.status?.position?.displayName || '').toUpperCase();
  const displayVal = (comp.status?.displayValue || '').toUpperCase();
  const typeName = (comp.status?.type?.name || '').toUpperCase();
  const typeState = (comp.status?.type?.state || '').toLowerCase();
  const shortDetail = (comp.status?.type?.shortDetail || '').toUpperCase();
  const detail = (comp.status?.type?.detail || '').toUpperCase();
  const description = (comp.status?.type?.description || '').toUpperCase();

  const isWD =
    pos === 'WD' ||
    displayVal === 'WD' ||
    typeName === 'STATUS_WITHDRAWN' ||
    shortDetail.includes('WD') ||
    detail.includes('WITHDRAWN') ||
    detail.includes('WD') ||
    description.includes('WITHDRAWN');

  const isDQ =
    pos === 'DQ' ||
    displayVal === 'DQ' ||
    typeName === 'STATUS_DISQUALIFIED' ||
    typeName === 'STATUS_DQ' ||
    shortDetail === 'DQ' ||
    /\bDQ\b/.test(detail) ||
    detail.includes('DISQUALIFIED') ||
    description.includes('DISQUALIFIED');

  const isMDF = pos === 'MDF' || displayVal === 'MDF' || detail.includes('MDF');

  const isCutByString =
    pos === 'CUT' ||
    pos === 'MC' ||
    displayVal === 'CUT' ||
    displayVal === 'MC' ||
    typeName === 'STATUS_CUT' ||
    typeName === 'STATUS_MISSED_CUT' ||
    shortDetail.includes('CUT') ||
    shortDetail.includes('MC') ||
    detail.includes('CUT') ||
    detail.includes('MISSED CUT') ||
    description.includes('CUT');

  // NOTE: ESPN sends a null/empty status object for players who missed the 36-hole cut,
  // while unstarted Saturday-morning Round 3 leaders also still have 2 linescores.
  const compThru = Number(comp.status?.thru);
  const isScheduledOrInProgress =
    typeName === 'STATUS_SCHEDULED' ||
    typeName === 'STATUS_IN_PROGRESS' ||
    typeState === 'pre' ||
    typeState === 'in' ||
    (!Number.isNaN(compThru) && compThru > 0);

  const hasEmptyStatusForR3 =
    !comp.status ||
    (!comp.status.position?.displayName && !isScheduledOrInProgress);

  const eventPeriod = eventStatus?.period ?? 0;
  const isFinalOrLateRound =
    eventStatus?.type?.state === 'post' ||
    eventStatus?.type?.completed === true ||
    eventPeriod >= 4 ||
    (eventPeriod === 3 && hasEmptyStatusForR3);

  // Cut detection via round count: only infer CUT when event has a cut, player is not WD/DQ,
  // competitor is not scheduled/in-progress, and event is post/completed, R4+, or R3 with empty status.
  const missedCutByRounds =
    hasCut !== false &&
    !isWD &&
    !isDQ &&
    !isScheduledOrInProgress &&
    isFinalOrLateRound &&
    Array.isArray(comp.linescores) &&
    comp.linescores.length === 2;

  // Combine: a player is CUT if ESPN says so via strings, OR they only have 2 rounds post-cut
  // (and they're not WD/DQ, which have their own distinct treatment)
  const finalIsCut = !isWD && !isDQ && (isCutByString || missedCutByRounds);
  const isInactive = finalIsCut || isWD || isDQ || isMDF;

  let badgeLabel = '';
  if (finalIsCut) badgeLabel = 'CUT';
  else if (isWD) badgeLabel = 'WD';
  else if (isDQ) badgeLabel = 'DQ';
  else if (isMDF) badgeLabel = 'MDF';

  return { isCut: finalIsCut, isWD, isDQ, isMDF, isInactive, badgeLabel };
}


export interface GolferRoundScoreResult {
  roundStrokes: number | null;
  scoreToPar: number | null;
  formattedScore: string;
  isUnderPar: boolean;
  isOverPar: boolean;
  isEven: boolean;
  isInactive: boolean;
  statusDetail: string;
}

function isCourseParResolutionOptions(
  val: ESPNEventStatus | CourseParResolutionOptions | null | undefined
): val is CourseParResolutionOptions {
  return Boolean(
    val &&
      typeof val === 'object' &&
      ('eventCourses' in val || 'eventCourseHoles' in val || 'eventStatus' in val || 'hasCut' in val)
  );
}

/**
 * Single deep module function at the @/lib/espn seam to evaluate a competitor's round score,
 * score-to-par, formatting, and WD/DQ/CUT status.
 */
export function evaluateGolferRoundScore(
  comp: ESPNCompetitor,
  round: number,
  coursePar?: number | null,
  eventCourseHoles?: number[],
  eventStatusOrOptions?: ESPNEventStatus | CourseParResolutionOptions | null,
  hasCut: boolean = true
): GolferRoundScoreResult {
  if (!comp) {
    return {
      roundStrokes: null,
      scoreToPar: null,
      formattedScore: '-',
      isUnderPar: false,
      isOverPar: false,
      isEven: false,
      isInactive: false,
      statusDetail: '',
    };
  }

  const options = isCourseParResolutionOptions(eventStatusOrOptions)
    ? eventStatusOrOptions
    : undefined;
  const resolvedEventStatus = options
    ? options.eventStatus
    : (eventStatusOrOptions as ESPNEventStatus | null | undefined);
  const resolvedHasCut = options?.hasCut ?? hasCut;

  const statusInfo = getPlayerStatusInfo(comp, resolvedEventStatus, resolvedHasCut);
  const statusPos = (comp.status?.position?.displayName || '').toUpperCase();
  const statusType = (comp.status?.type?.name || '').toUpperCase();
  const isWD = statusPos === 'WD' || statusType === 'STATUS_WITHDRAWN' || statusInfo.isWD;
  const isDQ = statusPos === 'DQ' || statusType === 'STATUS_DISQUALIFIED' || statusType === 'STATUS_DQ' || statusInfo.isDQ;
  const isCut = statusPos === 'CUT' || statusPos === 'MC' || statusInfo.isCut;

  // Extract strokes for the requested round period
  const ls = comp.linescores?.find((l) => l.period === round);
  let strokes: number | null = null;
  if (ls && typeof ls.value === 'number' && ls.value > 0) {
    strokes = ls.value;
  }

  // Handle WD, DQ, or CUT players with no valid round strokes
  const inactiveResult = (formattedScore: string, statusDetail: string): GolferRoundScoreResult => ({
    roundStrokes: null,
    scoreToPar: null,
    formattedScore,
    isUnderPar: false,
    isOverPar: false,
    isEven: false,
    isInactive: true,
    statusDetail,
  });

  if (strokes === null || strokes === 0) {
    if (isWD) return inactiveResult('WD', 'Withdrawn');
    if (isDQ) return inactiveResult('DQ', 'Disqualified');
    if (isCut) return inactiveResult('CUT', 'Missed Cut');
  }

  if (strokes === null || strokes === 0) {
    return {
      roundStrokes: null,
      scoreToPar: null,
      formattedScore: '-',
      isUnderPar: false,
      isOverPar: false,
      isEven: false,
      isInactive: statusInfo.isInactive,
      statusDetail: statusInfo.badgeLabel || '',
    };
  }

  const directDisplayValue = parseRelativeScoreString(ls?.displayValue);

  // Detect partial/in-progress rounds so we never subtract an 18-hole par from partial hole strokes (e.g. 54 thru 14)
  const thruRaw = comp.status?.thru;
  const thruNum =
    typeof thruRaw === 'number'
      ? thruRaw
      : typeof thruRaw === 'string' && /^\d+$/.test(thruRaw.trim())
        ? Number(thruRaw.trim())
        : undefined;
  const compPeriod = comp.status?.period;
  const compState = comp.status?.type?.state;
  const compCompleted = comp.status?.type?.completed;
  const isCurrentCompRound = compPeriod === undefined || compPeriod === round;
  const hasPartialHoleLinescores =
    Array.isArray(ls?.linescores) && ls.linescores.length > 0 && ls.linescores.length < 18;
  const isPartialStatus =
    isCurrentCompRound &&
    compCompleted !== true &&
    compState !== 'post' &&
    ((typeof thruNum === 'number' && thruNum > 0 && thruNum < 18) ||
      (compState === 'in' && thruNum !== 18));
  const isPartialRound = strokes < 50 || hasPartialHoleLinescores || isPartialStatus;

  let derivedScoreToPar: number | null = null;

  if (isPartialRound && directDisplayValue !== null) {
    derivedScoreToPar = directDisplayValue;
  } else if (Math.abs(strokes) <= 25) {
    derivedScoreToPar = strokes;
  } else if (strokes >= 50) {
    // Strict par precedence for stroke totals:
    // 1. Admin ContestConfig.coursePar override (valid > 50)
    if (typeof coursePar === 'number' && coursePar > 50) {
      derivedScoreToPar = strokes - coursePar;
    }

    // 2. ESPN event.courses shotsToPar (or matched courseId / holes sum / eventCourseHoles sum)
    if (derivedScoreToPar === null) {
      const roundCourseId = ls?.courseId ?? ls?.course?.id ?? comp.courseId ?? comp.course?.id;
      const espnPar = resolveEspnCoursePar(
        options?.eventCourses,
        eventCourseHoles ?? options?.eventCourseHoles,
        roundCourseId
      );
      if (espnPar !== null) {
        derivedScoreToPar = strokes - espnPar;
      }
    }

    // 3. Direct ESPN displayValue / scoreToPar (including cumulative comp.score inference)
    if (derivedScoreToPar === null && directDisplayValue !== null) {
      derivedScoreToPar = directDisplayValue;
    }

    if (derivedScoreToPar === null && comp.score && comp.linescores && comp.linescores.length > 0) {
      const scoreMeta = getScoreMeta(comp.score);
      const toPar =
        scoreMeta.formattedScore === 'E'
          ? 0
          : parseInt(scoreMeta.formattedScore.replace('+', ''), 10);
      if (!isNaN(toPar)) {
        const completed = comp.linescores.filter((l) => typeof l.value === 'number' && l.value > 40);
        if (completed.length > 0) {
          const totalStrokes = completed.reduce((sum, l) => sum + (l.value || 0), 0);
          const inferredPar = Math.round((totalStrokes - toPar) / completed.length);
          if (inferredPar > 50) {
            derivedScoreToPar = strokes - inferredPar;
          }
        }
      }
    }

    // 4. 72 fallback only as last resort
    if (derivedScoreToPar === null) {
      derivedScoreToPar = strokes - 72;
    }
  } else if (directDisplayValue !== null) {
    derivedScoreToPar = directDisplayValue;
  }

  if (derivedScoreToPar === null) {
    return {
      roundStrokes: strokes,
      scoreToPar: null,
      formattedScore: '-',
      isUnderPar: false,
      isOverPar: false,
      isEven: false,
      isInactive: statusInfo.isInactive,
      statusDetail: statusInfo.badgeLabel || '',
    };
  }

  const formattedScore = formatScoreDisplay(derivedScoreToPar);
  const isUnderPar = derivedScoreToPar < 0;
  const isOverPar = derivedScoreToPar > 0;
  const isEven = derivedScoreToPar === 0;

  return {
    roundStrokes: strokes,
    scoreToPar: derivedScoreToPar,
    formattedScore,
    isUnderPar,
    isOverPar,
    isEven,
    isInactive: statusInfo.isInactive,
    statusDetail: statusInfo.badgeLabel || '',
  };
}

import espnCatalogData from './espnPlayerDirectory.json';

export const AUTHENTIC_ESPN_PGA_CATALOG: Array<{
  id: string;
  name: string;
  headshotUrl: string;
  country?: string;
  flag?: string;
}> = espnCatalogData;

export const SYNTHETIC_PGA_FIELD: ESPNCompetitor[] = AUTHENTIC_ESPN_PGA_CATALOG.map((item) => ({
  id: item.id,
  athlete: {
    id: item.id,
    displayName: item.name,
    isSynthetic: true,
    headshot: { href: item.headshotUrl },
    country: item.country ? { abbreviation: item.country } : undefined,
    flag: item.flag ? { href: item.flag } : undefined,
  },
}));

export function resolveEventCompetitorsWithFallback(
  eventComps?: ESPNCompetitor[] | null,
  fallbackComps?: ESPNCompetitor[] | null
): ESPNCompetitor[] {
  if (eventComps && eventComps.length > 0) {
    return eventComps;
  }
  if (fallbackComps && fallbackComps.length > 0) {
    return fallbackComps;
  }
  return SYNTHETIC_PGA_FIELD;
}

export const DEFAULT_PLAYER_DIRECTORY_MAP: Record<
  string,
  { id: string; name: string; headshotUrl?: string; countryFlagUrl?: string }
> = Object.fromEntries(
  AUTHENTIC_ESPN_PGA_CATALOG.map((c) => [
    c.id,
    {
      id: c.id,
      name: c.name,
      headshotUrl: c.headshotUrl,
    },
  ])
);

/**
 * Seam function to determine whether a competitor has fully completed a specified round.
 */
export function isRoundCompleted(
  comp: ESPNCompetitor,
  round: number,
  eventStatus?: ESPNEventStatus | null,
  hasCut: boolean = true
): boolean {
  if (!comp || !comp.linescores) return false;
  const ls = comp.linescores.find((l) => l.period === round);
  if (!ls || typeof ls.value !== 'number' || ls.value <= 0) return false;

  const statusInfo = getPlayerStatusInfo(comp, eventStatus, hasCut);
  if (statusInfo.isCut || statusInfo.isWD || statusInfo.isDQ) {
    if (round > 2 && statusInfo.isCut) return false;
  }

  // 1. If the player or tournament has already advanced past this round (or competition roundStatus marks it complete) with full strokes (>= 40), it is completed.
  const playerPeriod = comp.status?.period;
  const eventPeriod = eventStatus?.period;
  if (
    ((typeof playerPeriod === 'number' && playerPeriod > round) ||
      (typeof eventPeriod === 'number' && eventPeriod > round) ||
      isRoundPlayComplete(eventStatus, round)) &&
    ls.value >= 40
  ) {
    return true;
  }

  const isCurrentRound = !playerPeriod || playerPeriod === round;
  const thru = comp.status?.thru;
  const state = comp.status?.type?.state || eventStatus?.type?.state;
  const completed = comp.status?.type?.completed || eventStatus?.type?.completed;

  // 2. Explicit in-progress check for the active round: if status.thru is explicitly less than 18, it's not completed.
  if (isCurrentRound && typeof thru === 'number' && thru >= 0 && thru < 18) {
    return false;
  }

  // 3. If status.type.completed is explicitly false or state is in/pre (and thru is not 18), it's not completed.
  if (isCurrentRound && (completed === false || state === 'in' || state === 'pre')) {
    if (thru !== 18) {
      return false;
    }
  }

  // 4. Check if explicit hole linescores exist and have fewer than 18 holes
  if (ls.linescores && Array.isArray(ls.linescores) && ls.linescores.length < 18) {
    return false;
  }

  // 5. A completed 18-hole round has full round strokes (>= 40)
  if (ls.value >= 40) {
    return true;
  }

  return false;
}




