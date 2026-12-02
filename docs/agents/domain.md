# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root, or
- **`CONTEXT-MAP.md`** at the repo root if it exists — it points at one `CONTEXT.md` per context. Read each one relevant to the topic.
- **`docs/adr/`** — read ADRs that touch the area you're about to work in. In multi-context repos, also check `src/<context>/docs/adr/` for context-scoped decisions.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo (most repos):

```
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Multi-context repo (presence of `CONTEXT-MAP.md` at the root):

```
/
├── CONTEXT-MAP.md
├── docs/adr/                          ← system-wide decisions
└── src/
    ├── ordering/
    │   ├── CONTEXT.md
    │   └── docs/adr/                  ← context-specific decisions
    └── billing/
        ├── CONTEXT.md
        └── docs/adr/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_

## Architecture Seam Map

Primary public seams and their owning test suites (use this to spot shared-file contention before parallelizing tickets):

| Seam | Entry Point | Owning Tests | Contention Note |
| :--- | :--- | :--- | :--- |
| **ESPN Proxy Routes** | `src/app/api/espn/{scoreboard,leaderboard,playersummary}/route.ts`, `proxyUtils.ts`, `serverCache.ts` | `src/app/api/espn/**/__tests__/` | Shared `proxyUtils.ts` & `serverCache.ts` |
| **ESPN Tournament Adapter** | `src/lib/espn/adapter.ts` via `@/lib/espn` (ADR-0002) | `src/lib/espn/__tests__/` | Keep `eventHelpers.ts` internal |
| **Domain Contexts & Polling** | `src/context/{Tournament,Contest,LiveSync,Event}Context.tsx`, `src/hooks/use{PlayerSummary,LeaderboardPolling}.ts` | `src/context/__tests__/`, `src/hooks/__tests__/` | **High contention**: sequence tickets touching `TournamentContext`/`EventContext` |
| **Firestore Rules & Auth** | `firestore.rules`, `src/context/AuthContext.tsx`, `src/components/admin/AdminAuthGate.tsx` | `src/lib/firebase/__tests__/firestoreRules.test.ts` (`npm run test:rules`) | Rules edits require `firestore-rules-author` |
