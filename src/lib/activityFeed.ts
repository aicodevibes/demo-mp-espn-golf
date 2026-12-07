import { Participant, ContestConfig, DayMoneyRoundResult } from '@/types/contest';
import { ESPNCompetitor, ESPNCourse, ESPNEventStatus } from '@/types/espn';
import {
  calculateDayMoneyWinners,
  createPlayerDraftedByMap,
} from '@/lib/scoring';
import { parsePositionNumber } from '@/lib/domain';
import { normalizeCompetitor, NormalizedCompetitor, NormalizedPlayerSummary } from '@/lib/espn';

export type ActivityEventType = 'day_money' | 'drafted_leader' | 'eagle';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  icon: string;
  title: string;
  subtitle: string;
  timestamp: string;
}

export interface ActivityFeedOptions {
  eventCourses?: ESPNCourse[] | null;
  dayMoneyResults?: DayMoneyRoundResult[];
}

export interface ActivityHoleEntry {
  period?: number;
  hole?: number;
  value?: number;
  strokes?: number;
  par?: number;
  diff?: number | null;
  isPlayed?: boolean;
  displayValue?: string | number;
  relativeScore?: string | number;
  scoreType?:
    | string
    | {
        id?: string | number;
        name?: string;
        displayName?: string;
        displayValue?: string | number;
      };
}

export interface ActivityRoundEntry {
  period?: number;
  value?: number;
  linescores?: ActivityHoleEntry[];
  holes?: ActivityHoleEntry[];
  scorecard?: ActivityHoleEntry[];
  lineScores?: ActivityHoleEntry[];
}

export interface ActivitySummaryLike {
  id?: string;
  player?: { id?: string };
  profile?: { id?: string };
  athlete?: { id?: string };
  rounds?: ActivityRoundEntry[];
}

export type PlayerSummaryInput =
  | Map<string, NormalizedPlayerSummary | ActivitySummaryLike>
  | NormalizedPlayerSummary
  | ActivitySummaryLike
  | null;

function getRoundHoles(roundObj: ActivityRoundEntry | undefined): ActivityHoleEntry[] {
  const holes = roundObj?.linescores || roundObj?.holes || roundObj?.scorecard || roundObj?.lineScores;
  return Array.isArray(holes) ? holes : [];
}

function hasPlayedHoleEntries(holes: ActivityHoleEntry[]): boolean {
  return holes.some(
    (h) =>
      h &&
      h.isPlayed !== false &&
      ((typeof h.value === 'number' && h.value > 0) ||
        (typeof h.strokes === 'number' && h.strokes > 0) ||
        (typeof h.diff === 'number'))
  );
}

function isHoleEagleOrBetter(holeLs: ActivityHoleEntry | undefined): boolean {
  if (!holeLs || holeLs.isPlayed === false) return false;

  // 1. Check string or object scoreType
  if (typeof holeLs.scoreType === 'string') {
    const st = holeLs.scoreType.trim().toLowerCase();
    if (st === 'eagle' || st.includes('eagle') || st.includes('albatross')) {
      return true;
    }
  } else if (holeLs.scoreType && typeof holeLs.scoreType === 'object') {
    const stName = String(holeLs.scoreType?.name || holeLs.scoreType?.displayName || '').toLowerCase();
    const stDisp = String(holeLs.scoreType?.displayValue || '').trim();
    const stId = String(holeLs.scoreType?.id || '');

    if (stName.includes('eagle') || stName.includes('albatross') || stName.includes('double eagle')) {
      return true;
    }
    if (stDisp.startsWith('-')) {
      const diff = parseInt(stDisp.replace('-', ''), 10);
      if (!isNaN(diff) && diff >= 2) {
        return true;
      }
    }
    if (stId === '3' || stId === '4') {
      return true;
    }
  }

  // 2. Check normalized diff (when hole is played)
  if (typeof holeLs.diff === 'number' && holeLs.diff <= -2) {
    return true;
  }

  // 3. Check strokes vs par (e.g. 3 on Par 5, 2 on Par 4)
  const strokes =
    typeof holeLs.value === 'number'
      ? holeLs.value
      : typeof holeLs.strokes === 'number'
      ? holeLs.strokes
      : null;
  const par = typeof holeLs.par === 'number' ? holeLs.par : null;
  if (strokes !== null && par !== null && par > 0 && strokes > 0 && strokes <= par - 2) {
    return true;
  }

  // 4. Check direct displayValue or relativeScore (e.g. "-2", "-3")
  const dv = String(holeLs.displayValue || holeLs.relativeScore || '').trim();
  return dv === '-2' || dv === '-3' || dv === '-4';
}

/**
 * Analyzes current tournament state and returns an array of activity items
 * representing key tournament highlights:
 * 1. Day Money Winners at round completion
 * 2. Drafted PGA Players leading the tournament after any round
 * 3. Eagles recorded by drafted PGA players
 */
