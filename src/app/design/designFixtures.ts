import {
  ContestConfig,
  DayMoneyRoundResult,
  Participant,
  ParticipantStanding,
  WagerSettlementSummary,
} from '@/types/contest';
import { ESPNCompetitor, ESPNEvent } from '@/types/espn';
import {
  NormalizedCompetitor,
  NormalizedHoleScore,
  NormalizedPlayerSummary,
  NormalizedRoundLinescore,
  NormalizedTournament,
  normalizeCompetitor,
} from '@/lib/espn';
import { evaluateFieldLeaderboard } from '@/lib/domain';
import { ActivityEvent } from '@/lib/activityFeed';

export interface DesignTokenEntry {
  cssVar: string;
  tailwindClass: string;
  hex: string;
  role: string;
}

export interface TypographySpecimen {
  name: string;
  classes: string;
  specs: string;
  sample: string;
}

export interface SpacingTokenEntry {
  cssVar: string;
  px: number;
  label: string;
  usage: string;
}

export interface AuditNoteEntry {
  id: string;
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  status: 'Resolved' | 'Open';
  files: string;
  summary: string;
  resolution: string;
}

export interface AdminComponentDoc {
  name: string;
  file: string;
  purpose: string;
}

export const SURFACE_TOKENS: DesignTokenEntry[] = [
  {
    cssVar: '--color-surface',
    tailwindClass: 'bg-surface',
    hex: '#f7f9fb',
    role: 'Primary application canvas backdrop',
  },
  {
    cssVar: '--color-surface-dim',
    tailwindClass: 'bg-surface-dim',
    hex: '#d8dadc',
    role: 'Recessed / dimmed surface tone',
  },
  {
    cssVar: '--color-surface-container-lowest',
    tailwindClass: 'bg-surface-container-lowest',
    hex: '#ffffff',
    role: 'Elevated cards, inputs, table rows, sticky header',
  },
  {
    cssVar: '--color-surface-container-low',
    tailwindClass: 'bg-surface-container-low',
    hex: '#f2f4f6',
    role: 'Section containers, toolbars, empty state panels',
  },
  {
    cssVar: '--color-surface-container',
    tailwindClass: 'bg-surface-container',
    hex: '#eef1f3',
    role: 'Table headers, hover fills, admin input surfaces',
  },
  {
    cssVar: '--color-surface-container-high',
    tailwindClass: 'bg-surface-container-high',
    hex: '#e8eaec',
    role: 'Chips, skeleton placeholders, inactive cards, summary cells',
  },
  {
    cssVar: '--color-surface-container-highest',
    tailwindClass: 'bg-surface-container-highest',
    hex: '#e2e4e6',
    role: 'Scorecard OUT / IN header accents, active button hover',
  },
];

export const INK_OUTLINE_TOKENS: DesignTokenEntry[] = [
  {
    cssVar: '--color-on-surface',
    tailwindClass: 'text-on-surface',
    hex: '#000e24',
    role: 'Primary heading and body ink (deep navy)',
  },
  {
    cssVar: '--color-on-surface-variant',
    tailwindClass: 'text-on-surface-variant',
    hex: '#42474e',
    role: 'Secondary labels, column headers, thru & timestamps',
  },
  {
    cssVar: '--color-outline',
    tailwindClass: 'border-outline',
    hex: '#72777f',
    role: 'Card hover borders, muted uppercase micro-labels',
  },
  {
    cssVar: '--color-outline-variant',
    tailwindClass: 'border-outline-variant',
    hex: '#c2c7cf',
    role: 'Default hairline borders and table dividers',
  },
];

export const BRAND_SEMANTIC_TOKENS: DesignTokenEntry[] = [
  {
    cssVar: '--color-primary',
    tailwindClass: 'bg-primary / text-on-primary',
    hex: '#000e24',
    role: 'Active filter pills, high-contrast dark buttons',
  },
  {
    cssVar: '--color-primary-container',
    tailwindClass: 'bg-primary-container / text-on-primary-container',
    hex: '#d6e3ff',
    role: 'Scorecard TOT column, Final tournament status badge',
  },
  {
    cssVar: '--color-secondary',
    tailwindClass: 'bg-secondary / text-on-secondary',
    hex: '#535f70',
    role: 'Neutral accents, calendar icons, in-progress Day Money',
  },
  {
    cssVar: '--color-secondary-container',
    tailwindClass: 'bg-secondary-container / text-on-secondary-container',
    hex: '#d7e3f8',
    role: 'Sign Out button, secondary status pills',
  },
  {
    cssVar: '--color-tertiary',
    tailwindClass: 'bg-tertiary / text-on-tertiary',
    hex: '#006d3a',
    role: 'Golf Green — under-par scores, Live badge, active selection',
  },
  {
    cssVar: '--color-error',
    tailwindClass: 'bg-error / text-on-error',
    hex: '#ba1a1a',
    role: 'Over-par scores, double bogey+, cut-line dividers',
  },
];

