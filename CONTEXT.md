# Texas-Florida Golf Majors Showdown - Domain Glossary

## Contest & Leaderboard Terms

### Participant Views & Watchlists
- **Top View**: The default hero watchlist view on the dashboard displaying the 1st through 4th field leaders in the live tournament leaderboard.
- **Participant Roster Watchlist**: A participant-specific hero view displaying the drafted golfers assigned to a selected contest participant.
- **Participant View Selector**: Top-level selector allowing users to switch between the default Top View and individual participant roster watchlists.
- **Overall Standings**: The primary contest leaderboard ranking pool participants by their cumulative team daily scores (best drafted golfer scores per round), displaying rank badges (1st–4th), prize payouts, per-round totals, and a 36-hole cut divider.
- **Top 10 Tournament Leaders**: Live PGA tournament field leaders, including all competitors tied at position T10 or higher.
- **Other Drafted Golfers**: In-field drafted pool golfers who are currently competing outside the top 10 positions.
- **Full PGA Field**: Comprehensive tournament field leaderboard with player search and a project cut line divider.
- **Golfer Profile Evaluator**: Pure domain evaluation seam that resolves golfer identity, name normalization, participant drafting ownership, and 2-stage headshot URL fallbacks into a synchronous Golfer Profile.
- **Field Leaderboard Evaluator**: Pure domain evaluation seam that composes with the Golfer Profile Evaluator to categorize competitors into Top 10 leaders (including ties), other drafted golfers, active field, and cut field lists, while computing search query filtering and formatted rank badges in a single pass.
- **ESPN Tournament Adapter**: Unified deep adapter that encapsulates raw ESPN scoreboard parsing, active event resolution, context-aware 36-hole cut detection (respecting per-event cut settings, an empty-status guard for unstarted Round 3 leaders, and DQ alongside CUT/WD), multi-course par resolution, 2-stage CDN headshot fallbacks, and pre-indexed O(1) competitor lookups into a single snapshot pipeline.
- **Normalized Competitor Snapshot**: Pre-evaluated competitor model with embedded status metadata (`isCut`, `isWD`, `isDQ`, `isWinner`, `isPlayoff`, `statusBadge`), pre-computed scores to par, formatted thru displays, and resolved multi-stage headshots.
- **Normalized Player Summary Snapshot**: Structured 18-hole scorecard view model with pre-calculated front/back/total pars, stroke totals, hole relative scores, and badge classifications.
- **Tournament State Context**: Dedicated provider managing ESPN scoreboard events, selected event resolution, normalized tournament snapshots via `EspnTournamentAdapter`, and historical archive overrides.
- **Contest State Context**: Dedicated provider managing Firestore pool subscriptions (`participants`, `contestConfig`, and player directory maps).
- **Live Sync Context**: Dedicated provider managing background polling timers, network refresh status flags (`isRefreshing`, `isStaleData`, `lastRefreshedAt`), and instant cache-bust triggers.
- **Event State Context Provider (Compatibility Facade)**: Unified provider composing Tournament, Contest, and Live Sync contexts, exposing `useEventContext()` to ensure backward compatibility across admin routes.
- **Adaptive Leaderboard Poller**: Dynamic polling mechanism within the Live Sync Context that switches between rapid refresh (30–45 seconds) during live tournament play and relaxed polling (5 minutes) for scheduled or completed tournaments, with tab-refocus cooldowns (15 seconds live / 60 seconds scheduled or completed).
- **Instant Cache-Bust Refresh**: On-demand manual refresh action guarded by a 10-second per-key server cooldown and request coalescing that bypasses edge caches to refresh the leaderboard and active golfer scorecard once without busting course-hole par caches.
- **ESPN Proxy Orchestrator**: Shared server-side proxy module (`proxyEspnEndpoint`) enforcing ADR-0005 parameter validation, 8-second upstream timeouts, normal and forced in-flight request coalescing, bounded LRU snapshot fallback, and shared event-level course-par caching across all `/api/espn/*` route handlers.
- **Player Summary Store**: Deep client store module (`createPlayerSummaryStore`) encapsulating bounded LRU caching, fingerprint-driven freshness (120s idle live / 300s completed or relaxed), symmetric waiter-counted in-flight coalescing, and bounded `Watchlist Scorecard Pre-fetch`.
- **Watchlist Scorecard Pre-fetch**: Bounded background warming of Normalized Player Summary Snapshot entries for the visible Hero Watchlist (up to 4 golfers, max 3 concurrent) to enable instant card switching.
- **Scoreboard Local Cache**: Client-side storage layer in `localStorage` persisting the latest scoreboard event list and active event ID across page reloads to enable zero-latency cold-start bootstrapping.


### Scoring & Financial Terms
- **Daily Score**: Sum of the top drafted golfer stroke scores for a participant in a single round.
- **Day Money**: Side pool prize awarded per round to the participant holding the lowest drafted golfer round score.
- **Wager Settlement Ledger**: Payout breakdown tracking entry fees collected, main prize distributions, day money earnings, and net balance settlements. Payout projections are strictly suppressed until event finalization (`isFinalized: true`), rendering entry fees while displaying "-" for unearned payout columns in a collapsible section.


### Live Activity Feed & Event Highlights
- **Live Activity Feed**: A strictly event-isolated highlight feed displaying top relevant items (default max 3) for the currently selected tournament.
- **Round-End Day Money Winner Event**: Activity item generated at round completion identifying pool participant(s) earning day money for the lowest team score in that round.
- **Round-End Drafted PGA Leader Event**: Activity item generated at the end of any round when a drafted PGA golfer holds rank 1 or co-leads (T1) on the PGA tournament leaderboard.
- **Drafted Player Eagle Event**: Activity item generated when a drafted PGA golfer scores an eagle or better (hole score of -2 or lower relative to hole par).

## Design & UI Theme System

### Surface Hierarchy
The layered surface structure establishing visual depth and theme consistency:
- **Surface**: Primary application page backdrop (`#f7f9fb`).
- **Surface Container (Lowest / Low / High)**: Soft grey and white containers (`#ffffff` / `#f2f4f6` / `#e8eaec`) establishing container hierarchy for tables, scorecards, and cards.
- **Primary Accent / Golf Green**: Reserved for under-par scores (`-5`, birdies, eagles), active leader indicators, and primary interactive elements.
- **Error Color**: Warning red (`#ba1a1a`) used for over-par score indicators (`+3`) and missed-cut dividers.

### Rank Badging & Clean Header System
- **Rank Badges**: High-contrast, solid badge styling for top positions (1st Gold, 2nd Silver, 3rd Bronze, 4th Green).
- **Clean Component Headers**: Uppercase, icon-free section headers without sub-header text for a crisp presentation.
- **Global Player Selection Sync**: Selecting any golfer updates the global player state, updating visual selection highlights across components. Scorecard Matrix updates in-place seamlessly using synchronous competitor fallback data and client-side summary caching, eliminating component unmounting, layout shifting, or skeleton flashes when switching watchlist player cards.
- **Fixed 18-Hole Scorecard Matrix**: Scorecard view mapping all 18 holes (1–9 front nine and 10–18 back nine), locking `OUT`, `IN`, and `TOT` summary columns to their table headers with unplayed holes rendering as `-`.
