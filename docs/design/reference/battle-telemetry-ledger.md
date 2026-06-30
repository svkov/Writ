---
priority: P1
epic: validation
tags: [analytics, backend, combat, progression, dx]
size: L
status: done
---

# battle-telemetry-ledger — Battle/progression facts for balance analysis

## Problem

Existing analytics answers the launch funnel: opened the game, opened editor,
first auto-win, Chapter 1 complete. It does not answer balance questions like:

- "Is Chapter 2 too easy on a full roster?"
- "Which levels are won without manual input?"
- "Do players win with most party HP remaining?"
- "Which upgrades/scripts did the player have when the fight became trivial?"

Manual playtest notes can point at a problem, but the agent cannot verify the
claim against real sessions because completed battles and progression choices
are not stored as queryable facts.

## Goal

Add an append-only telemetry ledger for completed battles and progression
snapshots, reusing current private analytics infrastructure. The output should
be good enough for offline reports and agent review without introducing
accounts, cloud saves, third-party analytics SDKs or server-side simulation.

Success: after dogfooding or a small external run, we can query by chapter,
level and player cohort and see attempts, win rate, median duration, remaining
party HP, manual-input rate, auto-win rate and the relevant progression/script
context.

## Data Contract

### `battle_completed`

Emitted once when a real player-facing battle finishes. Source of truth is
`BattleSummary`; analytics does not recompute combat outcome.

| Field | Source | Notes |
|-------|--------|-------|
| `type` | constant | `battle_completed` |
| `anonId`, `sessionId`, `ts`, `version` | analytics client | `sessionId` is per page/game session, not identity |
| `runMode`, `levelId`, `nodeId`, `battleLabel` | `BattleSummary` | story/sandbox/endless supported, but reports can filter |
| `outcome`, `elapsedSec`, `skipped` | `BattleSummary` | skip/sandbox excluded from default balance reports |
| `partyHpCurrent`, `partyHpMax`, `partyHpPct` | `BattleSummary.partyHp` | aggregate only, no full profile dump |
| `manualInputUsed`, `wonWithoutInput` | `BattleSummary` | core signal for automation difficulty |
| `objectiveStatuses` | `BattleSummary.objectives` | ids + status only |
| `entityStats` | `BattleSummary.entityStats` | aggregate damage/heal/taken/action counters; redact transient ECS ids if needed |
| `combatTraceSummary` | derived from traces | totals/flags only; do not send full per-hit trace by default |
| `partySnapshot` | Progression/Profile adapter | hero ids, levels, branch depth summary, owned recruit ids |
| `scriptSnapshot` | Automation adapter | active preset hash + compact rule counts/features, not raw visible copy |

### `progression_changed`

Emitted after durable progression changes that can explain later battle
results: level-up, skill-node unlock, recruit purchase, equipment change,
branch ascension. Keep this compact and append-only.

### Privacy And Size

- No names, email, account ids, chat text or raw player-facing feedback text in
  battle telemetry.
- Use `anonId` for joining funnel/feedback/battle facts, but reports aggregate
  by cohort and level.
- Keep `POST /e` small enough for current receiver limits or explicitly raise
  the analytics event limit with tests. Large replay logs stay out of telemetry.
- `localStorage.__noTrack` disables these events together with funnel events.

## Sprint Split

- **Sprint 75 — Capture contract (done):** client types, `sessionId`, `battle_completed`
  from `BattleSummary`, compact progression/script adapters, current NDJSON
  receiver accepts typed analytics records.
- **Sprint 76 — Queryable store/report (done):** read the existing append-only
  NDJSON event store directly, add `server/battle-report.mjs` with
  chapter/level/cohort metrics, keep existing funnel report green.

## Sprint 75 delivery status

- [x] Added `src/analytics/battleTelemetry.ts` as the pure
  `BattleSummary -> battle_completed` serializer.
- [x] Added repeatable `AnalyticsClient.trackBattleCompleted()` with
  `anonId`, per-page `sessionId`, `ts` and `version`; funnel events remain
  session-deduped.
- [x] Added compact owner snapshots:
  `Roster.getPartyTelemetrySnapshot()` for participants/recruits/branch depth
  and `ScriptLibrary.getScriptTelemetrySnapshot()` for hashed preset/script
  structure and feature counts.
- [x] Wired victory/defeat result paths through telemetry without blocking
  rewards, replay, first-auto-win or post-battle flow.
- [x] Added server-side `/e` validation for typed funnel and
  `battle_completed` records, including malformed/oversized rejection.
- [x] Kept raw replay traces, runtime entity ids, display names, preset names,
  rule ids and raw feedback text out of battle telemetry.

## Sprint 76 delivery status

- [x] Added `server/battle-report.mjs` as the canonical offline balance report
  over persisted `battle_completed` records in `server/data/events.ndjson`.