export const SPACING_TOKENS: SpacingTokenEntry[] = [
  {
    cssVar: '--spacing-stack-sm',
    px: 8,
    label: 'stack-sm (8px)',
    usage: 'Tight row and badge gaps (`gap-2`, `space-y-2`)',
  },
  {
    cssVar: '--spacing-stack-md',
    px: 16,
    label: 'stack-md (16px)',
    usage: 'Card grid gaps & internal stacks (`gap-4`, `space-y-4`)',
  },
  {
    cssVar: '--spacing-gutter',
    px: 24,
    label: 'gutter (24px)',
    usage: 'Two-column leaderboard grid gutter (`gap-6`)',
  },
  {
    cssVar: '--spacing-card',
    px: 24,
    label: 'card (24px)',
    usage: 'Section container padding (`p-card`)',
  },
  {
    cssVar: '--spacing-page-margin',
    px: 32,
    label: 'page-margin (32px)',
    usage: 'Desktop outer horizontal margin (`lg:px-8`)',
  },
  {
    cssVar: '--spacing-stack-lg',
    px: 32,
    label: 'stack-lg (32px)',
    usage: 'Vertical rhythm between dashboard sections (`space-y-8`)',
  },
  {
    cssVar: '--spacing-section-gap',
    px: 64,
    label: 'section-gap (64px)',
    usage: 'Macro layout separation reference',
  },
];

export const TYPOGRAPHY_SPECIMENS: TypographySpecimen[] = [
  {
    name: 'Hero Display Title',
    classes: 'text-2xl sm:text-3xl font-black tracking-tight text-on-surface',
    specs: '24–30px / 900 / tracking-tight',
    sample: 'The Greedy Side Bet',
  },
  {
    name: 'App Brand Title',
    classes: 'text-lg font-bold tracking-tight text-on-surface',
    specs: '18px / 700 / tracking-tight',
    sample: 'Texas-Florida Golf Majors Showdown',
  },
  {
    name: 'Section Header (Clean Header)',
    classes: 'text-sm font-black uppercase tracking-wider text-on-surface',
    specs: '14px / 900 / uppercase / tracking-wider',
    sample: 'Overall Standings',
  },
  {
    name: 'Hero Score Numeral',
    classes: 'text-xl font-black text-tertiary tabular-nums',
    specs: '20px / 900 / tabular-nums',
    sample: '-11',
  },
  {
    name: 'Body & Interactive Control',
    classes: 'text-xs font-bold text-on-surface',
    specs: '12px / 700',
    sample: 'Scottie Scheffler · Thru: 14',
  },
  {
    name: 'Tabular Round String',
    classes: 'text-[11px] font-mono text-on-surface-variant tabular-nums',
    specs: '11px / monospace / tabular-nums',
    sample: '-4/-5/-2/-',
  },
  {
    name: 'Table Column Header',
    classes: 'text-[10px] font-black uppercase tracking-wider text-on-surface-variant',
    specs: '10px / 900 / uppercase / tracking-wider',
    sample: 'PARTICIPANT · DRAFTED PLAYERS · TOTAL',
  },
  {
    name: 'Micro Status Chip',
    classes: 'text-[9px] font-black uppercase tracking-wide text-purple-400',
    specs: '9px / 900 / uppercase',
    sample: '4th · Post-Cut · CUT · WD',
  },
];

