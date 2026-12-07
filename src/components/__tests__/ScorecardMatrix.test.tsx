// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ScorecardMatrix } from '../ScorecardMatrix';
import { NormalizedPlayerSummary, NormalizedCompetitor } from '@/lib/espn';

describe('ScorecardMatrix Component', () => {
  const mockNormalizedSummary: NormalizedPlayerSummary = {
    player: {
      id: '4604625',
      displayName: 'Scottie Scheffler',
      shortName: 'S. Scheffler',
      initials: 'SS',
      headshotUrls: ['https://a.espncdn.com/i/headshots/golf/players/full/4604625.png'],
    },
    rounds: [
      {
        period: 1,
        displayValue: '67',
        scoreToPar: -5,
        formattedScore: '-5',
        frontPar: 36,
        frontStrokes: 33,
        backPar: 36,
        backStrokes: 34,
        totalPar: 72,
        totalStrokes: 67,
        holes: [
          { hole: 1, par: 4, strokes: 3, diff: -1, scoreType: 'birdie', badgeClass: 'bg-tertiary/15 text-tertiary border border-tertiary font-bold', isPlayed: true },
          { hole: 2, par: 5, strokes: 3, diff: -2, scoreType: 'eagle', badgeClass: 'bg-amber-500 text-amber-950 border border-amber-400 font-black', isPlayed: true },
          { hole: 3, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 4, par: 3, strokes: 4, diff: 1, scoreType: 'bogey', badgeClass: 'bg-error/10 text-error border border-error/30 font-semibold', isPlayed: true },
          { hole: 5, par: 4, strokes: 6, diff: 2, scoreType: 'double', badgeClass: 'bg-error text-on-error border border-error font-bold', isPlayed: true },
          { hole: 6, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 7, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 8, par: 3, strokes: 3, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 9, par: 5, strokes: 5, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 10, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 11, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 12, par: 3, strokes: 3, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 13, par: 5, strokes: 4, diff: -1, scoreType: 'birdie', badgeClass: 'bg-tertiary/15 text-tertiary border border-tertiary font-bold', isPlayed: true },
          { hole: 14, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 15, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 16, par: 3, strokes: 3, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 17, par: 4, strokes: 4, diff: 0, scoreType: 'par', badgeClass: 'text-on-surface font-semibold', isPlayed: true },
          { hole: 18, par: 5, strokes: 4, diff: -1, scoreType: 'birdie', badgeClass: 'bg-tertiary/15 text-tertiary border border-tertiary font-bold', isPlayed: true },
        ],
      },
      {
        period: 2,
        displayValue: '70',
        scoreToPar: -2,
        formattedScore: '-2',
        frontPar: 36,
        frontStrokes: 35,
        backPar: 36,
        backStrokes: 35,
        totalPar: 72,
        totalStrokes: 70,
        holes: Array.from({ length: 18 }, (_, i) => ({
          hole: i + 1,
          par: 4,
          strokes: 4,
          diff: 0,
          scoreType: 'par',
          badgeClass: 'text-on-surface font-semibold',
          isPlayed: true,
        })),
      },
    ],
  };

  const mockCompetitor: NormalizedCompetitor = {
    id: '4604625',
    order: 1,
    score: '-7',
    scoreDisplay: '-7',
    scoreToPar: -7,
    scoreMeta: { formattedScore: '-7', isUnderPar: true, isOverPar: false },
    thruDisplay: 'F',
    initials: 'SS',
    headshotUrls: ['https://a.espncdn.com/i/headshots/golf/players/full/4604625.png'],
    statusInfo: {
      isCut: false,
      isWD: false,
      isDQ: false,
      isMDF: false,
      isInactive: false,
      isWinner: false,
      isPlayoff: false,
      badgeLabel: '',
      statusBadge: '',
    },
    athlete: {
      id: '4604625',
      displayName: 'Scottie Scheffler',
    },
  };

  it('renders 18-hole matrix, OUT/IN/TOT par, strokes, and round tabs', () => {
    render(
      <ScorecardMatrix
        playerSummary={mockNormalizedSummary}
        competitor={mockCompetitor}
        playerName="Scottie Scheffler"
      />
    );

    expect(screen.getByText("Scottie Scheffler's Scorecard")).toBeInTheDocument();
    expect(screen.getByText('R1 (-5)')).toBeInTheDocument();
    expect(screen.getByText('R2 (-2)')).toBeInTheDocument();

    // OUT and IN headers
    expect(screen.getByText('OUT')).toBeInTheDocument();
    expect(screen.getByText('IN')).toBeInTheDocument();
    expect(screen.getByText('TOT')).toBeInTheDocument();

    // Latest round (R2) is auto-focused
    expect(screen.getByText('70')).toBeInTheDocument();

    // Switch to R1 to verify R1 strokes
    fireEvent.click(screen.getByText('R1 (-5)'));
    expect(screen.getByText('33')).toBeInTheDocument();
    expect(screen.getByText('34')).toBeInTheDocument();
    expect(screen.getByText('67')).toBeInTheDocument();
  });

  it('switches active round when clicking round tab', () => {
    render(
      <ScorecardMatrix
        playerSummary={mockNormalizedSummary}
        competitor={mockCompetitor}
        playerName="Scottie Scheffler"
      />
    );

    fireEvent.click(screen.getByText('R2 (-2)'));
    expect(screen.getByText('70')).toBeInTheDocument();
  });

  it('renders missed cut banner when competitor is cut', () => {
    const cutComp: NormalizedCompetitor = {
      ...mockCompetitor,
      statusInfo: {
        ...mockCompetitor.statusInfo,
        isCut: true,
        badgeLabel: 'CUT',
      },
    };

    render(
      <ScorecardMatrix
        playerSummary={mockNormalizedSummary}
        competitor={cutComp}
        playerName="Scottie Scheffler"
      />
    );

    expect(screen.getByText('Missed 36-Hole Cut')).toBeInTheDocument();
  });

  it('renders in-progress round with relative score in round tab', () => {
    const inProgressSummary: NormalizedPlayerSummary = {
      player: {
        id: '8906',
        displayName: 'Keith Mitchell',
        shortName: 'K. Mitchell',
        initials: 'KM',
        headshotUrls: [],
      },
      rounds: [
        {
          period: 1,
          displayValue: '69',
          scoreToPar: -1,
          formattedScore: '-1',
          frontPar: 35,
          frontStrokes: 34,
          backPar: 35,
          backStrokes: 35,
          totalPar: 70,
          totalStrokes: 69,
          holes: [],
        },
        {
          period: 2,
          displayValue: '-3',
          scoreToPar: -3,
          formattedScore: '-3',
          frontPar: 35,
          frontStrokes: 10,
          backPar: 35,
          backStrokes: 0,
          totalPar: 70,
          totalStrokes: 10,
          holes: [
            { hole: 1, par: 4, strokes: 3, diff: -1, scoreType: 'birdie', badgeClass: 'bg-tertiary/15 text-tertiary', isPlayed: true },
            { hole: 2, par: 4, strokes: 3, diff: -1, scoreType: 'birdie', badgeClass: 'bg-tertiary/15 text-tertiary', isPlayed: true },
            { hole: 3, par: 5, strokes: 4, diff: -1, scoreType: 'birdie', badgeClass: 'bg-tertiary/15 text-tertiary', isPlayed: true },
          ],
        },
      ],
    };

    render(
      <ScorecardMatrix
        playerSummary={inProgressSummary}
        competitor={{
          id: '8906',
          statusInfo: { isCut: false, isWD: false, isWinner: false, isPlayoff: false, badgeLabel: '', statusBadge: '' },
          athlete: { id: '8906', displayName: 'Keith Mitchell' },
        } as any}
        playerName="Keith Mitchell"
      />
    );

    expect(screen.getByText('R2 (-3)')).toBeInTheDocument();
  });

  it('renders upcoming scheduled Round 2 tee-time pill without rendering an empty R2 tab', () => {
    const r1OnlySummary: NormalizedPlayerSummary = {
      ...mockNormalizedSummary,
      rounds: [mockNormalizedSummary.rounds[0]],
    };

    const preR2Comp: NormalizedCompetitor = {
      ...mockCompetitor,
      status: {
        period: 2,
        thru: 0,
        detail: '12:25 PM ET',
        type: { state: 'pre', completed: false, description: 'Scheduled' },
      },
    };

    render(
      <ScorecardMatrix
        playerSummary={r1OnlySummary}
        competitor={preR2Comp}
        playerName="Matt Fitzpatrick"
      />
    );

    expect(screen.getByRole('button', { name: 'R1 (-5)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^R2/ })).toBeNull();
    const teePill = screen.getByTestId('upcoming-round-tee-time');
    expect(teePill).toHaveTextContent('R2 · 12:25 PM ET');
  });

  it('renders fallback score badges matching legend colors when badgeClass is omitted', () => {
    const fallbackBadgeSummary: NormalizedPlayerSummary = {
      ...mockNormalizedSummary,
      rounds: [
        {
          period: 1,
          displayValue: '72',
          scoreToPar: 0,
          formattedScore: 'E',
          frontPar: 36,
          frontStrokes: 8,
          backPar: 36,
          backStrokes: 0,
          totalPar: 72,
          totalStrokes: 8,
          holes: [
            { hole: 1, par: 4, strokes: 3, diff: -1, scoreType: 'birdie', badgeClass: '', isPlayed: true },
            { hole: 2, par: 4, strokes: 5, diff: 1, scoreType: 'bogey', badgeClass: '', isPlayed: true },
          ],
        },
      ],
    };

    render(
      <ScorecardMatrix
        playerSummary={fallbackBadgeSummary}
        competitor={mockCompetitor}
        playerName="Scottie Scheffler"
      />
    );

    const scoreRow = screen.getByText('SCORE').closest('tr');
    expect(scoreRow).not.toBeNull();
    const birdieBadge = within(scoreRow!).getByText('3');
    expect(birdieBadge.className).toContain('text-tertiary');
    expect(birdieBadge.className).not.toContain('text-error');

    const bogeyBadge = within(scoreRow!).getByText('5');
    expect(bogeyBadge.className).toContain('text-error');
    expect(bogeyBadge.className).not.toContain('bg-primary-container');
  });
});