- [x] Added filters for chapter, level, cohort, date, story-only/all-runs and
  skipped-battle inclusion, plus table and JSON output modes for agent use.
- [x] Added report rows for attempts, unique players, win rate, median duration,
  remaining HP, manual-input rate, auto-win rate, retry rate, dominant party
  shape and generated notes.
- [x] Added fixture coverage for `too_easy`, `wall`, `low_sample`, `skip_noise`,
  story-only filtering, full-roster cohort and CLI argument parsing.
- [x] Kept report work read-only and out of combat/runtime ownership: no balance
  numbers, saves, progression trees or formulas change in this sprint.
- [x] Deferred separate `progression_changed` events until a report question
  proves that battle snapshots are insufficient; current Chapter 2 reports use
  compact party/script snapshots attached to `battle_completed`.

## Архитектурный план

- **Affected systems:** `src/analytics/track.ts`, `src/analytics/funnelHooks.ts`
  only if a shared event type is needed, `src/core/battleSummary.ts`,
  result wiring in `src/core/levelManager.ts`, Progression/Profile adapters near
  `src/core/roster.ts` / `src/core/skillTree.ts`, Automation adapters near
  `src/core/scriptLibrary.ts` / `src/core/scriptEngine.ts`, `server/receiver.mjs`,
  new server-side ingest/report scripts, analytics tests and targeted result
  flow tests.
- **Boundaries:** Combat Runtime owns completed-battle facts through
  `BattleSummary`. Analytics may serialize a compact record, but it must not
  call `battleSystem`, `combatStats` or replay internals directly. Progression
  and Automation expose small read-only snapshot adapters; analytics does not
  own skill-tree, script or save schemas.
- **New/shared modules:** prefer `src/analytics/battleTelemetry.ts` for pure
  payload builders and redaction helpers. If progression/script snapshots need
  reusable logic, place it near the owner domain and export a narrow read-only
  function. On the server, prefer `server/telemetry-store.mjs` or a tiny helper
  rather than folding SQL into `receiver.mjs`.
- **Sequence:** add payload types and unit tests first; build a fixture
  `BattleSummary -> battle_completed` serializer; wire victory/defeat result
  flow; add progression/script snapshot adapters; extend receiver validation;
  then add SQLite ingest/report in Sprint 76. Do not start SQL/report work until
  capture format is stable.
- **Parallelizable:** client payload builder and server ingest prototype can be
  sketched in parallel after the event schema is fixed. Result-flow wiring,
  progression snapshot and script snapshot should be sequential because they
  touch `levelManager`, profile state and script ownership.
- **Do not:** do not introduce accounts/auth/cloud save, do not send full replay
  logs, do not store raw feedback messages in battle telemetry, do not recompute
  battle outcome in analytics, do not make analytics required for battle
  completion, do not change combat balance as part of telemetry capture.
- **Tuning/feel guardrails:** telemetry must be invisible to the player and must
  not affect frame timing, post-battle rewards or first-auto-win logic. Missing
  or failed telemetry delivery is a data-quality issue, not a gameplay blocker.
- **Documentation:** update `docs/ARCHITECTURE.md` if new public analytics or
  server helper modules are added. Keep `analytics-funnel` and
  `feedback-server` reference docs linked as prior infrastructure. Update
  `docs/architecture/decision-log.md` with the invariant that analytics consumes
  `BattleSummary` and owner snapshots instead of reading runtime singletons.
- **Architecture tests/guardrails:** unit tests for payload shape/redaction,
  `__noTrack` behavior, buffer/retry with the new event size, duplicate finish
  prevention, receiver validation and report fixtures for win rate / duration /
  HP / manual-input metrics. Existing funnel and feedback tests must remain
  green.

## Test Cases

- [x] Sprint 75: Story victory emits exactly one `battle_completed` with `outcome=victory`,
      `levelId`, `elapsedSec`, HP aggregate and `wonWithoutInput`.
- [x] Sprint 75: Story defeat emits exactly one `battle_completed` with `outcome=defeat`
      and no reward/progression mutation inside analytics.
- [x] Sprint 76: Sandbox/endless events are tagged by `runMode` and excluded
      from default story balance reports.
- [x] Sprint 75: `__noTrack` prevents `battle_completed` from leaving the
      client.
- [x] Sprint 75: Receiver rejects malformed or oversized telemetry without breaking
      existing `/e` funnel events.
- [x] Sprint 76: `progression_changed` is emitted for durable progression
      changes or explicitly deferred if `battle_completed` snapshots cover the
      first report questions.
- [x] Sprint 76: Direct NDJSON report output can show Chapter 2 level attempts, win rate, median
      duration, remaining HP and manual-input rate from fixture data.
