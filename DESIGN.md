# Texas-Florida Golf Majors Showdown — Design System (`DESIGN.md`)

> **Status:** Living Specification (v0.2 — Audit Items Resolved)  
> **Live Visual Showcase:** `/design` (unlisted, `noindex`)  
> **Tech Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4 (`@theme`), `lucide-react`

---

## 1. Product Overview & Visual Direction

**Texas-Florida Golf Majors Showdown** is a high-density, real-time golf tournament and pool dashboard tracking PGA Tour majors, participant drafted rosters, 18-hole scorecards, day-money side pools, and wager settlements.

### Aesthetic Principles
- **Sports Broadcast Clarity:** Crisp tabular alignment (`tabular-nums`), compact row density, and instant scannability for scores relative to par.
- **Layered Light Surfaces:** Material-3-inspired surface hierarchy (`surface` -> `surface-container-low` -> `surface-container-lowest`) with subtle hairline outlines (`outline-variant`) rather than heavy drop shadows.
- **Championship Golf Green Accent:** `#006d3a` (`--color-tertiary`) signals active leadership, under-par performance, selection focus, and finalized positive states.
- **Clean Component Headers:** Public dashboard sections use uppercase, tracking-widest/wider headers (`text-sm font-black uppercase tracking-wider`) without decorative icons or cluttering sub-headers.

---

## 2. Color Tokens & Semantics

All semantic design tokens are defined in `src/app/globals.css` under `@theme` (with `:root { color-scheme: light; }`) and exposed as Tailwind v4 utilities (e.g., `bg-surface-container-low`, `text-on-surface`, `border-outline-variant`). `src/app/layout.tsx` enforces a light-only `bg-surface text-on-surface` shell with no `dark` class.

### 2.1 Surface Hierarchy
| Token (`@theme`) | Hex | Tailwind Usage | Role |
| :--- | :--- | :--- | :--- |
| `--color-surface` | `#f7f9fb` | `bg-surface` | Primary page canvas backdrop |
| `--color-surface-bright` | `#f7f9fb` | `bg-surface-bright` | Bright surface alias |
| `--color-surface-dim` | `#d8dadc` | `bg-surface-dim` | Recessed / dimmed surface |
| `--color-surface-container-lowest` | `#ffffff` | `bg-surface-container-lowest` | Elevated cards, inputs, table bodies, sticky header |
| `--color-surface-container-low` | `#f2f4f6` | `bg-surface-container-low` | Section panels, toolbars, empty states |
| `--color-surface-container` | `#eef1f3` | `bg-surface-container` | Table headers, hover rows, admin inputs |
| `--color-surface-container-high` | `#e8eaec` | `bg-surface-container-high` | Pills, skeleton loaders, secondary chips, summary cells |
| `--color-surface-container-highest` | `#e2e4e6` | `bg-surface-container-highest` | `OUT` / `IN` column headers, active hover states |

### 2.2 Text & Outlines
| Token (`@theme`) | Hex | Tailwind Usage | Role |
| :--- | :--- | :--- | :--- |
| `--color-on-surface` | `#000e24` | `text-on-surface` | Primary ink (deep navy) |
| `--color-on-surface-variant` | `#42474e` | `text-on-surface-variant` | Secondary labels, subtitles, table headers, timestamps |
| `--color-outline` | `#72777f` | `border-outline` / `text-outline` | Hover borders, muted uppercase captions |
| `--color-outline-variant` | `#c2c7cf` | `border-outline-variant` | Default card borders, table gridlines (often at `/60` or `/40` opacity) |

### 2.3 Brand & Semantic Roles
| Token (`@theme`) | Hex | On-Color | Hex | Role |
| :--- | :--- | :--- | :--- | :--- |
| `--color-primary` | `#000e24` | `--color-on-primary` | `#ffffff` | Active filter pills, primary dark ink/buttons |
| `--color-primary-container` | `#d6e3ff` | `--color-on-primary-container` | `#001b3e` | `TOT` scorecard summary column, `Final` event badge |
| `--color-secondary` | `#535f70` | `--color-on-secondary` | `#ffffff` | Secondary icons, neutral action text |
| `--color-secondary-container` | `#d7e3f8` | `--color-on-secondary-container` | `#101c2b` | Sign-out button, secondary chips |
| `--color-tertiary` | `#006d3a` | `--color-on-tertiary` | `#ffffff` | **Golf Green:** Under-par scores, `Live` pulse badge, active tabs, selected card rings |
| `--color-error` | `#ba1a1a` | `--color-on-error` | `#ffffff` | Over-par scores, Missed Cut / double-bogey indicators |