export const AUDIT_NOTES: AuditNoteEntry[] = [
  {
    id: 'dark-class-mismatch',
    title: 'Root <html className="dark"> Conflicts with Light Surface Tokens',
    severity: 'High',
    status: 'Resolved',
    files: 'src/app/layout.tsx, src/app/globals.css, src/components/WagerSettlementLedger.tsx, src/app/page.tsx',
    summary:
      'layout.tsx permanently sets className="dark" and body bg-slate-950, while page shells override to light bg-surface (#f7f9fb). Any dark:* utility (such as dark:text-emerald-400 or dark:text-amber-200) triggers on white cards and reduces contrast.',
    resolution:
      'Removed className="dark" and dark body classes from layout.tsx (now bg-surface text-on-surface), declared color-scheme: light on :root in globals.css, and removed stray dark:* classes in page.tsx, Header.tsx, and WagerSettlementLedger.tsx.',
  },
  {
    id: 'headshot-fallback-theme',
    title: 'GolferHeadshot Initials Fallback Uses Dark Slate Palette',
    severity: 'Medium',
    status: 'Resolved',
    files: 'src/components/GolferHeadshot.tsx',
    summary:
      'When headshot images fail or are absent, the initials circle renders bg-slate-800 border-slate-700 text-emerald-400 instead of matching the light surface-container-high / tertiary tokens.',
    resolution:
      'Updated GolferHeadshot wrapper and initials fallback to use light-surface tokens (bg-surface-container-high, border-outline-variant, text-tertiary).',
  },
  {
    id: 'scorecard-fallback-mismatch',
    title: 'ScorecardMatrix Fallback Score Colors Differ from Adapter & Legend',
    severity: 'Medium',
    status: 'Resolved',
    files: 'src/components/ScorecardMatrix.tsx, src/lib/espn/adapter.ts',
    summary:
      'EspnTournamentAdapter assigns green to Birdies and red to Bogeys/Doubles matching the footer legend, but ScorecardMatrix.renderScoreBadge fallback (used when badgeClass is omitted) renders Birdies red and Bogeys blue.',
    resolution:
      'Aligned ScorecardMatrix.renderScoreBadge fallback colors with EspnTournamentAdapter and the scorecard legend (Birdie = green text-tertiary, Bogey = light red bg-error/10 text-error, Double+ = solid red bg-error text-on-error, Eagle = gold bg-amber-500).',
  },
  {
    id: 'no-ui-primitives',
    title: 'No Extracted Primitive UI Components (src/components/ui/)',
    severity: 'Medium',
    status: 'Resolved',
    files: 'src/components/ui/Badge.tsx, src/components/ui/ModalShell.tsx, src/components/ui/index.ts',
    summary:
      'Buttons, select inputs, search fields, badges, and modal wrappers are styled inline in each feature component, producing slight variations in padding, border opacity (/60 vs solid), and focus rings.',
    resolution:
      'Extracted shared Badge (neutral, success, warning, error) and ModalShell primitives in src/components/ui/, adopted across FullFieldLeaderboard, WagerSettlementLedger, and AdminBatchRosterModal.',
  },
  {
    id: 'copy-and-semantics',
    title: 'Minor Copy, Iconography & Button Semantics Polish',
    severity: 'Low',
    status: 'Resolved',
    files: 'src/components/FullFieldLeaderboard.tsx, src/components/admin/AdminBatchRosterModal.tsx, src/components/CompetitorRow.tsx, src/components/TrackedPlayerHeroGrid.tsx, src/components/WagerSettlementLedger.tsx',
    summary:
      'FullFieldLeaderboard displays "Project Cut Line" instead of "Projected Cut Line"; AdminBatchRosterModal uses a raw emoji (📋) instead of a Lucide icon; clickable rows/cards use <div> onClick rather than native <button> elements.',
    resolution:
      'Fixed copy to "Projected Cut Line", replaced the emoji with <ClipboardList /> in AdminBatchRosterModal, and converted clickable <div> rows, hero cards, and the settlement ledger toggle to native <button type="button"> elements with aria-pressed/aria-expanded and focus-visible rings.',
  },
];

export const ADMIN_COMPONENT_DOCS: AdminComponentDoc[] = [
  {
    name: 'AdminEventConfigSection',
    file: 'src/components/admin/AdminEventConfigSection.tsx',
    purpose: 'Select ESPN tournament event, configure course par, entry fee, day money pool, main payouts, and finalization toggle.',
  },
  {
    name: 'AdminRosterSyncOperations',
    file: 'src/components/admin/AdminRosterSyncOperations.tsx',
    purpose: 'Toolbar for batch paste, copy roster, seed default names, auto-assign, reset rosters, and manual ESPN refresh.',
  },
  {
    name: 'AdminParticipantRosterTable',
    file: 'src/components/admin/AdminParticipantRosterTable.tsx',
    purpose: 'Create/edit participant form (3 drafted golfers + Greedy toggle) and roster table with entry payment toggles.',
  },
  {
    name: 'AdminFourthGolferManager',
    file: 'src/components/admin/AdminFourthGolferManager.tsx',
    purpose: 'Assign post-cut 4th replacement golfers from undrafted active field competitors.',
  },
  {
    name: 'AdminGreedyManager',
    file: 'src/components/admin/AdminGreedyManager.tsx',
    purpose: 'Dedicated assignment matrix linking Greedy Side-Bet participants to their chosen golfer.',
  },
  {
    name: 'AdminPlayerDirectoryTools',
    file: 'src/components/admin/AdminPlayerDirectoryTools.tsx',
    purpose: 'Firestore player directory catalog import, repair, clear actions, and custom golfer creation form.',
  },
  {
    name: 'AdminLeaderboardInspector',
    file: 'src/components/admin/AdminLeaderboardInspector.tsx',
    purpose: 'Searchable raw ESPN competitor inspector displaying R1–R4 round scores and status.',
  },
  {
    name: 'AdminCalendarSidebar',
    file: 'src/components/admin/AdminCalendarSidebar.tsx',
    purpose: 'Sticky 4-column right sidebar listing the PGA Tour schedule with active-event star indicator.',
  },
  {
    name: 'AdminBatchRosterModal',
    file: 'src/components/admin/AdminBatchRosterModal.tsx',
    purpose: 'Backdrop-blurred modal dialog for importing comma-delimited rosters in bulk.',
  },
  {
    name: 'AdminCopyRosterModal',
    file: 'src/components/admin/AdminCopyRosterModal.tsx',
    purpose: 'Modal dialog to clone participants and rosters from a prior tournament event.',
  },
];

export const DESIGN_EVENT_LIVE: NormalizedTournament = {
  id: '401811941',
  name: 'Masters Tournament',
  shortName: 'The Masters',
  datesFormatted: 'Apr 9 – 12, 2026',
  statusState: 'in',
  statusDetail: 'Round 3 - In Progress',
  period: 3,
  isCompleted: false,
  isPlayoff: false,
  courseName: 'Augusta National Golf Club',
  rawEvent: null,
  competitors: [],
  competitorMap: new Map(),
  events: [],
};

