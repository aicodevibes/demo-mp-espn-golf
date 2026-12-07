// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { GolferHeadshot, getGolferInitials } from '../GolferHeadshot';

describe('GolferHeadshot & Initials Fallback', () => {
  it('extracts initials correctly from golfer names', () => {
    expect(getGolferInitials('Scottie Scheffler')).toBe('SS');
    expect(getGolferInitials('Rory McIlroy')).toBe('RM');
    expect(getGolferInitials('Tiger')).toBe('TI');
    expect(getGolferInitials('')).toBe('PGA');
  });

  it('renders image component when headshot URL is provided', () => {
    render(
      <GolferHeadshot
        name="Scottie Scheffler"
        src="https://a.espncdn.com/i/headshots/golf/players/full/3470.png"
        size={48}
      />
    );

    const img = screen.getByAltText('Scottie Scheffler');
    expect(img).toBeInTheDocument();
  });

  it('renders initials badge fallback with light surface tokens when no valid image src is provided', () => {
    render(
      <GolferHeadshot
        name="Rory McIlroy"
        src=""
        size={40}
      />
    );

    const badge = screen.getByText('RM');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('bg-surface-container-high');
    expect(badge.className).toContain('text-tertiary');
    expect(badge.className).not.toContain('bg-slate-800');
    expect(screen.queryByAltText('Rory McIlroy')).not.toBeInTheDocument();
  });
});