### 2.4 Domain-Specific Palette Literals (In-Code Extensions)
Several domain states currently use standard Tailwind palette classes directly instead of `@theme` variables:
- **Standings Rank Badges (`ParticipantStandings.tsx`):**
  - 1st Place: `bg-amber-500 text-amber-950` (Gold)
  - 2nd Place: `bg-slate-300 text-slate-900` (Silver)
  - 3rd Place: `bg-amber-700 text-white` (Bronze)
  - 4th Place: `bg-emerald-600 text-white` (Money Bubble Green)
  - Eliminated (`CUT`): `bg-red-500/10 text-red-500 border-red-500/20`
- **Scorecard Hole Badges (`src/lib/espn/adapter.ts`):**
  - Eagle or better (`diff <= -2`): `bg-amber-500 text-amber-950 border-amber-400`
  - Birdie (`diff === -1`): `bg-tertiary/15 text-tertiary border-tertiary`
  - Par (`diff === 0`): plain text `text-on-surface font-semibold`
  - Bogey (`diff === 1`): `bg-error/10 text-error border-error/30`
  - Double Bogey+ (`diff >= 2`): `bg-error text-on-error border-error`
- **Roster & Status Tags:**
  - `4th · Post-Cut`: `text-purple-400 bg-purple-500/10 border-purple-500/20`
  - `Missed Cut` / `CUT` (`CompetitorRow`, `ParticipantStandings`): `text-red-500 bg-red-500/10 border-red-500/20`
  - `Withdrawn` / `WD` (`CompetitorRow`, `ParticipantStandings`): `text-orange-500 bg-orange-500/10 border-orange-500/20`
  - `Historical Archive` / `Cached` (`page.tsx`, `Header.tsx`): `bg-amber-500/10 border-amber-500/30 text-amber-900`

---

## 3. Typography

- **Primary Font:** `Inter` loaded via `next/font/google` in `src/app/layout.tsx` (`subsets: ['latin']`, `antialiased`).
- **Fallback Stack (`globals.css`):** `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, ...`
- **Numeric Discipline:** Leaderboard rounds, money columns, and net profit/loss use `font-mono tabular-nums` or `tabular-nums` so vertical columns align cleanly.

| Role | Classes | Approximate Size | Usage |
| :--- | :--- | :--- | :--- |
| **App Brand / Page Title** | `text-lg font-bold tracking-tight` | 18px / 700 | `Header` title (`Texas-Florida Golf Majors Showdown`) |
| **Hero Display Title** | `text-2xl sm:text-3xl font-black tracking-tight` | 24–30px / 900 | `/greedy` hero banner headline |
| **Section Heading** | `text-sm font-black uppercase tracking-wider` | 14px / 900 | Watchlist, Scorecard, Standings, Leaderboards, Day Money, Activity Feed |
| **Major Card Heading** | `text-base font-black uppercase tracking-wider` | 16px / 900 | `WagerSettlementLedger` header |
| **Hero Score / Metric** | `text-xl font-black` or `text-2xl font-black` | 20–24px / 900 | Watchlist score-to-par, Greedy purse total |
| **Table Column Header** | `text-[10px] font-black uppercase tracking-wider` | 10px / 900 | `ParticipantStandings`, `WagerSettlementLedger`, Admin tables |
| **Body / Row / Control** | `text-xs` (`font-medium` / `font-semibold` / `font-bold`) | 12px | Golfer rows, select controls, search input, card subtitles |
| **Micro Status / Chip** | `text-[9px]` or `text-[10px]` / `text-[11px]` | 9–11px | `CUT`, `WD`, `4th · Post-Cut`, `Thru`, timestamps, legends |

---

## 4. Spacing, Layout & Elevation