export const DESIGN_EVENT_FINAL: NormalizedTournament = {
  ...DESIGN_EVENT_LIVE,
  statusState: 'post',
  statusDetail: 'Final',
  period: 4,
  isCompleted: true,
};

export const DESIGN_EVENT_SCHEDULED: NormalizedTournament = {
  ...DESIGN_EVENT_LIVE,
  statusState: 'pre',
  statusDetail: 'Scheduled',
  period: 1,
  isCompleted: false,
};

export const DESIGN_RAW_ESPN_EVENT_LIVE: ESPNEvent = {
  id: '401811941',
  name: 'Masters Tournament',
  shortName: 'The Masters',
  date: '2026-04-09T12:00:00Z',
  endDate: '2026-04-12T22:00:00Z',
  season: { year: 2026 },
  status: {
    period: 3,
    type: {
      id: '2',
      name: 'STATUS_IN_PROGRESS',
      description: 'In Progress',
      detail: 'Round 3 - In Progress',
      state: 'in',
      completed: false,
    },
  },
};

export const DESIGN_RAW_ESPN_EVENT_FINAL: ESPNEvent = {
  ...DESIGN_RAW_ESPN_EVENT_LIVE,
  status: {
    period: 4,
    type: {
      id: '3',
      name: 'STATUS_FINAL',
      description: 'Final',
      detail: 'Final',
      state: 'post',
      completed: true,
    },
  },
};

export const DESIGN_ADMIN_EVENTS: ESPNEvent[] = [
  DESIGN_RAW_ESPN_EVENT_LIVE,
  {
    id: '401811942',
    name: 'PGA Championship',
    shortName: 'PGA Champ',
    date: '2026-05-14T12:00:00Z',
    endDate: '2026-05-17T22:00:00Z',
    season: { year: 2026 },
  },
  {
    id: '401811943',
    name: 'U.S. Open',
    shortName: 'U.S. Open',
    date: '2026-06-18T12:00:00Z',
    endDate: '2026-06-21T22:00:00Z',
    season: { year: 2026 },
  },
];

export const DESIGN_PARTICIPANTS: Participant[] = [
  {
    id: 'pat',
    name: 'Pat',
    draftedPlayerIds: ['9478', '10140', '10166'],
    isGreedyParticipant: true,
    greedyPlayerId: '9478',
    hasPaidEntry: true,
    hasPaidGreedy: true,
  },
  {
    id: 'greg',
    name: 'Greg',
    draftedPlayerIds: ['3470', '10592', '4848'],
    isGreedyParticipant: true,
    greedyPlayerId: '3470',
    hasPaidEntry: true,
    hasPaidGreedy: true,
  },
  {
    id: 'dereck',
    name: 'Dereck',
    draftedPlayerIds: ['9780', '6798', '10054', '10364'],
    isGreedyParticipant: true,
    greedyPlayerId: '9780',
    hasPaidEntry: true,
    hasPaidGreedy: false,
  },
  {
    id: 'mike',
    name: 'Mike',
    draftedPlayerIds: ['46046', '5467', '10057'],
    isGreedyParticipant: false,
    greedyPlayerId: null,
    hasPaidEntry: true,
  },
  {
    id: 'chris',
    name: 'Chris',
    draftedPlayerIds: ['10058', '10372', '10030'],
    isGreedyParticipant: false,
    greedyPlayerId: null,
    hasPaidEntry: false,
  },
];

