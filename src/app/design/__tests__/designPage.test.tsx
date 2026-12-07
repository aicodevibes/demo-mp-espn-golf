// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DesignPage, { metadata } from '../page';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    isAdmin: false,
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
  }),
}));

describe('/design page', () => {
  it('exports noindex metadata so search engines ignore the showcase route', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
    });
  });

  it('renders semantic landmarks, main heading, and all design system sections', () => {
    render(<DesignPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: /Design System & Component Showcase/i })
    ).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: 'Design system sections' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /Color Tokens/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Typography Scale/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Spacing, Radii & Elevation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Badges, Chips & GolferHeadshot/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Public Dashboard Components/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Secondary & Admin UI Patterns/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Design Audit Notes & Meeting Agenda/i })).toBeInTheDocument();

    // Spot check token table, primitives, audit resolution & admin inventory table entries
    expect(screen.getAllByText(/--color-tertiary/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('heading', { name: /Badge & ModalShell/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Projected Cut Line/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/^Project Cut Line$/i)).not.toBeInTheDocument();
    expect(screen.getByText('5 Audit Items Resolved')).toBeInTheDocument();
    expect(screen.getAllByText('Resolved')).toHaveLength(5);
    expect(screen.getByRole('cell', { name: 'AdminCalendarSidebar' })).toBeInTheDocument();
  });

  it('supports interactive state toggles across showcased components', () => {
    render(<DesignPage />);

    // 1. WagerSettlementLedger toggle: Finalized -> Suppressed
    const ledgerGroup = screen.getByRole('group', { name: 'WagerSettlementLedger state' });
    const suppressedBtn = within(ledgerGroup).getByRole('button', { name: 'Suppressed' });
    expect(screen.getByText('Official Final Settlement')).toBeInTheDocument();

    fireEvent.click(suppressedBtn);
    expect(suppressedBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText('Suppressed Until Finalization').length).toBeGreaterThanOrEqual(1);

    // 2. DayMoneyWinners toggle: 4-Round States -> Empty Roster -> Skeleton
    const dayMoneyGroup = screen.getByRole('group', { name: 'DayMoneyWinners state' });
    const emptyRosterBtn = within(dayMoneyGroup).getByRole('button', { name: 'Empty Roster' });
    const skeletonBtn = within(dayMoneyGroup).getByRole('button', { name: 'Skeleton' });
    expect(screen.getByText(/Day 1 Money/i)).toBeInTheDocument();

    fireEvent.click(emptyRosterBtn);
    expect(emptyRosterBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('No Participants Configured')).toBeInTheDocument();

    fireEvent.click(skeletonBtn);
    expect(skeletonBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/Day 1 Money/i)).not.toBeInTheDocument();

    // 3. AdminBatchRosterModal open and close
    fireEvent.click(screen.getByRole('button', { name: 'Open Batch Roster Modal' }));
    expect(screen.getByText(/Batch Paste Participant Rosters/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/Batch Paste Participant Rosters/i)).not.toBeInTheDocument();
  });
});