### 4.1 Custom `@theme` Spacing Tokens (`src/app/globals.css`)
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--spacing-page-margin` | `32px` | Desktop horizontal page padding reference |
| `--spacing-gutter` | `24px` | Grid gutter (`gap-6`) |
| `--spacing-stack-sm` | `8px` | Tight vertical spacing (`space-y-2`) |
| `--spacing-stack-md` | `16px` | Standard card/element spacing (`space-y-4`) |
| `--spacing-stack-lg` | `32px` | Major section rhythm (`space-y-8`) |
| `--spacing-section-gap` | `64px` | Macro layout separation |
| `--spacing-card` | `24px` | Card internal padding (`p-card` in `TrackedPlayerHeroGrid`, `DayMoneyWinners`, `LiveActivityFeed`) |

### 4.2 Layout Grids & Containers
- **Main Dashboard (`/`):** `max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-8`
  - Watchlist grid: `grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4`
  - Mid leaderboards: `grid-cols-1 lg:grid-cols-2 gap-6` (`Top10Leaderboard` + `DraftedPlayersLeaderboard`)
  - Day Money grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`
- **Greedy Page (`/greedy`):** `max-w-6xl mx-auto px-4 py-8 space-y-8`
- **Admin Page (`/admin`):** `max-w-7xl` 12-column responsive layout (main column + 4-column `AdminCalendarSidebar`)

### 4.3 Radii & Elevation
- **Radii:**
  - `rounded-lg` (8px): Buttons, inputs, inner table wrappers, Day Money sub-cards, CompetitorRow
  - `rounded-xl` (12px): Primary section containers, hero player cards, KPI cards
  - `rounded-2xl` (16px): Feature banners (`/greedy`), `WagerSettlementLedger`, Admin modals
  - `rounded-full`: Avatars (`GolferHeadshot`), rank circles, status pills, cut-line badges
- **Elevation:**
  - Flat/hairline default: `border border-outline-variant shadow-xs`
  - Interactive selected card: `border-tertiary shadow-md ring-2 ring-tertiary/20` (or `border-amber-500 ring-amber-500/20` for Winner)
  - Sticky header: `bg-surface-container-lowest/90 backdrop-blur-md sticky top-0 z-40`
  - Modals: `bg-black/60 backdrop-blur-xs z-50` + `shadow-2xl`

---

## 5. Routes & Information Architecture

| Route | File | Purpose |
| :--- | :--- | :--- |
| `/` | `src/app/page.tsx` | Live tournament & pool dashboard (Watchlist, Scorecard, Standings, Leaderboards, Day Money, Activity Feed, Settlement Ledger) |
| `/greedy` | `src/app/greedy/page.tsx` | Winner-take-all Greedy Side Bet standings, purse summary, and round breakdown |
| `/admin` | `src/app/admin/page.tsx` | Authenticated admin console for event config, participant rosters, 4th golfer & greedy assignments, player directory, and ESPN inspection |
| `/design` | `src/app/design/page.tsx` | Living design system documentation & interactive component showcase (`noindex`) |

---

## 6. Component Inventory

### 6.0 Shared UI Primitives (`src/components/ui/`)
| Component | File | Purpose & Variants |
| :--- | :--- | :--- |
| `Badge` | `src/components/ui/Badge.tsx` | Standardized pill badge using light-surface tokens with `neutral`, `success`, `warning`, and `error` variants. |
| `ModalShell` | `src/components/ui/ModalShell.tsx` | Accessible `role="dialog" aria-modal="true"` container with backdrop blur, standardized header, and focus-visible close button. |

