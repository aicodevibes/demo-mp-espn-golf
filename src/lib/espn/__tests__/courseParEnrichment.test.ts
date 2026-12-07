import { describe, it, expect } from 'vitest';
import {
  enrichPlayerSummaryWithCourseMetadata,
  determinePlayerSummaryLiveState,
  CoreEventPayload,
  PlayerSummaryPayload,
} from '../courseParEnrichment';

describe('courseParEnrichment', () => {
  it('attaches matched multi-course metadata per round and top-level without mutating inputs', () => {
    const coreEvent: CoreEventPayload = {
      status: { type: { state: 'in', name: 'STATUS_IN_PROGRESS' } },
      courses: [
        {
          id: '101',
          name: 'Torrey Pines (North Course)',
          shotsToPar: 72,
          holes: Array.from({ length: 18 }, () => ({ shotsToPar: 4 })),
        },
        {
          id: '102',
          name: 'Torrey Pines (South Course)',
          shotsToPar: 71,
          holes: Array.from({ length: 18 }, (_, idx) => ({ shotsToPar: idx === 0 ? 5 : 4 })),
        },
      ],
    };

    const rawSummary: PlayerSummaryPayload = {
      profile: { id: '9478', displayName: 'Scottie Scheffler' },
      rounds: [
        { period: 1, courseId: '101', value: 68 },
        { period: 2, courseId: '102', value: 70 },
      ],
    };

    const enriched = enrichPlayerSummaryWithCourseMetadata(rawSummary, coreEvent);

    // Input remains unmutated
    expect(rawSummary.courseName).toBeUndefined();
    expect(rawSummary.rounds?.[0]?.courseName).toBeUndefined();

    // Top-level resolves from latest round courseId ('102')
    expect(enriched.courseName).toBe('Torrey Pines (South Course)');
    expect(enriched.shotsToPar).toBe(71);
    expect(enriched.courseHoles?.[0]).toBe(5);

    // Per-round matches individual courseIds
    expect(enriched.rounds?.[0]?.courseName).toBe('Torrey Pines (North Course)');
    expect(enriched.rounds?.[0]?.shotsToPar).toBe(72);
    expect(enriched.rounds?.[1]?.courseName).toBe('Torrey Pines (South Course)');
    expect(enriched.rounds?.[1]?.shotsToPar).toBe(71);
  });

  it('falls back to courses[0] when courseId is missing or unmatched', () => {
    const coreEvent: CoreEventPayload = {
      courses: [
        {
          id: '101',
          name: 'Augusta National',
          shotsToPar: 72,
          holes: [{ shotsToPar: 4 }, { shotsToPar: 5 }],
        },
      ],
    };

    const enriched = enrichPlayerSummaryWithCourseMetadata(
      { courseId: '999', rounds: [{ period: 1, value: 69 }] },
      coreEvent
    );

    expect(enriched.courseName).toBe('Augusta National');
    expect(enriched.shotsToPar).toBe(72);
    expect(enriched.courseHoles).toEqual([4, 5]);
  });

  it('infers live state from coreEvent status, summary status, or rounds completion', () => {
    expect(
      determinePlayerSummaryLiveState(
        { rounds: [] },
        { status: { type: { state: 'in', name: 'STATUS_IN_PROGRESS' } } }
      )
    ).toBe(true);

    expect(
      determinePlayerSummaryLiveState({
        rounds: [
          { period: 1, status: { type: { state: 'post', completed: true } } },
          { period: 2, status: { type: { state: 'post', completed: true } } },
          { period: 3, status: { type: { state: 'post', completed: true } } },
          { period: 4, status: { type: { state: 'post', completed: true } } },
        ],
      })
    ).toBe(false);

    expect(determinePlayerSummaryLiveState({ rounds: [] })).toBeUndefined();
  });
});
