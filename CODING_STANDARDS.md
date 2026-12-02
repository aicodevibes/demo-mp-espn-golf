# Coding Standards

Review guidelines for changes in this repository. Read during code review alongside `CONTEXT.md` and `docs/adr/`. Mechanical rules enforced by `tsc` and `eslint.config.mjs` (ADR-0002 `eventHelpers` boundary, client `firebase-admin` ban, TypeScript strictness) are checked by `npm run check` and omitted here.

## Contest Configuration Propagation

- Any new field on `ContestConfig` (e.g., `hasCut`, `coursePar`) must trace end-to-end across all five layers: Admin Event Config UI, `firestore.rules` schema validator, `EventContext` / `TournamentContext`, `EspnTournamentAdapter` (`normalizeTournamentSnapshot`), and `contestEngine` / `scoring`.
- Prefer passing a cohesive options object rather than expanding positional parameter lists across `contestEngine`, `scoring`, and `EspnTournamentAdapter`.

## Client and Rules Auth Parity

- Client admin checks (`AuthContext` and `<AdminAuthGate>`) must mirror `firestore.rules` (`emailVerified === true` and allowlisted admin email) so UI never unlocks controls that Firestore denies.
- Every `/admin/**` route must wrap its view in `<AdminAuthGate>` instead of duplicating sign-in or access-denied JSX.
- Public leaderboard polling and viewer interactions must perform zero Firestore writes; `/players` sync stays strictly an explicit admin operation.

## ESPN Proxy Contract

- Every `/api/espn/*` route handler must share `proxyUtils` parameter validation (`400` on invalid input), `URL`/`URLSearchParams` construction, `AbortSignal.timeout`, bounded LRU `serverCache` with explicit staleness caps, and `executeWithForceCooldown` coalescing.
- Keep query parameters strictly validated and preserve fixed course-hole caching on `force=true`; add new query parameters only when specified in `docs/espnapi.md`.

## Test Seam Discipline

- Write tests against the pre-agreed public seams in `docs/agents/domain.md` (proxy route `GET`, `EspnTournamentAdapter`, context/hook boundaries, Firestore emulator rules) and verify observable behavior rather than private helpers.