export const DESIGN_RAW_COMPETITORS: ESPNCompetitor[] = [
  {
    id: '9478',
    order: 1,
    score: '-11',
    status: {
      period: 3,
      thru: 14,
      position: { displayName: '1', isTie: false },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 68, displayValue: '-4' },
      { period: 2, value: 67, displayValue: '-5' },
      { period: 3, value: 54, displayValue: '-2' },
    ],
    athlete: {
      id: '9478',
      displayName: 'Scottie Scheffler',
      shortName: 'S. Scheffler',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '3470',
    order: 2,
    score: '-9',
    status: {
      period: 3,
      thru: 15,
      position: { displayName: '2', isTie: false },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 69, displayValue: '-3' },
      { period: 2, value: 68, displayValue: '-4' },
      { period: 3, value: 57, displayValue: '-2' },
    ],
    athlete: {
      id: '3470',
      displayName: 'Rory McIlroy',
      shortName: 'R. McIlroy',
      country: { abbreviation: 'NIR' },
    },
  },
  {
    id: '10140',
    order: 3,
    score: '-7',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: 'T3', isTie: true },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 70, displayValue: '-2' },
      { period: 2, value: 69, displayValue: '-3' },
      { period: 3, value: 70, displayValue: '-2' },
    ],
    athlete: {
      id: '10140',
      displayName: 'Xander Schauffele',
      shortName: 'X. Schauffele',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '9780',
    order: 4,
    score: '-7',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: 'T3', isTie: true },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 67, displayValue: '-5' },
      { period: 2, value: 71, displayValue: '-1' },
      { period: 3, value: 71, displayValue: '-1' },
    ],
    athlete: {
      id: '9780',
      displayName: 'Jon Rahm',
      shortName: 'J. Rahm',
      country: { abbreviation: 'ESP' },
    },
  },
  {
    id: '10592',
    order: 5,
    score: '-5',
    status: {
      period: 3,
      thru: 16,
      position: { displayName: '5', isTie: false },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 71, displayValue: '-1' },
      { period: 2, value: 69, displayValue: '-3' },
      { period: 3, value: 62, displayValue: '-1' },
    ],
    athlete: {
      id: '10592',
      displayName: 'Collin Morikawa',
      shortName: 'C. Morikawa',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '46046',
    order: 6,
    score: '-4',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: 'T6', isTie: true },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 70, displayValue: '-2' },
      { period: 2, value: 70, displayValue: '-2' },
      { period: 3, value: 72, displayValue: 'E' },
    ],
    athlete: {
      id: '46046',
      displayName: 'Ludvig Aberg',
      shortName: 'L. Aberg',
      country: { abbreviation: 'SWE' },
    },
  },
  {
    id: '5467',
    order: 7,
    score: '-4',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: 'T6', isTie: true },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 69, displayValue: '-3' },
      { period: 2, value: 71, displayValue: '-1' },
      { period: 3, value: 72, displayValue: 'E' },
    ],
    athlete: {
      id: '5467',
      displayName: 'Tommy Fleetwood',
      shortName: 'T. Fleetwood',
      country: { abbreviation: 'ENG' },
    },
  },
  {
    id: '4848',
    order: 8,
    score: '-3',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: '8', isTie: false },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 71, displayValue: '-1' },
      { period: 2, value: 71, displayValue: '-1' },
      { period: 3, value: 71, displayValue: '-1' },
    ],
    athlete: {
      id: '4848',
      displayName: 'Justin Thomas',
      shortName: 'J. Thomas',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '10364',
    order: 9,
    score: 'E',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: 'T9', isTie: true },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 72, displayValue: 'E' },
      { period: 2, value: 72, displayValue: 'E' },
      { period: 3, value: 72, displayValue: 'E' },
    ],
    athlete: {
      id: '10364',
      displayName: 'Kurt Kitayama',
      shortName: 'K. Kitayama',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '10166',
    order: 10,
    score: '+1',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: 'T9', isTie: true },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 73, displayValue: '+1' },
      { period: 2, value: 71, displayValue: '-1' },
      { period: 3, value: 73, displayValue: '+1' },
    ],
    athlete: {
      id: '10166',
      displayName: 'J.J. Spaun',
      shortName: 'J. Spaun',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '10054',
    order: 14,
    score: '+2',
    status: {
      period: 3,
      thru: 18,
      position: { displayName: '14', isTie: false },
      type: { state: 'in', completed: false, description: 'In Progress' },
    },
    linescores: [
      { period: 1, value: 72, displayValue: 'E' },
      { period: 2, value: 72, displayValue: 'E' },
      { period: 3, value: 74, displayValue: '+2' },
    ],
    athlete: {
      id: '10054',
      displayName: 'Denny McCarthy',
      shortName: 'D. McCarthy',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '6798',
    order: 62,
    score: 'CUT',
    status: {
      period: 2,
      thru: 18,
      position: { displayName: 'CUT' },
      type: { name: 'STATUS_CUT', state: 'post', completed: true, description: 'Cut' },
    },
    linescores: [
      { period: 1, value: 75, displayValue: '+3' },
      { period: 2, value: 76, displayValue: '+4' },
    ],
    athlete: {
      id: '6798',
      displayName: 'Brooks Koepka',
      shortName: 'B. Koepka',
      country: { abbreviation: 'USA' },
    },
  },
  {
    id: '10058',
    order: 68,
    score: 'WD',
    status: {
      period: 2,
      thru: 9,
      position: { displayName: 'WD' },
      type: { name: 'STATUS_WITHDRAWN', state: 'post', completed: true, description: 'Withdrawn' },
    },
    linescores: [
      { period: 1, value: 77, displayValue: '+5' },
    ],
    athlete: {
      id: '10058',
      displayName: 'Davis Riley',
      shortName: 'D. Riley',
      country: { abbreviation: 'USA' },
    },
  },
];

export const DESIGN_FIELD_EVALUATION = evaluateFieldLeaderboard(DESIGN_RAW_COMPETITORS, {
  participants: DESIGN_PARTICIPANTS,
  eventStatus: DESIGN_RAW_ESPN_EVENT_LIVE.status,
});

export const DESIGN_HERO_WINNER_COMPETITOR: NormalizedCompetitor = normalizeCompetitor(
  DESIGN_RAW_COMPETITORS[0],
  DESIGN_RAW_ESPN_EVENT_FINAL.status,
  DESIGN_RAW_COMPETITORS
);

export const DESIGN_HERO_SHOWCASE_LIST: NormalizedCompetitor[] = [
  DESIGN_HERO_WINNER_COMPETITOR,
  DESIGN_FIELD_EVALUATION.top10Leaders[1],
  DESIGN_FIELD_EVALUATION.cutField[0],
  DESIGN_FIELD_EVALUATION.cutField[1],
];

const AUGUSTA_PARS = [4, 5, 4, 3, 4, 3, 4, 5, 4, 4, 4, 3, 5, 4, 5, 3, 4, 4];