export function generateTournamentActivityEvents(
  participants: Participant[] = [],
  competitors: ESPNCompetitor[] = [],
  contestConfig?: ContestConfig | null,
  eventStatus?: ESPNEventStatus | null,
  eventId?: string | null,
  playerSummaries?: PlayerSummaryInput,
  options?: ActivityFeedOptions
): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  const safeParticipants = Array.isArray(participants) ? participants : [];
  const safeCompetitors = Array.isArray(competitors) ? competitors : [];

  // Guard: if eventId is provided and contestConfig has an espnEventId that doesn't match, return empty events
  if (eventId && contestConfig?.espnEventId && contestConfig.espnEventId !== eventId) {
    return events;
  }

  if (safeParticipants.length === 0 && safeCompetitors.length === 0) {
    return events;
  }

  const draftedMap = createPlayerDraftedByMap(safeParticipants);

  // 1. Day Money Events (End of Round Winners)
  try {
    const dayMoneyResults =
      options?.dayMoneyResults ??
      calculateDayMoneyWinners(
        safeParticipants,
        safeCompetitors,
        contestConfig,
        eventStatus,
        { eventCourses: options?.eventCourses }
      );

    dayMoneyResults.forEach((result) => {
      if (result.winners && result.winners.length > 0 && result.lowScore !== null) {
        if (!eventStatus || result.isCompleted || result.winners.some((w) => w.isCompleted || w.payout > 0)) {
          result.winners.forEach((w) => {
            events.push({
              id: `day_money_r${result.round}_${w.participantId}_${w.golferId}`,
              type: 'day_money',
              icon: 'DollarSign',
              title: `Round ${result.round} Day Money Winner`,
              subtitle: `${w.participantName} (${w.golferName} shot ${w.dailyScore}) • $${(w.payout || (result.totalPool / result.winners.length)).toFixed(2)}`,
              timestamp: `Round ${result.round}`,
            });
          });
        }
      }
    });
  } catch (err) {
    console.error('Error generating day money activity events:', err);
  }

  // 2. Drafted PGA Players Leading the Tournament
  try {
    safeCompetitors.forEach((comp) => {
      const golferId = comp.athlete?.id || comp.id;
      const drafters = draftedMap.get(golferId) || [];
      if (drafters.length === 0) return;

      const pos = parsePositionNumber(comp);
      if (pos === 1) {
        const golferName = comp.athlete?.displayName || comp.athlete?.shortName || `Golfer (${golferId})`;
        const normComp = 'scoreDisplay' in comp ? (comp as NormalizedCompetitor) : normalizeCompetitor(comp, eventStatus ?? undefined);
        const scoreDisplay = normComp.scoreDisplay;
        const completedRounds = (comp.linescores || []).filter(
          (ls) => typeof ls.value === 'number' && ls.value > 0
        ).length;
        const isCurrentlyPlaying = comp.status?.type?.state === 'in';
        const activeRound = isCurrentlyPlaying
          ? comp.status?.period || completedRounds + 1
          : completedRounds > 0
          ? completedRounds
          : eventStatus?.period || comp.status?.period || 1;

        events.push({
          id: `drafted_leader_${golferId}`,
          type: 'drafted_leader',
          icon: 'Trophy',
          title: `Tournament Leader: ${golferName}`,
          subtitle: `Score: ${scoreDisplay} • Drafted by ${drafters.join(', ')}`,
          timestamp: `Round ${activeRound}`,
        });
      }
    });
  } catch (err) {
    console.error('Error generating drafted leader activity events:', err);
  }

  // 3. Drafted Player Eagle Events
  try {
    const seenEagleIds = new Set<string>();

    safeCompetitors.forEach((comp) => {
      const golferId = comp.athlete?.id || comp.id;
      const drafters = draftedMap.get(golferId) || [];
      if (drafters.length === 0) return;

      const golferName = comp.athlete?.displayName || comp.athlete?.shortName || `Golfer (${golferId})`;
      const drafterStr = ` • Drafted by ${drafters.join(', ')}`;

      let summary: NormalizedPlayerSummary | ActivitySummaryLike | null = null;
      if (playerSummaries instanceof Map) {
        summary = playerSummaries.get(golferId) ?? null;
      } else if (playerSummaries && typeof playerSummaries === 'object') {
        const sumObj = playerSummaries as ActivitySummaryLike;
        const sumId = sumObj.player?.id || sumObj.profile?.id || sumObj.id || sumObj.athlete?.id;
        if (sumId !== undefined && sumId !== null && String(sumId) === String(golferId)) {
          summary = playerSummaries;
        }
      }

      const compRounds = (comp.linescores || comp.rounds || []) as ActivityRoundEntry[];
      const summaryRounds = (
        summary && Array.isArray(summary.rounds) ? summary.rounds : []
      ) as ActivityRoundEntry[];

      const holesByRound = new Map<number, ActivityHoleEntry[]>();
      if (Array.isArray(compRounds)) {
        compRounds.forEach((ls, rdIdx) => {
          const round = ls.period || rdIdx + 1;
          const holes = getRoundHoles(ls);
          if (holes.length > 0) {
            holesByRound.set(round, holes);
          }
        });
      }
      if (Array.isArray(summaryRounds)) {
        summaryRounds.forEach((ls, rdIdx) => {
          const round = ls.period || rdIdx + 1;
          const holes = getRoundHoles(ls);
          if (hasPlayedHoleEntries(holes) || !holesByRound.has(round)) {
            holesByRound.set(round, holes);
          }
        });
      }

      holesByRound.forEach((holeList, round) => {
        holeList.forEach((holeLs, holeIdx) => {
          if (!isHoleEagleOrBetter(holeLs)) return;
          const holeNum = holeLs.period || holeLs.hole || holeIdx + 1;
          const eventKey = `eagle_${golferId}_r${round}_h${holeNum}`;
          if (seenEagleIds.has(eventKey)) return;
          seenEagleIds.add(eventKey);

          events.push({
            id: eventKey,
            type: 'eagle',
            icon: 'Flame',
            title: `Eagle Highlight: ${golferName}`,
            subtitle: `Round ${round}, Hole ${holeNum}${drafterStr}`,
            timestamp: `Round ${round}`,
          });
        });
      });
    });
  } catch (err) {
    console.error('Error generating eagle activity events:', err);
  }

  return events;
}