### 6.1 Public Dashboard Components (`src/components/`)
| Component | File | Purpose & Key Visual States |
| :--- | :--- | :--- |
| `Header` | `src/components/Header.tsx` | Sticky top nav bar with tournament title, formatted dates, Live/Final/Scheduled badge, manual refresh button + relative/clock timestamp, `Cached` stale indicator, `Admin Mode` badge, `/greedy` & `/admin` links, and loading skeleton. |
| `GolferHeadshot` | `src/components/GolferHeadshot.tsx` | Circular player portrait (`size` prop, default `40px`) with multi-stage CDN fallback and a light-surface (`bg-surface-container-high` / `text-tertiary`) 2-letter initials fallback circle. |
| `CompetitorRow` | `src/components/CompetitorRow.tsx` | Compact interactive `<button type="button">` leaderboard row: rank circle, 36px headshot, player name, `Drafted by` / `4th · Post-Cut` / `Missed Cut` / `Withdrawn` badges, `Thru` label, and right-aligned score-to-par. Supports `aria-pressed`, selected ring, and inactive opacity. |
| `TrackedPlayerHeroGrid` | `src/components/TrackedPlayerHeroGrid.tsx` | 1-to-4-column hero grid of `<button type="button">` cards (`aria-pressed`) for Top View (1st–4th) or a participant's drafted roster. Shows position pill, Winner/Cut/WD badge, 48px headshot with country flag overlay, thru status, and score. Includes empty state. |
| `ScorecardMatrix` | `src/components/ScorecardMatrix.tsx` | Collapsible (`localStorage`) 18-hole scorecard table with round selector tabs (`R1`–`R4`), upcoming scheduled round tee-time pill (`R2 · 12:25 PM ET`), `PAR` & `SCORE` rows, locked `OUT` / `IN` / `TOT` summary columns, unplayed `-` cells, aligned score badge fallback colors, background-fetch progress bar, legend footer, loading skeleton, and unavailable state. |
| `ParticipantStandings` | `src/components/ParticipantStandings.tsx` | Pool leaderboard table with rank badges (1st Gold, 2nd Silver, 3rd Bronze, 4th Green), participant name + finalized prize payout, multi-line drafted golfers with round-by-round strings & `4th`/`CUT`/`WD` tags, R1–R4 team daily scores, cumulative total, and `36-Hole Cut` divider. Includes loading & empty states. |
| `Top10Leaderboard` | `src/components/Top10Leaderboard.tsx` | Scrollable (`max-h-[520px]`) card rendering all field leaders tied at T10 or better via `CompetitorRow`, plus empty/loading fallback. |
| `DraftedPlayersLeaderboard` | `src/components/DraftedPlayersLeaderboard.tsx` | Scrollable card rendering drafted golfers currently outside the Top 10, tagging 4th post-cut slots, plus empty state when all drafted golfers are Top 10. |
| `FullFieldLeaderboard` | `src/components/FullFieldLeaderboard.tsx` | Searchable full PGA field list using `useDeferredValue`, `content-visibility: auto` row optimization, active field list, `Projected Cut Line` (`<Badge variant="error">`) divider, and cut/WD field list. |
| `DayMoneyWinners` | `src/components/DayMoneyWinners.tsx` | 4-card grid (Day 1–Day 4) displaying daily low score badge, winner/co-leader cards with hole progress, tie-split payout amounts (suppressed as `—` until round completion), pending state, empty-roster state (`participantsCount === 0`), and loading skeleton. |
| `LiveActivityFeed` | `src/components/LiveActivityFeed.tsx` | Filterable highlight feed (`All`, `Day Money`, `Drafted Leaders`, `Eagles`) with item counts, timestamp chips, `Show All` expansion (default 3 items), loading skeleton, and dashed empty state. |
| `WagerSettlementLedger` | `src/components/WagerSettlementLedger.tsx` | Collapsible financial ledger (auto-collapsed until `isFinalized: true`) with native `<button type="button">` header (`aria-expanded`), 4 KPI summary cards, per-participant settlement table (`Entry Fee`, `Main Prize`, `Day Money`, `Total Earnings`, `Net Profit / Loss`), and suppression notice `<Badge>`. |

### 6.2 Admin Components (`src/components/admin/`)
| Component | File | Purpose |
| :--- | :--- | :--- |
| `AdminEventConfigSection` | `src/components/admin/AdminEventConfigSection.tsx` | Event dropdown, course par, entry fee, day money pool, main payouts CSV, `isFinalized` toggle, Active Event badge, and Save/Set Active/Delete/Copy triggers. |
| `AdminRosterSyncOperations` | `src/components/admin/AdminRosterSyncOperations.tsx` | Quick-action toolbar for Batch Paste, Copy Roster, Seed Default Names, Auto-Assign, Reset Rosters, Refresh ESPN Scores, and Directory Repair. |
| `AdminParticipantRosterTable` | `src/components/admin/AdminParticipantRosterTable.tsx` | Add/edit participant form (3 golfer dropdowns + comma-delimited input + Greedy checkbox/picker) and roster table with payment status toggles. |
| `AdminFourthGolferManager` | `src/components/admin/AdminFourthGolferManager.tsx` | Post-cut 4th golfer replacement selector filtering undrafted field players. |
| `AdminGreedyManager` | `src/components/admin/AdminGreedyManager.tsx` | Assignment table mapping Greedy Side-Bet participants to their designated golfer. |
| `AdminPlayerDirectoryTools` | `src/components/admin/AdminPlayerDirectoryTools.tsx` | Firestore player catalog import/repair/clear controls and custom golfer entry form. |
| `AdminLeaderboardInspector` | `src/components/admin/AdminLeaderboardInspector.tsx` | Searchable raw ESPN competitor inspector table showing R1–R4 round scores and status. |
| `AdminCalendarSidebar` | `src/components/admin/AdminCalendarSidebar.tsx` | Sticky right sidebar (`lg:col-span-4`) listing PGA Tour calendar events with active star indicator. |
| `AdminBatchRosterModal` | `src/components/admin/AdminBatchRosterModal.tsx` | Modal dialog (`z-50`, `backdrop-blur-xs`) for pasting `Name: Golfer 1, Golfer 2, Golfer 3` rosters in bulk. |
| `AdminCopyRosterModal` | `src/components/admin/AdminCopyRosterModal.tsx` | Modal dialog for cloning participant rosters from a previous tournament event. |