function buildRoundHoles(strokesList: (number | null)[]): NormalizedHoleScore[] {
  return AUGUSTA_PARS.map((par, idx) => {
    const hole = idx + 1;
    const rawStrokes = strokesList[idx];
    const isPlayed = typeof rawStrokes === 'number' && rawStrokes > 0;
    const strokes = isPlayed ? rawStrokes : 0;
    const diff = isPlayed ? strokes - par : null;

    let scoreType = 'unplayed';
    let badgeClass = 'text-on-surface-variant';

    if (isPlayed && diff !== null) {
      if (diff <= -2) {
        scoreType = 'eagle';
        badgeClass = 'bg-amber-500 text-amber-950 border border-amber-400 font-black';
      } else if (diff === -1) {
        scoreType = 'birdie';
        badgeClass = 'bg-tertiary/15 text-tertiary border border-tertiary font-bold';
      } else if (diff === 0) {
        scoreType = 'par';
        badgeClass = 'text-on-surface font-semibold';
      } else if (diff === 1) {
        scoreType = 'bogey';
        badgeClass = 'bg-error/10 text-error border border-error/30 font-semibold';
      } else {
        scoreType = 'double';
        badgeClass = 'bg-error text-on-error border border-error font-bold';
      }
    }

    return {
      hole,
      par,
      strokes,
      diff,
      scoreType,
      badgeClass,
      isPlayed,
    };
  });
}

function buildRoundLinescore(
  period: number,
  strokesList: (number | null)[]
): NormalizedRoundLinescore {
  const holes = buildRoundHoles(strokesList);
  const front = holes.slice(0, 9);
  const back = holes.slice(9, 18);

  const frontPar = front.reduce((sum, h) => sum + h.par, 0);
  const backPar = back.reduce((sum, h) => sum + h.par, 0);
  const frontStrokes = front.reduce((sum, h) => sum + h.strokes, 0);
  const backStrokes = back.reduce((sum, h) => sum + h.strokes, 0);
  const playedDiff = holes.reduce((sum, h) => sum + (h.diff ?? 0), 0);
  const playedCount = holes.filter((h) => h.isPlayed).length;

  const formattedScore =
    playedCount === 0
      ? '-'
      : playedDiff === 0
      ? 'E'
      : playedDiff > 0
      ? `+${playedDiff}`
      : `${playedDiff}`;

  const totalStrokes = frontStrokes + backStrokes;

  return {
    period,
    displayValue: playedCount === 18 ? String(totalStrokes) : '-',
    scoreToPar: playedCount > 0 ? playedDiff : null,
    formattedScore,
    frontPar,
    frontStrokes,
    backPar,
    backStrokes,
    totalPar: frontPar + backPar,
    totalStrokes,
    holes,
  };
}

export const DESIGN_PLAYER_SUMMARY: NormalizedPlayerSummary = {
  player: {
    id: '9478',
    displayName: 'Scottie Scheffler',
    shortName: 'S. Scheffler',
    initials: 'SS',
    headshotUrls: [],
  },
  rounds: [
    buildRoundLinescore(1, [4, 4, 4, 3, 4, 3, 3, 4, 4, 4, 4, 3, 4, 4, 5, 3, 4, 4]),
    buildRoundLinescore(2, [4, 3, 4, 3, 5, 3, 4, 4, 4, 4, 4, 2, 4, 4, 4, 3, 4, 4]),
    buildRoundLinescore(3, [4, 4, 3, 4, 4, 3, 4, 5, 4, 6, 4, 3, 4, 4, null, null, null, null]),
  ],
};

export const DESIGN_CONTEST_CONFIG_LIVE: ContestConfig = {
  espnEventId: '401811941',
  eventName: 'Masters Tournament',
  season: 2026,
  entryFee: 50,
  greedyEntryFee: 50,
  mainPayouts: [600, 320, 180, 100],
  dayMoneyPool: 75,
  coursePar: 72,
  isFinalized: false,
};

export const DESIGN_CONTEST_CONFIG_FINAL: ContestConfig = {
  ...DESIGN_CONTEST_CONFIG_LIVE,
  isFinalized: true,
};

