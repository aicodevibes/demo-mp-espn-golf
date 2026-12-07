// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Header, formatRelativeTime, formatTimestamp, formatCacheAge } from '../Header';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    isAdmin: false,
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
  }),
}));

describe('formatRelativeTime helper', () => {
  it('formats relative times correctly', () => {
    const now = new Date('2026-08-17T12:00:00Z');
    expect(formatRelativeTime(null, now)).toBe('');
    expect(formatRelativeTime(new Date('2026-08-17T11:59:45Z'), now)).toBe('just now');
    expect(formatRelativeTime(new Date('2026-08-17T11:58:00Z'), now)).toBe('2m ago');
    expect(formatRelativeTime(new Date('2026-08-17T10:00:00Z'), now)).toBe('2h ago');
    expect(formatRelativeTime(new Date('2026-08-15T12:00:00Z'), now)).toBe('2d ago');
  });
});

describe('formatTimestamp helper', () => {
  it('formats time string correctly', () => {
    expect(formatTimestamp(null)).toBe('');
    const d = new Date('2026-08-17T14:15:00Z');
    expect(formatTimestamp(d)).toBeTruthy();
  });
});

describe('Header Component', () => {
  const mockEvent = {
    id: '401580384',
    name: 'PGA Championship',
    date: '2026-05-14T12:00Z',
    endDate: '2026-05-17T23:00Z',
    status: {
      type: {
        name: 'STATUS_IN_PROGRESS',
        description: 'In Progress',
        detail: 'Round 3 - In Progress',
        state: 'in',
      },
    },
  };

  it('renders skeleton loader pulse when loading prop is true', () => {
    render(<Header loading={true} />);
    expect(screen.getByTestId('header-event-skeleton')).toBeInTheDocument();
  });

  it('renders live event title, formatted dates, and live status badge as clean static text without dropdown', () => {
    render(<Header eventName="PGA Championship" eventObj={mockEvent} />);

    expect(screen.getByText(/PGA Championship/)).toBeInTheDocument();
    expect(screen.getByText(/Live/)).toBeInTheDocument();
    expect(screen.getByText(/May 14.*17.*2026/)).toBeInTheDocument();
    expect(screen.queryByTestId('header-event-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByTestId('header-event-selector')).not.toBeInTheDocument();
  });

  it('renders Final status badge when event statusState is post', () => {
    const finalEvent = {
      ...mockEvent,
      status: {
        type: {
          name: 'STATUS_FINAL',
          description: 'Final',
          detail: 'Final',
          state: 'post',
        },
      },
    };
    render(<Header eventName="PGA Championship" eventObj={finalEvent} />);

    expect(screen.getByText(/Final/)).toBeInTheDocument();
  });

  it('renders Scheduled status badge when event statusState is pre', () => {
    const scheduledEvent = {
      ...mockEvent,
      status: {
        type: {
          name: 'STATUS_SCHEDULED',
          description: 'Scheduled',
          detail: 'Scheduled',
          state: 'pre',
        },
      },
    };
    render(<Header eventName="PGA Championship" eventObj={scheduledEvent} />);

    expect(screen.getByText(/Scheduled/)).toBeInTheDocument();
  });

  it('renders live refresh control and triggers onRefresh when clicked', () => {
    const onRefresh = vi.fn();
    const lastRefreshedAt = new Date();

    render(
      <Header
        eventName="PGA Championship"
        eventObj={mockEvent}
        lastRefreshedAt={lastRefreshedAt}
        onRefresh={onRefresh}
      />
    );

    const refreshBtn = screen.getByTestId('header-refresh-button');
    expect(refreshBtn).toBeInTheDocument();
    expect(refreshBtn).toHaveAttribute('aria-label', 'Refresh leaderboard data');
    expect(screen.getByTestId('header-refresh-time')).toHaveTextContent(/Updated/);

    fireEvent.click(refreshBtn);
    expect(onRefresh).toHaveBeenCalledWith({ force: true });
  });

  it('renders subtle cached badge when isStaleData is true', () => {
    render(
      <Header
        eventName="PGA Championship"
        eventObj={mockEvent}
        lastRefreshedAt={new Date()}
        isStaleData={true}
        onRefresh={vi.fn()}
      />
    );

    expect(screen.getByTestId('header-stale-badge')).toBeInTheDocument();
    expect(screen.getByTestId('header-stale-badge')).toHaveTextContent('Cached');
  });

  it('disables refresh button and displays spinning animation when isRefreshing is true', () => {
    const onRefresh = vi.fn();

    render(
      <Header
        eventName="PGA Championship"
        eventObj={mockEvent}
        isRefreshing={true}
        onRefresh={onRefresh}
      />
    );

    const refreshBtn = screen.getByTestId('header-refresh-button');
    expect(refreshBtn).toBeDisabled();
    const icon = refreshBtn.querySelector('svg');
    expect(icon).toHaveClass('animate-spin');
  });

  it('formats cache age via formatCacheAge and renders age on Cached badge', () => {
    expect(formatCacheAge(0)).toBe('<1m ago');
    expect(formatCacheAge(45)).toBe('<1m ago');
    expect(formatCacheAge(240)).toBe('4m ago');
    expect(formatCacheAge(7200)).toBe('2h ago');

    const { rerender } = render(
      <Header
        eventName="PGA Championship"
        eventObj={mockEvent}
        lastRefreshedAt={new Date()}
        isStaleData={true}
        staleCacheAgeSeconds={240}
        onRefresh={vi.fn()}
      />
    );

    const badge = screen.getByTestId('header-stale-badge');
    expect(badge.textContent?.trim()).toBe('Cached · 4m ago');

    rerender(
      <Header
        eventName="PGA Championship"
        eventObj={mockEvent}
        lastRefreshedAt={new Date()}
        isStaleData={true}
        staleCacheAgeSeconds={20}
        onRefresh={vi.fn()}
      />
    );
    expect(screen.getByTestId('header-stale-badge').textContent?.trim()).toBe('Cached · <1m ago');
  });

  it('displays subtle non-destructive warning indicator when error is present alongside retained data', () => {
    render(
      <Header
        eventName="PGA Championship"
        eventObj={mockEvent}
        lastRefreshedAt={new Date()}
        error={new Error('ESPN Leaderboard API returned status 503')}
        onRefresh={vi.fn()}
      />
    );

    expect(screen.getByTestId('header-event-name').textContent).toContain('PGA Championship');
    const warning = screen.getByTestId('header-error-warning');
    expect(warning).toBeTruthy();
    expect(warning.getAttribute('title')).toContain('503');
  });

  it('renders competition round detail when event.status lacks detail (e.g. Live (Round 1 - Play Complete))', () => {
    const eventWithCompStatus = {
      id: '401850982',
      name: 'Hero World Challenge',
      date: '2026-12-03T12:00Z',
      endDate: '2026-12-06T23:00Z',
      status: {
        type: {
          name: 'STATUS_IN_PROGRESS',
          description: 'In Progress',
          state: 'in',
          completed: false,
        },
      },
      competitions: [
        {
          id: '401850982',
          status: {
            period: 1,
            type: {
              name: 'STATUS_PLAY_COMPLETE',
              state: 'post',
              description: 'Play Complete',
              detail: 'Round 1 - Play Complete',
            },
          },
          competitors: [],
        },
      ],
    };

    render(<Header eventName="Hero World Challenge" eventObj={eventWithCompStatus} />);
    expect(screen.getByText(/Live \(Round 1 - Play Complete\)/)).toBeInTheDocument();
  });
});