---

## 7. Interaction & Accessibility Conventions

- **Global Player Selection Sync:** Clicking any golfer card in `TrackedPlayerHeroGrid`, row in `Top10Leaderboard` / `DraftedPlayersLeaderboard` / `FullFieldLeaderboard`, or golfer line in `ParticipantStandings` updates `selectedPlayerId` and drives `ScorecardMatrix` in-place.
- **Persistent Collapse State:** Watchlist (`mp_watchlist_collapsed`) and Scorecard (`mp_scorecard_collapsed`) collapse states persist in `localStorage` and hydrate client-side after mount to prevent SSR mismatches.
- **Performance Guards:** `FullFieldLeaderboard` wraps rows with `contentVisibility: 'auto'` and `containIntrinsicSize: 'auto 54px'`, and `CompetitorRow` is wrapped in `React.memo`.
- **Search Engine Indexing:** `/design` sets `robots: { index: false, follow: false }` via Next.js Metadata.

---

## 8. Design Audit Notes (5 Baseline Items Resolved)

All 5 baseline design audit items have been resolved on `main`:

1. **[Resolved] Light-Only Root & `color-scheme: light`:** Removed `className="dark"` and `bg-slate-950 text-slate-100` from `src/app/layout.tsx` (now `bg-surface text-on-surface`), declared `color-scheme: light;` on `:root` in `src/app/globals.css`, and stripped stray `dark:*` classes in `src/app/page.tsx`, `src/components/Header.tsx`, and `src/components/WagerSettlementLedger.tsx`.
2. **[Resolved] Light-Surface `GolferHeadshot` Fallback:** Updated `src/components/GolferHeadshot.tsx` wrapper and initials circle from dark slate (`bg-slate-800 border-slate-700 text-emerald-400`) to light surface tokens (`bg-surface-container-high border-outline-variant text-tertiary`).
3. **[Resolved] Aligned `ScorecardMatrix` Fallback Badges:** Updated `ScorecardMatrix.renderScoreBadge` fallback colors (used when `badgeClass` is omitted) to match `EspnTournamentAdapter` and the footer legend (Birdie = green `text-tertiary`, Bogey = light red `bg-error/10 text-error`, Double+ = solid red `bg-error text-on-error`, Eagle = gold `bg-amber-500 text-amber-950`).
4. **[Resolved] Shared UI Primitives (`src/components/ui/`):** Added `Badge.tsx`, `ModalShell.tsx`, and `index.ts`; adopted `Badge` in `FullFieldLeaderboard.tsx` and `WagerSettlementLedger.tsx` and `ModalShell` in `AdminBatchRosterModal.tsx`.
5. **[Resolved] Copy, Iconography & Button Semantics:** Fixed `"Project Cut Line"` -> `"Projected Cut Line"` in `FullFieldLeaderboard.tsx`; replaced the clipboard emoji with `<ClipboardList />` in `AdminBatchRosterModal.tsx`; converted clickable `<div>` rows/cards/headers in `CompetitorRow.tsx`, `TrackedPlayerHeroGrid.tsx`, and `WagerSettlementLedger.tsx` to native `<button type="button">` with `aria-pressed`/`aria-expanded` and `focus-visible` rings.