export const DESIGN_STANDINGS: ParticipantStanding[] = [
  {
    rank: 1,
    participant: DESIGN_PARTICIPANTS[0],
    dailyScores: { 1: -6, 2: -8, 3: -4, 4: null },
    totalScore: -18,
    isCut: false,
    projectedPayout: 600,
    draftedGolferDetails: [
      {
        id: '9478',
        name: 'Scottie Scheffler',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-11',
        roundStrokes: { 1: 68, 2: 67, 3: null, 4: null },
        roundScoresToPar: { 1: -4, 2: -5, 3: -2, 4: null },
        roundScoreDisplayStr: '-4/-5/-2/-',
      },
      {
        id: '10140',
        name: 'Xander Schauffele',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-7',
        roundStrokes: { 1: 70, 2: 69, 3: 70, 4: null },
        roundScoresToPar: { 1: -2, 2: -3, 3: -2, 4: null },
        roundScoreDisplayStr: '-2/-3/-2/-',
      },
      {
        id: '10166',
        name: 'J.J. Spaun',
        isCut: false,
        isWD: false,
        totalScoreToPar: '+1',
        roundStrokes: { 1: 73, 2: 71, 3: 73, 4: null },
        roundScoresToPar: { 1: 1, 2: -1, 3: 1, 4: null },
        roundScoreDisplayStr: '+1/-1/+1/-',
      },
    ],
  },
  {
    rank: 2,
    participant: DESIGN_PARTICIPANTS[1],
    dailyScores: { 1: -4, 2: -7, 3: -3, 4: null },
    totalScore: -14,
    isCut: false,
    projectedPayout: 320,
    draftedGolferDetails: [
      {
        id: '3470',
        name: 'Rory McIlroy',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-9',
        roundStrokes: { 1: 69, 2: 68, 3: null, 4: null },
        roundScoresToPar: { 1: -3, 2: -4, 3: -2, 4: null },
        roundScoreDisplayStr: '-3/-4/-2/-',
      },
      {
        id: '10592',
        name: 'Collin Morikawa',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-5',
        roundStrokes: { 1: 71, 2: 69, 3: null, 4: null },
        roundScoresToPar: { 1: -1, 2: -3, 3: -1, 4: null },
        roundScoreDisplayStr: '-1/-3/-1/-',
      },
      {
        id: '4848',
        name: 'Justin Thomas',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-3',
        roundStrokes: { 1: 71, 2: 71, 3: 71, 4: null },
        roundScoresToPar: { 1: -1, 2: -1, 3: -1, 4: null },
        roundScoreDisplayStr: '-1/-1/-1/-',
      },
    ],
  },
  {
    rank: 3,
    participant: DESIGN_PARTICIPANTS[2],
    dailyScores: { 1: -5, 2: -1, 3: -1, 4: null },
    totalScore: -7,
    isCut: false,
    projectedPayout: 180,
    draftedGolferDetails: [
      {
        id: '9780',
        name: 'Jon Rahm',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-7',
        roundStrokes: { 1: 67, 2: 71, 3: 71, 4: null },
        roundScoresToPar: { 1: -5, 2: -1, 3: -1, 4: null },
        roundScoreDisplayStr: '-5/-1/-1/-',
      },
      {
        id: '6798',
        name: 'Brooks Koepka',
        isCut: true,
        isWD: false,
        totalScoreToPar: 'CUT',
        roundStrokes: { 1: 75, 2: 76, 3: null, 4: null },
        roundScoresToPar: { 1: 3, 2: 4, 3: null, 4: null },
        roundScoreDisplayStr: '+3/+4/C/C',
      },
      {
        id: '10054',
        name: 'Denny McCarthy',
        isCut: false,
        isWD: false,
        totalScoreToPar: '+2',
        roundStrokes: { 1: 72, 2: 72, 3: 74, 4: null },
        roundScoresToPar: { 1: 0, 2: 0, 3: 2, 4: null },
        roundScoreDisplayStr: 'E/E/+2/-',
      },
      {
        id: '10364',
        name: 'Kurt Kitayama',
        isCut: false,
        isWD: false,
        totalScoreToPar: 'E',
        roundStrokes: { 1: 72, 2: 72, 3: 72, 4: null },
        roundScoresToPar: { 1: 0, 2: 0, 3: 0, 4: null },
        roundScoreDisplayStr: 'E/E/E/-',
      },
    ],
  },
  {
    rank: 4,
    participant: DESIGN_PARTICIPANTS[3],
    dailyScores: { 1: -5, 2: -3, 3: 0, 4: null },
    totalScore: -8,
    isCut: false,
    projectedPayout: 100,
    draftedGolferDetails: [
      {
        id: '46046',
        name: 'Ludvig Aberg',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-4',
        roundStrokes: { 1: 70, 2: 70, 3: 72, 4: null },
        roundScoresToPar: { 1: -2, 2: -2, 3: 0, 4: null },
        roundScoreDisplayStr: '-2/-2/E/-',
      },
      {
        id: '5467',
        name: 'Tommy Fleetwood',
        isCut: false,
        isWD: false,
        totalScoreToPar: '-4',
        roundStrokes: { 1: 69, 2: 71, 3: 72, 4: null },
        roundScoresToPar: { 1: -3, 2: -1, 3: 0, 4: null },
        roundScoreDisplayStr: '-3/-1/E/-',
      },
    ],
  },
  {
    rank: 5,
    participant: DESIGN_PARTICIPANTS[4],
    dailyScores: { 1: 5, 2: null, 3: null, 4: null },
    totalScore: 5,
    isCut: true,
    projectedPayout: 0,
    draftedGolferDetails: [
      {
        id: '10058',
        name: 'Davis Riley',
        isCut: false,
        isWD: true,
        totalScoreToPar: 'WD',
        roundStrokes: { 1: 77, 2: null, 3: null, 4: null },
        roundScoresToPar: { 1: 5, 2: null, 3: null, 4: null },
        roundScoreDisplayStr: '+5/WD/WD/WD',
      },
    ],
  },
];

