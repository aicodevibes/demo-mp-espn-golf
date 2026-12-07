'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  Eye,
  Flame,
  Layers,
  Lock,
  Palette,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trophy,
  Type,
} from 'lucide-react';
import { Badge } from '@/components/ui';
import { Header } from '@/components/Header';
import { GolferHeadshot } from '@/components/GolferHeadshot';
import { CompetitorRow } from '@/components/CompetitorRow';
import { TrackedPlayerHeroGrid } from '@/components/TrackedPlayerHeroGrid';
import { ScorecardMatrix } from '@/components/ScorecardMatrix';
import { ParticipantStandings } from '@/components/ParticipantStandings';
import { Top10Leaderboard } from '@/components/Top10Leaderboard';
import { DraftedPlayersLeaderboard } from '@/components/DraftedPlayersLeaderboard';
import { FullFieldLeaderboard } from '@/components/FullFieldLeaderboard';
import { DayMoneyWinners } from '@/components/DayMoneyWinners';
import { LiveActivityFeed } from '@/components/LiveActivityFeed';
import { WagerSettlementLedger } from '@/components/WagerSettlementLedger';
import {
  AdminBatchRosterModal,
  AdminEventConfigSection,
} from '@/components/admin';
import {
  ADMIN_COMPONENT_DOCS,
  AUDIT_NOTES,
  BRAND_SEMANTIC_TOKENS,
  DESIGN_ACTIVITY_EVENTS,
  DESIGN_ADMIN_EVENTS,
  DESIGN_CONTEST_CONFIG_FINAL,
  DESIGN_CONTEST_CONFIG_LIVE,
  DESIGN_DAY_MONEY_RESULTS,
  DESIGN_EVENT_FINAL,
  DESIGN_EVENT_LIVE,
  DESIGN_EVENT_SCHEDULED,
  DESIGN_FIELD_EVALUATION,
  DESIGN_HERO_SHOWCASE_LIST,
  DESIGN_PARTICIPANTS,
  DESIGN_PLAYER_SUMMARY,
  DESIGN_RAW_COMPETITORS,
  DESIGN_RAW_ESPN_EVENT_LIVE,
  DESIGN_STANDINGS,
  DESIGN_WAGER_LEDGER_FINAL,
  DESIGN_WAGER_LEDGER_SUPPRESSED,
  DesignTokenEntry,
  INK_OUTLINE_TOKENS,
  SPACING_TOKENS,
  SURFACE_TOKENS,
  TYPOGRAPHY_SPECIMENS,
} from './designFixtures';

const NAV_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'colors', label: 'Color Tokens' },
  { id: 'typography', label: 'Typography' },
  { id: 'spacing', label: 'Spacing & Elevation' },
  { id: 'primitives', label: 'Badges & Primitives' },
  { id: 'components', label: 'Dashboard Components' },
  { id: 'admin-patterns', label: 'Secondary & Admin UI' },
  { id: 'audit-notes', label: 'Audit Notes' },
] as const;

type HeaderStateMode = 'live' | 'final' | 'scheduled' | 'cached' | 'loading';
type HeroGridStateMode = 'active' | 'empty';
type ScorecardStateMode = 'active' | 'fetching' | 'loading' | 'empty';
type StandingsStateMode = 'live' | 'finalized' | 'loading' | 'empty';
type LeaderboardStateMode = 'populated' | 'empty';
type DayMoneyStateMode = 'populated' | 'emptyRoster' | 'loading';
type ActivityFeedStateMode = 'populated' | 'loading' | 'empty';
type LedgerStateMode = 'finalized' | 'suppressed';

interface ToggleOption<T extends string> {
  value: T;
  label: string;
}

function StateToggleGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ToggleOption<T>[];
  onChange: (next: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(opt.value)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary ${
              isActive
                ? 'bg-primary text-on-primary shadow-xs'
                : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface border border-outline-variant/60'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function ComponentSpecimen({
  id,
  title,
  filePath,
  description,
  controls,
  children,
}: {
  id: string;
  title: string;
  filePath: string;
  description: string;
  controls?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article
      id={id}
      className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-4 sm:p-6 space-y-4 shadow-xs scroll-mt-20"
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 border-b border-outline-variant/60 pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-black text-on-surface tracking-tight">{title}</h3>
            <code className="text-[11px] font-mono bg-surface-container-low text-on-surface-variant px-2 py-0.5 rounded border border-outline-variant/60">
              {filePath}
            </code>
          </div>
          <p className="text-xs text-on-surface-variant leading-relaxed max-w-3xl">{description}</p>
        </div>
        {controls && <div className="shrink-0">{controls}</div>}
      </div>
      <div className="rounded-xl bg-surface p-3 sm:p-4 border border-outline-variant/60">
        {children}
      </div>
    </article>
  );
}