export const DESIGN_DAY_MONEY_RESULTS: DayMoneyRoundResult[] = [
  {
    round: 1,
    lowScore: 67,
    totalPool: 75,
    isCompleted: true,
    winners: [
      {
        participantId: 'dereck',
        participantName: 'Dereck',
        golferId: '9780',
        golferName: 'Jon Rahm',
        dailyScore: 67,
        payout: 75,
        thru: 'F',
        isCompleted: true,
      },
    ],
  },
  {
    round: 2,
    lowScore: 67,
    totalPool: 75,
    isCompleted: true,
    winners: [
      {
        participantId: 'pat',
        participantName: 'Pat',
        golferId: '9478',
        golferName: 'Scottie Scheffler',
        dailyScore: 67,
        payout: 37.5,
        thru: 'F',
        isCompleted: true,
      },
      {
        participantId: 'greg',
        participantName: 'Greg',
        golferId: '3470',
        golferName: 'Rory McIlroy',
        dailyScore: 67,
        payout: 37.5,
        thru: 'F',
        isCompleted: true,
      },
    ],
  },
  {
    round: 3,
    lowScore: -2,
    totalPool: 75,
    isCompleted: false,
    winners: [
      {
        participantId: 'pat',
        participantName: 'Pat',
        golferId: '9478',
        golferName: 'Scottie Scheffler',
        dailyScore: -2,
        payout: 0,
        thru: '14',
        isCompleted: false,
      },
    ],
  },
  {
    round: 4,
    lowScore: null,
    totalPool: 75,
    isCompleted: false,
    winners: [],
  },
];

export const DESIGN_ACTIVITY_EVENTS: ActivityEvent[] = [
  {
    id: 'eagle_9478_r2_h2',
    type: 'eagle',
    icon: 'Flame',
    title: 'Eagle Highlight: Scottie Scheffler',
    subtitle: 'Round 2, Hole 2 • Drafted by Pat',
    timestamp: 'Round 2',
  },
  {
    id: 'day_money_r2_pat_9478',
    type: 'day_money',
    icon: 'DollarSign',
    title: 'Round 2 Day Money Winner',
    subtitle: 'Pat (Scottie Scheffler shot 67) • $37.50',
    timestamp: 'Round 2',
  },
  {
    id: 'drafted_leader_9478',
    type: 'drafted_leader',
    icon: 'Trophy',
    title: 'Tournament Leader: Scottie Scheffler',
    subtitle: 'Score: -11 • Drafted by Pat',
    timestamp: 'Round 3',
  },
  {
    id: 'day_money_r1_dereck_9780',
    type: 'day_money',
    icon: 'DollarSign',
    title: 'Round 1 Day Money Winner',
    subtitle: 'Dereck (Jon Rahm shot 67) • $75.00',
    timestamp: 'Round 1',
  },
  {
    id: 'eagle_3470_r1_h13',
    type: 'eagle',
    icon: 'Flame',
    title: 'Eagle Highlight: Rory McIlroy',
    subtitle: 'Round 1, Hole 13 • Drafted by Greg',
    timestamp: 'Round 1',
  },
];

export const DESIGN_WAGER_LEDGER_FINAL: WagerSettlementSummary = {
  totalEntryFeesCollected: 250,
  totalMainPayoutsDistributed: 1200,
  totalDayMoneyDistributed: 300,
  totalGreedyDistributed: 0,
  totalPayoutsDistributed: 1500,
  netPoolBalance: 0,
  isFinalized: true,
  settlements: [
    {
      participantId: 'pat',
      participantName: 'Pat',
      entryFee: 50,
      hasPaid: true,
      mainPayout: 600,
      dayMoneyPayout: 37.5,
      greedyPayout: 0,
      totalWinnings: 637.5,
      netBalance: 587.5,
    },
    {
      participantId: 'greg',
      participantName: 'Greg',
      entryFee: 50,
      hasPaid: true,
      mainPayout: 320,
      dayMoneyPayout: 37.5,
      greedyPayout: 0,
      totalWinnings: 357.5,
      netBalance: 307.5,
    },
    {
      participantId: 'mike',
      participantName: 'Mike',
      entryFee: 50,
      hasPaid: true,
      mainPayout: 50,
      dayMoneyPayout: 0,
      greedyPayout: 0,
      totalWinnings: 50,
      netBalance: 0,
    },
    {
      participantId: 'chris',
      participantName: 'Chris',
      entryFee: 50,
      hasPaid: false,
      mainPayout: 0,
      dayMoneyPayout: 0,
      greedyPayout: 0,
      totalWinnings: 0,
      netBalance: -50,
    },
  ],
};

export const DESIGN_WAGER_LEDGER_SUPPRESSED: WagerSettlementSummary = {
  ...DESIGN_WAGER_LEDGER_FINAL,
  totalMainPayoutsDistributed: 0,
  totalDayMoneyDistributed: 0,
  totalPayoutsDistributed: 0,
  isFinalized: false,
  settlements: DESIGN_WAGER_LEDGER_FINAL.settlements.map((s) => ({
    ...s,
    mainPayout: 0,
    dayMoneyPayout: 0,
    totalWinnings: 0,
    netBalance: -s.entryFee,
  })),
};