function SwatchGrid({ tokens }: { tokens: DesignTokenEntry[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {tokens.map((token) => (
        <div
          key={token.cssVar}
          className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/70"
        >
          <div
            className="w-11 h-11 rounded-lg border border-outline-variant shrink-0 shadow-xs"
            style={{ backgroundColor: token.hex }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-on-surface truncate">{token.tailwindClass}</p>
            <p className="text-[11px] font-mono text-on-surface-variant">
              {token.hex} · {token.cssVar}
            </p>
            <p className="text-[11px] text-on-surface-variant/90 line-clamp-1">{token.role}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DesignShowcaseClient() {
  const [headerMode, setHeaderMode] = useState<HeaderStateMode>('live');
  const [heroMode, setHeroMode] = useState<HeroGridStateMode>('active');
  const [selectedHeroPlayerId, setSelectedHeroPlayerId] = useState<string>('9478');
  const [scorecardMode, setScorecardMode] = useState<ScorecardStateMode>('active');
  const [standingsMode, setStandingsMode] = useState<StandingsStateMode>('live');
  const [leaderboardMode, setLeaderboardMode] = useState<LeaderboardStateMode>('populated');
  const [selectedLeaderboardPlayerId, setSelectedLeaderboardPlayerId] = useState<string>('9478');
  const [dayMoneyMode, setDayMoneyMode] = useState<DayMoneyStateMode>('populated');
  const [activityMode, setActivityMode] = useState<ActivityFeedStateMode>('populated');
  const [ledgerMode, setLedgerMode] = useState<LedgerStateMode>('finalized');

  // Local interactive state for Admin component previews (zero Firestore side effects)
  const [adminSelectedEventId, setAdminSelectedEventId] = useState<string>(DESIGN_ADMIN_EVENTS[0].id);
  const [adminEventName, setAdminEventName] = useState<string>('Masters Tournament');
  const [adminCoursePar, setAdminCoursePar] = useState<number | ''>(72);
  const [adminEntryFee, setAdminEntryFee] = useState<number | ''>(50);
  const [adminDayMoneyPool, setAdminDayMoneyPool] = useState<number | ''>(75);
  const [adminMainPayouts, setAdminMainPayouts] = useState<string>('600, 320, 180, 100');
  const [adminIsFinalized, setAdminIsFinalized] = useState<boolean>(false);
  const [adminPreviewNotice, setAdminPreviewNotice] = useState<string>('');
  const [isBatchModalOpen, setIsBatchModalOpen] = useState<boolean>(false);
  const [batchModalText, setBatchModalText] = useState<string>(
    'Pat: Scottie Scheffler, Xander Schauffele, J.J. Spaun\nGreg: Rory McIlroy, Collin Morikawa, Justin Thomas'
  );

  const previewTimestamp = new Date('2026-04-11T19:15:00Z');

  const headerEventObj =
    headerMode === 'final'
      ? DESIGN_EVENT_FINAL
      : headerMode === 'scheduled'
      ? DESIGN_EVENT_SCHEDULED
      : headerMode === 'loading'
      ? null
      : DESIGN_EVENT_LIVE;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <a
        href="#design-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-on-primary focus:text-xs focus:font-bold focus:shadow-md"
      >
        Skip to main content
      </a>

      {/* Top Showcase Bar */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur-md sticky top-0 z-40 px-4 lg:px-8 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary hover:text-primary transition rounded-lg px-2.5 py-1.5 bg-surface-container-low border border-outline-variant focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Dashboard
            </Link>
            <span className="text-sm font-black uppercase tracking-wider text-on-surface">
              UI Design System
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary border border-tertiary/30">
              v0.2 · Unlisted
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="hidden sm:inline text-on-surface-variant">
              Source spec: <code className="font-mono text-on-surface">DESIGN.md</code>
            </span>
            <a
              href="#audit-notes"
              className="inline-flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-lg bg-tertiary/15 text-tertiary border border-tertiary/30 hover:bg-tertiary/25 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              5 Audit Items Resolved
            </a>
          </div>
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-8 flex-1">
        {/* Section Navigation */}
        <nav aria-label="Design system sections" className="lg:sticky lg:top-20 lg:self-start">
          <ul className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {NAV_SECTIONS.map((item) => (
              <li key={item.id} className="shrink-0">
                <a
                  href={`#${item.id}`}
                  className="block px-3 py-2 rounded-lg text-xs font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high bg-surface-container-low lg:bg-transparent border border-outline-variant/60 lg:border-transparent transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Main Showcase Content */}
        <main className="min-w-0 space-y-12 pb-16">
          {/* 1. Overview */}
          <section id="overview" className="space-y-4 scroll-mt-20">
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-6 sm:p-8 space-y-4 shadow-xs">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-tertiary/15 border border-tertiary/30 px-3 py-1 rounded-full text-tertiary">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Living Style Guide · Zero Live API Calls
              </div>
              <h1
                id="design-content"
                tabIndex={-1}
                className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface outline-none"
              >
                Design System &amp; Component Showcase
              </h1>
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed max-w-3xl">
                This page renders the actual production React components of the{' '}
                <strong className="text-on-surface">Texas-Florida Golf Majors Showdown</strong>{' '}
                using deterministic mock fixtures. Use it alongside{' '}
                <code className="font-mono text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded">
                  DESIGN.md
                </code>{' '}
                to inspect spacing, typography, color contrast, interactive states, and open visual
                inconsistencies before proposing changes.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/70">
                  <span className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant block">
                    Public Components
                  </span>
                  <span className="text-xl font-black text-on-surface">12</span>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/70">
                  <span className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant block">
                    Admin Components
                  </span>
                  <span className="text-xl font-black text-on-surface">10</span>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/70">
                  <span className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant block">
                    App Routes
                  </span>
                  <span className="text-xl font-black text-on-surface">4</span>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/70">
                  <span className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant block">
                    Styling Engine
                  </span>
                  <span className="text-sm font-black text-tertiary block mt-1">
                    Tailwind v4 @theme
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Color Tokens */}
          <section id="colors" className="space-y-6 scroll-mt-20">
            <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
              <Palette className="w-4 h-4 text-tertiary" aria-hidden="true" />
              <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                Color Tokens (src/app/globals.css)
              </h2>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                Layered Surface Hierarchy
              </h3>
              <SwatchGrid tokens={SURFACE_TOKENS} />
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                Text &amp; Outlines
              </h3>
              <SwatchGrid tokens={INK_OUTLINE_TOKENS} />
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                Brand &amp; Semantic Accents
              </h3>
              <SwatchGrid tokens={BRAND_SEMANTIC_TOKENS} />
            </div>

            <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
              <table className="w-full text-left border-collapse text-xs">
                <caption className="sr-only">
                  Design system color token mapping from CSS variables to Tailwind classes and usage
                </caption>
                <thead>
                  <tr className="bg-surface-container text-[10px] font-black uppercase tracking-wider text-on-surface-variant border-b border-outline-variant">
                    <th scope="col" className="py-2.5 px-4">CSS Variable</th>
                    <th scope="col" className="py-2.5 px-4">Hex</th>
                    <th scope="col" className="py-2.5 px-4">Tailwind Token</th>
                    <th scope="col" className="py-2.5 px-4">Usage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {[...SURFACE_TOKENS, ...INK_OUTLINE_TOKENS, ...BRAND_SEMANTIC_TOKENS].map((t) => (
                    <tr key={t.cssVar} className="hover:bg-surface-container-low">
                      <td className="py-2 px-4 font-mono text-[11px] text-on-surface">{t.cssVar}</td>
                      <td className="py-2 px-4 font-mono text-[11px] text-on-surface-variant">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-xs border border-outline-variant inline-block"
                            style={{ backgroundColor: t.hex }}
                            aria-hidden="true"
                          />
                          {t.hex}
                        </span>
                      </td>
                      <td className="py-2 px-4 font-mono text-[11px] text-tertiary">{t.tailwindClass}</td>
                      <td className="py-2 px-4 text-on-surface-variant">{t.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Typography */}
          <section id="typography" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
              <Type className="w-4 h-4 text-tertiary" aria-hidden="true" />
              <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                Typography Scale (Inter + Tabular Numerals)
              </h2>
            </div>

            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant divide-y divide-outline-variant/60 overflow-hidden">
              {TYPOGRAPHY_SPECIMENS.map((item) => (
                <div
                  key={item.name}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-on-surface">{item.name}</span>
                      <span className="text-[11px] font-mono text-on-surface-variant">
                        {item.specs}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-tertiary truncate">{item.classes}</p>
                  </div>
                  <div className={`shrink-0 ${item.classes}`}>{item.sample}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Spacing, Radii & Elevation */}
          <section id="spacing" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
              <Layers className="w-4 h-4 text-tertiary" aria-hidden="true" />
              <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                Spacing, Radii &amp; Elevation
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                  Custom @theme Spacing Tokens
                </h3>
                <div className="space-y-2.5">
                  {SPACING_TOKENS.map((sp) => (
                    <div key={sp.cssVar} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-on-surface">{sp.label}</span>
                        <span className="text-[11px] text-on-surface-variant">{sp.usage}</span>
                      </div>
                      <div className="h-2.5 bg-surface-container-low rounded-full overflow-hidden">
                        <div
                          className="h-full bg-tertiary rounded-full"
                          style={{ width: `${Math.min(sp.px * 3, 100)}%` }}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                  Border Radii &amp; Shadow Elevation
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant text-xs">
                    <p className="font-bold text-on-surface">rounded-lg (8px)</p>
                    <p className="text-[11px] text-on-surface-variant">Buttons, inputs, rows</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant text-xs">
                    <p className="font-bold text-on-surface">rounded-xl (12px)</p>
                    <p className="text-[11px] text-on-surface-variant">Section cards, KPI tiles</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-surface-container-low border border-outline-variant shadow-xs text-xs">
                    <p className="font-bold text-on-surface">rounded-2xl + shadow-xs</p>
                    <p className="text-[11px] text-on-surface-variant">Settlement ledger, banners</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-container-lowest border border-tertiary shadow-md ring-2 ring-tertiary/20 text-xs">
                    <p className="font-bold text-tertiary">Selected Ring</p>
                    <p className="text-[11px] text-on-surface-variant">border-tertiary ring-2</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Badges, Chips & Primitives */}
          <section id="primitives" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
              <Award className="w-4 h-4 text-tertiary" aria-hidden="true" />
              <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                Badges, Chips &amp; GolferHeadshot
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Standings Rank & Scorecard Hole Badges */}
              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 space-y-4">
                <div className="space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                    Standings Rank Badges
                  </h3>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs shadow-xs bg-amber-500 text-amber-950 font-black">
                      1
                    </span>
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs shadow-xs bg-slate-300 text-slate-900 font-extrabold">
                      2
                    </span>
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs shadow-xs bg-amber-700 text-white font-bold">
                      3
                    </span>
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs shadow-xs bg-emerald-600 text-white font-bold">
                      4
                    </span>
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs shadow-xs bg-surface-container-high text-on-surface-variant font-bold">
                      5
                    </span>
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full shadow-xs bg-red-500/10 text-red-500 border border-red-500/20 text-[9px] font-extrabold">
                      CUT
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-outline-variant/50">
                  <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                    Scorecard Hole Score Badges (Adapter)
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs bg-amber-500 text-amber-950 border border-amber-400 font-black">
                        3
                      </span>
                      <span className="text-on-surface-variant">Eagle (-2)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs bg-tertiary/15 text-tertiary border border-tertiary font-bold">
                        3
                      </span>
                      <span className="text-on-surface-variant">Birdie (-1)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs text-on-surface font-semibold">
                        4
                      </span>
                      <span className="text-on-surface-variant">Par (E)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs bg-error/10 text-error border border-error/30 font-semibold">
                        5
                      </span>
                      <span className="text-on-surface-variant">Bogey (+1)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs bg-error text-on-error border border-error font-bold">
                        6
                      </span>
                      <span className="text-on-surface-variant">Double+ (+2)</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Status Chips */}
              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-on-surface-variant">
                  Status, Ownership &amp; Tournament Chips
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-on-tertiary bg-tertiary px-2 py-0.5 rounded shadow-xs">
                    <Activity className="w-3 h-3 text-white" aria-hidden="true" /> Live (R3)
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-on-primary-container bg-primary-container px-2 py-0.5 rounded border border-primary-container">
                    <Trophy className="w-3 h-3 text-tertiary" aria-hidden="true" /> Final
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded border border-outline-variant">
                    <Calendar className="w-3 h-3 text-secondary" aria-hidden="true" /> Scheduled
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-tertiary/10 text-tertiary border border-tertiary/30">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" /> Admin Mode
                  </span>
                  <span className="inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary border border-tertiary/40">
                    Drafted by Pat
                  </span>
                  <span className="text-[9px] font-black uppercase text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">
                    4th · Post-Cut
                  </span>
                  <span className="text-[9px] font-black uppercase text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                    Missed Cut
                  </span>
                  <span className="text-[9px] font-black uppercase text-orange-500 bg-orange-500/10 px-1.5 py-0.5 rounded border border-orange-500/20">
                    Withdrawn
                  </span>
                  <Badge variant="error" className="text-[11px] font-black uppercase tracking-wider px-3 py-1">
                    <Scissors className="w-3.5 h-3.5" aria-hidden="true" /> Projected Cut Line
                  </Badge>
                  <Badge variant="neutral" className="text-xs font-bold px-3 py-1">
                    <Lock className="w-3 h-3" aria-hidden="true" /> Suppressed Until Finalization
                  </Badge>
                </div>
              </div>
            </div>

            <ComponentSpecimen
              id="ui-primitives"
              title="Badge & ModalShell"
              filePath="src/components/ui/Badge.tsx · ModalShell.tsx"
              description="Extracted shared UI primitives using light-surface tokens. Badge exposes neutral, success, warning, and error variants; ModalShell provides a focus-visible dialog container (preview interactively via 'Open Batch Roster Modal' in Secondary & Admin UI)."
            >
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="neutral" className="text-xs font-bold px-3 py-1">
                  neutral · Default / Suppressed
                </Badge>
                <Badge variant="success" className="text-xs font-bold px-3 py-1">
                  success · Live / Resolved
                </Badge>
                <Badge variant="warning" className="text-xs font-bold px-3 py-1">
                  warning · Archive / Cached
                </Badge>
                <Badge variant="error" className="text-xs font-bold px-3 py-1">
                  <Scissors className="w-3.5 h-3.5" aria-hidden="true" /> error · Projected Cut Line
                </Badge>
              </div>
            </ComponentSpecimen>

            <ComponentSpecimen
              id="golfer-headshot"
              title="GolferHeadshot"
              filePath="src/components/GolferHeadshot.tsx"
              description="Circular player avatar supporting size variants (28px to 64px) with multi-stage ESPN CDN URL fallback and a light-surface (bg-surface-container-high / text-tertiary) 2-letter initials fallback circle."
            >
              <div className="flex flex-wrap items-center gap-6">
                {[28, 36, 40, 48, 64].map((sz) => (
                  <div key={sz} className="flex flex-col items-center gap-1.5">
                    <GolferHeadshot
                      name="Scottie Scheffler"
                      headshotUrls={[]}
                      size={sz}
                    />
                    <span className="text-[11px] font-mono text-on-surface-variant">{sz}px</span>
                  </div>
                ))}
                <div className="flex flex-col items-center gap-1.5">
                  <GolferHeadshot
                    name="Rory McIlroy"
                    playerId="3470"
                    size={48}
                  />
                  <span className="text-[11px] font-mono text-on-surface-variant">
                    48px (CDN / Fallback)
                  </span>
                </div>
              </div>
            </ComponentSpecimen>
          </section>

          {/* 6. Public Dashboard Components */}
          <section id="components" className="space-y-6 scroll-mt-20">
            <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
              <Trophy className="w-4 h-4 text-tertiary" aria-hidden="true" />
              <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                Public Dashboard Components
              </h2>
            </div>

            {/* Header */}
            <ComponentSpecimen
              id="header-component"
              title="Header"
              filePath="src/components/Header.tsx"
              description="Sticky application top bar displaying the tournament title, event dates, Live/Final/Scheduled badge, manual cache-bust refresh widget, stale cache badge, Greedy Bet link, and auth/admin controls."
              controls={
                <StateToggleGroup
                  label="Header state"
                  value={headerMode}
                  onChange={setHeaderMode}
                  options={[
                    { value: 'live', label: 'Live' },
                    { value: 'final', label: 'Final' },
                    { value: 'scheduled', label: 'Scheduled' },
                    { value: 'cached', label: 'Cached / Refreshing' },
                    { value: 'loading', label: 'Skeleton' },
                  ]}
                />
              }
            >
              <div className="rounded-xl border border-outline-variant overflow-hidden">
                <Header
                  eventName={headerMode === 'loading' ? undefined : headerEventObj?.name}
                  eventObj={headerEventObj}
                  loading={headerMode === 'loading'}
                  isRefreshing={headerMode === 'cached'}
                  isStaleData={headerMode === 'cached'}
                  lastRefreshedAt={headerMode === 'loading' ? null : previewTimestamp}
                  onRefresh={() => {}}
                />
              </div>
            </ComponentSpecimen>

            {/* TrackedPlayerHeroGrid */}
            <ComponentSpecimen
              id="hero-grid-component"
              title="TrackedPlayerHeroGrid"
              filePath="src/components/TrackedPlayerHeroGrid.tsx"
              description="4-column responsive hero watchlist displaying Top View leaders or a selected participant's drafted roster. Highlights Winner (amber), Selected (tertiary ring), Missed Cut, and Withdrawn states."
              controls={
                <StateToggleGroup
                  label="TrackedPlayerHeroGrid state"
                  value={heroMode}
                  onChange={setHeroMode}
                  options={[
                    { value: 'active', label: '4-State Grid' },
                    { value: 'empty', label: 'Empty State' },
                  ]}
                />
              }
            >
              <TrackedPlayerHeroGrid
                trackedCompetitors={heroMode === 'empty' ? [] : DESIGN_HERO_SHOWCASE_LIST}
                rankDisplayMap={DESIGN_FIELD_EVALUATION.rankDisplayMap}
                selectedPlayerId={selectedHeroPlayerId}
                onSelectPlayer={setSelectedHeroPlayerId}
              />
            </ComponentSpecimen>

            {/* ScorecardMatrix */}
            <ComponentSpecimen
              id="scorecard-matrix-component"
              title="ScorecardMatrix"
              filePath="src/components/ScorecardMatrix.tsx"
              description="Collapsible 18-hole scorecard with round tabs (R1–R4), upcoming scheduled round tee-time pill, locked OUT/IN/TOT summary columns, unplayed hole dashes, aligned fallback score badges, background sync progress bar, and score legend."
              controls={
                <StateToggleGroup
                  label="ScorecardMatrix state"
                  value={scorecardMode}
                  onChange={setScorecardMode}
                  options={[
                    { value: 'active', label: '18-Hole Active' },
                    { value: 'fetching', label: 'Background Sync' },
                    { value: 'loading', label: 'Skeleton' },
                    { value: 'empty', label: 'Unavailable' },
                  ]}
                />
              }
            >
              <ScorecardMatrix
                playerSummary={
                  scorecardMode === 'loading' || scorecardMode === 'empty'
                    ? null
                    : DESIGN_PLAYER_SUMMARY
                }
                competitor={DESIGN_FIELD_EVALUATION.top10Leaders[0]}
                loading={scorecardMode === 'loading'}
                isFetching={scorecardMode === 'fetching'}
                playerName="Scottie Scheffler"
              />
            </ComponentSpecimen>

            {/* CompetitorRow */}
            <ComponentSpecimen
              id="competitor-row-component"
              title="CompetitorRow"
              filePath="src/components/CompetitorRow.tsx"
              description="Memoized leaderboard row shared across Top 10, Other Drafted, and Full PGA Field. Shows all row variants: Selected, Drafted, 4th Post-Cut, Missed Cut, and Withdrawn."
            >
              <div className="space-y-2">
                <CompetitorRow
                  competitor={DESIGN_FIELD_EVALUATION.top10Leaders[0]}
                  draftedBy={['Pat']}
                  rankDisplay="1"
                  isSelected={true}
                  onSelectPlayer={() => {}}
                />
                <CompetitorRow
                  competitor={DESIGN_FIELD_EVALUATION.top10Leaders[1]}
                  draftedBy={['Greg']}
                  rankDisplay="2"
                  onSelectPlayer={() => {}}
                />
                <CompetitorRow
                  competitor={DESIGN_FIELD_EVALUATION.top10Leaders[8]}
                  draftedBy={['Dereck']}
                  rankDisplay="T9"
                  isFourthGolfer={true}
                  onSelectPlayer={() => {}}
                />
                <CompetitorRow
                  competitor={DESIGN_FIELD_EVALUATION.cutField[0]}
                  draftedBy={['Dereck']}
                  rankDisplay="CUT"
                  onSelectPlayer={() => {}}
                />
                <CompetitorRow
                  competitor={DESIGN_FIELD_EVALUATION.cutField[1]}
                  draftedBy={['Chris']}
                  rankDisplay="WD"
                  onSelectPlayer={() => {}}
                />
              </div>
            </ComponentSpecimen>

            {/* ParticipantStandings */}
            <ComponentSpecimen
              id="participant-standings-component"
              title="ParticipantStandings"
              filePath="src/components/ParticipantStandings.tsx"
              description="Official pool standings table ranking participants by cumulative team daily score, showing 1st–4th rank badges, finalized prize payouts, drafted golfer round strings, and the 36-Hole Cut divider."
              controls={
                <StateToggleGroup
                  label="ParticipantStandings state"
                  value={standingsMode}
                  onChange={setStandingsMode}
                  options={[
                    { value: 'live', label: 'In Progress' },
                    { value: 'finalized', label: 'Finalized Prizes' },
                    { value: 'loading', label: 'Skeleton' },
                    { value: 'empty', label: 'Empty State' },
                  ]}
                />
              }
            >
              <ParticipantStandings
                standings={standingsMode === 'empty' ? [] : DESIGN_STANDINGS}
                contestConfig={
                  standingsMode === 'finalized'
                    ? DESIGN_CONTEST_CONFIG_FINAL
                    : DESIGN_CONTEST_CONFIG_LIVE
                }
                loading={standingsMode === 'loading'}
                onSelectParticipant={() => {}}
                onSelectPlayer={setSelectedLeaderboardPlayerId}
              />
            </ComponentSpecimen>

            {/* Top10Leaderboard & DraftedPlayersLeaderboard */}
            <ComponentSpecimen
              id="side-leaderboards-component"
              title="Top10Leaderboard &amp; DraftedPlayersLeaderboard"
              filePath="src/components/Top10Leaderboard.tsx · DraftedPlayersLeaderboard.tsx"
              description="Side-by-side 2-column leaderboard pair from the main dashboard. Top 10 includes ties; Other Drafted displays drafted pool golfers currently outside the Top 10."
              controls={
                <StateToggleGroup
                  label="Side leaderboards state"
                  value={leaderboardMode}
                  onChange={setLeaderboardMode}
                  options={[
                    { value: 'populated', label: 'Populated' },
                    { value: 'empty', label: 'Empty States' },
                  ]}
                />
              }
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Top10Leaderboard
                  competitors={leaderboardMode === 'empty' ? [] : DESIGN_RAW_COMPETITORS}
                  participants={DESIGN_PARTICIPANTS}
                  eventObj={DESIGN_RAW_ESPN_EVENT_LIVE}
                  top10Leaders={
                    leaderboardMode === 'empty' ? [] : DESIGN_FIELD_EVALUATION.top10Leaders
                  }
                  playerDraftedByMap={DESIGN_FIELD_EVALUATION.playerDraftedByMap}
                  selectedPlayerId={selectedLeaderboardPlayerId}
                  onSelectPlayer={setSelectedLeaderboardPlayerId}
                />
                <DraftedPlayersLeaderboard
                  competitors={leaderboardMode === 'empty' ? [] : DESIGN_RAW_COMPETITORS}
                  participants={DESIGN_PARTICIPANTS}
                  eventObj={DESIGN_RAW_ESPN_EVENT_LIVE}
                  otherDrafted={
                    leaderboardMode === 'empty' ? [] : DESIGN_FIELD_EVALUATION.draftedGolfers
                  }
                  playerDraftedByMap={DESIGN_FIELD_EVALUATION.playerDraftedByMap}
                  selectedPlayerId={selectedLeaderboardPlayerId}
                  onSelectPlayer={setSelectedLeaderboardPlayerId}
                />
              </div>
            </ComponentSpecimen>

            {/* FullFieldLeaderboard */}
            <ComponentSpecimen
              id="full-field-component"
              title="FullFieldLeaderboard"
              filePath="src/components/FullFieldLeaderboard.tsx"
              description="Searchable tournament field list with deferred search filtering, active field rows, projected cut line divider, and cut/withdrawn competitors."
            >
              <FullFieldLeaderboard
                competitors={DESIGN_RAW_COMPETITORS}
                participants={DESIGN_PARTICIPANTS}
                eventObj={DESIGN_RAW_ESPN_EVENT_LIVE}
                activeField={DESIGN_FIELD_EVALUATION.activeField}
                cutField={DESIGN_FIELD_EVALUATION.cutField}
                playerDraftedByMap={DESIGN_FIELD_EVALUATION.playerDraftedByMap}
                selectedPlayerId={selectedLeaderboardPlayerId}
                onSelectPlayer={setSelectedLeaderboardPlayerId}
              />
            </ComponentSpecimen>

            {/* DayMoneyWinners */}
            <ComponentSpecimen
              id="day-money-component"
              title="DayMoneyWinners"
              filePath="src/components/DayMoneyWinners.tsx"
              description="4-round side-pool grid showcasing all round states simultaneously: completed single winner (Day 1), completed tie split (Day 2), live in-progress leader with suppressed payout (Day 3), pending round (Day 4), plus Empty Roster state."
              controls={
                <StateToggleGroup
                  label="DayMoneyWinners state"
                  value={dayMoneyMode}
                  onChange={setDayMoneyMode}
                  options={[
                    { value: 'populated', label: '4-Round States' },
                    { value: 'emptyRoster', label: 'Empty Roster' },
                    { value: 'loading', label: 'Skeleton' },
                  ]}
                />
              }
            >
              <DayMoneyWinners
                dayMoneyResults={DESIGN_DAY_MONEY_RESULTS}
                contestConfig={DESIGN_CONTEST_CONFIG_LIVE}
                eventStatus={DESIGN_RAW_ESPN_EVENT_LIVE.status}
                participantsCount={dayMoneyMode === 'emptyRoster' ? 0 : DESIGN_PARTICIPANTS.length}
                loading={dayMoneyMode === 'loading'}
              />
            </ComponentSpecimen>

            {/* LiveActivityFeed */}
            <ComponentSpecimen
              id="activity-feed-component"
              title="LiveActivityFeed"
              filePath="src/components/LiveActivityFeed.tsx"
              description="Event-isolated highlight feed with category filter pills (All, Day Money, Drafted Leaders, Eagles), count badges, default 3-item preview, and Show All expansion."
              controls={
                <StateToggleGroup
                  label="LiveActivityFeed state"
                  value={activityMode}
                  onChange={setActivityMode}
                  options={[
                    { value: 'populated', label: 'Populated' },
                    { value: 'loading', label: 'Skeleton' },
                    { value: 'empty', label: 'Empty State' },
                  ]}
                />
              }
            >
              <LiveActivityFeed
                events={activityMode === 'empty' ? [] : DESIGN_ACTIVITY_EVENTS}
                loading={activityMode === 'loading'}
              />
            </ComponentSpecimen>

            {/* WagerSettlementLedger */}
            <ComponentSpecimen
              id="settlement-ledger-component"
              title="WagerSettlementLedger"
              filePath="src/components/WagerSettlementLedger.tsx"
              description="Collapsible financial settlement table. Auto-expands when finalized (showing Profit/Break-Even/Loss balances) and auto-collapses when suppressed (click the suppressed header bar to inspect masked rows)."
              controls={
                <StateToggleGroup
                  label="WagerSettlementLedger state"
                  value={ledgerMode}
                  onChange={setLedgerMode}
                  options={[
                    { value: 'finalized', label: 'Finalized' },
                    { value: 'suppressed', label: 'Suppressed' },
                  ]}
                />
              }
            >
              <WagerSettlementLedger
                participants={DESIGN_PARTICIPANTS}
                contestConfig={
                  ledgerMode === 'finalized'
                    ? DESIGN_CONTEST_CONFIG_FINAL
                    : DESIGN_CONTEST_CONFIG_LIVE
                }
                wagerLedger={
                  ledgerMode === 'finalized'
                    ? DESIGN_WAGER_LEDGER_FINAL
                    : DESIGN_WAGER_LEDGER_SUPPRESSED
                }
              />
            </ComponentSpecimen>
          </section>

          {/* 7. Secondary & Admin UI Patterns */}
          <section id="admin-patterns" className="space-y-6 scroll-mt-20">
            <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
              <ShieldCheck className="w-4 h-4 text-tertiary" aria-hidden="true" />
              <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                Secondary &amp; Admin UI Patterns
              </h2>
            </div>

            {/* Page-Level Toolbars & Greedy Banner */}
            <ComponentSpecimen
              id="page-toolbars-pattern"
              title="Dashboard Toolbar, Historical Banner &amp; Greedy Hero"
              filePath="src/app/page.tsx · src/app/greedy/page.tsx"
              description="Inline page-level UI patterns composed directly in route files: the historical archive warning strip, participant watchlist toolbar, and Greedy Side Bet hero banner."
            >
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Trophy className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                    <span>Viewing Historical Archive: Masters Tournament (401811941)</span>
                  </div>
                  <button
                    type="button"
                    className="text-[11px] font-extrabold px-2.5 py-1 rounded bg-amber-500 text-amber-950 hover:bg-amber-400 transition cursor-pointer"
                  >
                    Return to Live Event
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-low p-3.5 rounded-xl border border-outline-variant/60">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black uppercase tracking-wider text-on-surface">
                      Top View Watchlist (1st - 4th Golfers)
                    </span>
                    <span className="text-xs font-bold text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-full border border-outline-variant/60">
                      4 Golfers
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-on-surface-variant">Participant View:</span>
                    <span className="bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5 text-xs font-bold text-on-surface inline-flex items-center gap-2">
                      Top View (1st - 4th Golfers)
                      <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                    </span>
                  </div>
                </div>

                <div className="relative overflow-hidden bg-surface-container-low border border-outline-variant rounded-2xl p-6 shadow-xs">
                  <div className="relative z-10 max-w-2xl space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-tertiary/15 border border-tertiary/30 px-3 py-1 rounded-full text-tertiary">
                      <Flame className="w-3.5 h-3.5 fill-tertiary" aria-hidden="true" /> Winner-Take-All Side Pool
                    </div>
                    <p className="text-2xl font-black text-on-surface tracking-tight">
                      The Greedy Side Bet
                    </p>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      Each participating player puts up{' '}
                      <span className="font-bold text-tertiary">$50</span> and designates a single
                      drafted golfer. Lowest cumulative 4-round score wins the entire pot.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-on-surface-variant flex items-center gap-1">
                        <DollarSign className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" /> Total Greedy Purse
                      </span>
                      <p className="text-xl font-black text-tertiary">$150.00</p>
                    </div>
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-on-surface-variant flex items-center gap-1">
                        <Trophy className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" /> Current Leader
                      </span>
                      <p className="text-base font-extrabold text-on-surface">Pat · Scottie Scheffler</p>
                    </div>
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-on-surface-variant flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" /> Payout Status
                      </span>
                      <p className="text-base font-extrabold text-on-surface">In Progress</p>
                    </div>
                  </div>
                </div>
              </div>
            </ComponentSpecimen>

            {/* AdminEventConfigSection & AdminBatchRosterModal */}
            <ComponentSpecimen
              id="admin-config-specimen"
              title="AdminEventConfigSection &amp; AdminBatchRosterModal"
              filePath="src/components/admin/AdminEventConfigSection.tsx · AdminBatchRosterModal.tsx"
              description="Representative admin form and modal patterns rendered in isolated local state (no Firestore writes)."
              controls={
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-tertiary text-on-tertiary hover:bg-tertiary/90 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary"
                >
                  Open Batch Roster Modal
                </button>
              }
            >
              <div className="space-y-3">
                {adminPreviewNotice && (
                  <div
                    role="status"
                    className="p-2.5 rounded-lg bg-tertiary/10 border border-tertiary/30 text-xs font-semibold text-tertiary"
                  >
                    {adminPreviewNotice}
                  </div>
                )}
                <AdminEventConfigSection
                  events={DESIGN_ADMIN_EVENTS}
                  loadingEvents={false}
                  selectedEventId={adminSelectedEventId}
                  activeEventId={DESIGN_ADMIN_EVENTS[0].id}
                  isEventFinalized={adminIsFinalized}
                  savingConfig={false}
                  formDataName={adminEventName}
                  formDataCoursePar={adminCoursePar}
                  formDataEntryFee={adminEntryFee}
                  formDataDayMoneyPool={adminDayMoneyPool}
                  formDataMainPayoutsStr={adminMainPayouts}
                  formDataIsFinalized={adminIsFinalized}
                  onSelectEvent={setAdminSelectedEventId}
                  onChangeName={setAdminEventName}
                  onChangeCoursePar={setAdminCoursePar}
                  onChangeEntryFee={setAdminEntryFee}
                  onChangeDayMoneyPool={setAdminDayMoneyPool}
                  onChangeMainPayoutsStr={setAdminMainPayouts}
                  onChangeIsFinalized={setAdminIsFinalized}
                  onSaveConfig={(e) => {
                    e.preventDefault();
                    setAdminPreviewNotice('Preview only: Save Event Config clicked (no backend write).');
                  }}
                  onSetActive={() =>
                    setAdminPreviewNotice('Preview only: Set Active Event clicked (no backend write).')
                  }
                  onDeleteEvent={() =>
                    setAdminPreviewNotice('Preview only: Delete Event clicked (no backend write).')
                  }
                  onOpenCopyModal={() =>
                    setAdminPreviewNotice('Preview only: Copy Roster modal trigger clicked.')
                  }
                />
              </div>

              <AdminBatchRosterModal
                isOpen={isBatchModalOpen}
                syncing={false}
                batchRosterText={batchModalText}
                onChangeBatchRosterText={setBatchModalText}
                onClose={() => setIsBatchModalOpen(false)}
                onProcessBatchRosters={() => {
                  setIsBatchModalOpen(false);
                  setAdminPreviewNotice('Preview only: Batch Roster import submitted (no backend write).');
                }}
              />
            </ComponentSpecimen>

            {/* Full Admin Component Inventory Table */}
            <div className="overflow-x-auto rounded-2xl border border-outline-variant bg-surface-container-lowest">
              <table className="w-full text-left border-collapse text-xs">
                <caption className="sr-only">
                  Inventory of all 10 admin console components in src/components/admin
                </caption>
                <thead>
                  <tr className="bg-surface-container text-[10px] font-black uppercase tracking-wider text-on-surface-variant border-b border-outline-variant">
                    <th scope="col" className="py-2.5 px-4">Component</th>
                    <th scope="col" className="py-2.5 px-4">File Path</th>
                    <th scope="col" className="py-2.5 px-4">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {ADMIN_COMPONENT_DOCS.map((doc) => (
                    <tr key={doc.name} className="hover:bg-surface-container-low">
                      <td className="py-2.5 px-4 font-bold text-on-surface whitespace-nowrap">
                        {doc.name}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-tertiary whitespace-nowrap">
                        {doc.file}
                      </td>
                      <td className="py-2.5 px-4 text-on-surface-variant">{doc.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 8. Audit Notes */}
          <section id="audit-notes" className="space-y-4 scroll-mt-20">
            <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-tertiary" aria-hidden="true" />
                <h2 className="text-sm font-black uppercase tracking-wider text-on-surface">
                  Design Audit Notes &amp; Meeting Agenda
                </h2>
              </div>
              <Badge variant="success" className="text-[10px] font-extrabold uppercase px-2.5 py-0.5">
                All 5 Resolved
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {AUDIT_NOTES.map((note) => (
                <article
                  key={note.id}
                  className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-black text-on-surface">{note.title}</h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant={note.status === 'Resolved' ? 'success' : 'warning'}
                        className="text-[10px] font-extrabold uppercase px-2 py-0.5"
                      >
                        {note.status}
                      </Badge>
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                          note.severity === 'High'
                            ? 'bg-error/10 text-error border-error/30'
                            : note.severity === 'Medium'
                            ? 'bg-amber-500/15 text-amber-900 border-amber-500/30'
                            : 'bg-surface-container-high text-on-surface-variant border-outline-variant'
                        }`}
                      >
                        {note.severity}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">{note.summary}</p>
                  <p className="text-xs text-on-surface leading-relaxed rounded-lg bg-tertiary/5 border border-tertiary/20 px-2.5 py-2">
                    <span className="font-bold text-tertiary">Resolution:</span> {note.resolution}
                  </p>
                  <p className="text-[11px] font-mono text-tertiary">{note.files}</p>
                </article>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
