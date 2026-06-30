---
priority: P1
epic: validation
tags: [analytics, gameplay, dx]
size: M
status: ready
---

# agent-balance-review-loop — Agent-readable balance analysis from telemetry

## Problem

Once battle telemetry exists, the next risk is process drift: an agent may
answer balance questions from vibes, raw NDJSON snippets or a one-off query
instead of a repeatable report. Balance changes need a chain:

```text
player claim -> query/report -> interpretation -> proposed data fix ->
regression anchor -> sprint/design update
```

Without that chain, "Chapter 2 is too easy" can become arbitrary stat buffs or
a second simulation harness that disagrees with the real player sessions.

## Goal

Create the first agent balance review workflow over telemetry data. The agent
should be able to answer a focused question, cite the metrics it used, and
propose a scoped balance/design follow-up with tests.

Example target question:

> "Во второй части враги недостаточно сложные. Проверь по базе и предложи фикс."

Success: the agent can run/read a canonical report for Chapter 2, identify
levels with too-high win rate / too-short duration / too-high remaining HP /
low manual-input pressure, and produce a concrete recommendation that points to
the relevant level/content owner and required regression anchors.

## Report Contract

Add a report script or documented SQL view that supports:

```bash
node server/battle-report.mjs --chapter 2
node server/battle-report.mjs --level 8 --cohort full-roster
node server/battle-report.mjs --since 2026-06-28 --story-only
```

Default columns:

| Column | Meaning |
|--------|---------|
| `levelId` / `nodeId` | story content under review |
| `attempts` | completed story battles |
| `uniquePlayers` | distinct `anonId` count |
| `winRate` | victories / attempts |
| `medianDurationSec` | fight length pressure |
| `medianPartyHpPct` | survival margin |
| `manualInputRate` | share of fights with manual input |
| `autoWinRate` | share of wins without manual input |
| `retryRate` | repeated attempts after defeat |
| `dominantPartyShape` | compact party/progression cohort summary |
| `notes` | generated flags: `too_easy`, `wall`, `low_sample`, `skip_noise` |

## Interpretation Rules

These are review heuristics, not hard product truth:

- Flag **too easy** when a story level has enough samples and combines high
  `winRate`, short median duration, high remaining HP and high `autoWinRate`.
- Flag **wall** when win rate is low, retry rate is high and defeats cluster
  before the player can reasonably unlock the counter-tool.
- Treat low sample sizes as "needs dogfood/playtest", not as proof.
- Cross-check with qualitative feedback and playtests before a broad rebalance.
- A recommended fix should prefer level/content data before combat formula
  changes.

## Agent Workflow

1. Restate the player claim as a falsifiable question.
2. Run or read the canonical report for the relevant chapter/level/cohort.
3. Summarize evidence in aggregate; do not expose individual player timelines.
4. Name the likely content owner: level composition, enemy stats, rewards,
   progression pacing, script unlock, or UI/readability.
5. Propose a narrow fix and the regression anchor needed before implementation.
6. If the fix is accepted, route it into `docs/active-sprint.md` or the
   relevant design-doc/backlog entry; do not silently edit balance numbers.

## Архитектурный план

- **Affected systems:** `server/battle-report.mjs` or equivalent report entry,
  telemetry store from `battle-telemetry-ledger`, `docs/design/backlog/balance-pass.md`,
  Chapter 2 balance docs/tests, `docs/agent-workflow.md` if the process becomes
  part of normal sprint intake, and future balance regression fixtures.
- **Boundaries:** the report reads persisted telemetry only. It does not run the
  game, mutate saves, contact production services by default or infer private
  player identity. Balance recommendations are docs/planning output until a
  separate dev sprint changes content data.
- **New/shared modules:** prefer a single report helper that can be reused by
  CLI and tests. If SQL grows, keep named views/queries near the server report,
  not in gameplay code.
- **Sequence:** first add fixture-backed report output; then document the agent
  review prompt/process; then connect findings to `balance-pass` and targeted
  Chapter balance docs. Only after that should a dev sprint apply numeric or
  encounter changes.
- **Parallelizable:** report formatting and docs workflow can run in parallel
  once telemetry store schema is stable. Do not parallelize balance tuning with
  report schema churn.
- **Do not:** do not let the agent make autonomous production balance changes,
  do not optimize around one player's single run, do not expose raw feedback
  text or individual timelines in default reports, do not replace human
  playtest judgment on fun/feel with metrics.
- **Tuning/feel guardrails:** metrics can identify pressure, triviality and
  walls; they cannot prove fun. Every recommendation must include the player
  experience it is trying to create and one manual dogfood/playtest check.
- **Documentation:** update `balance-pass` to reference telemetry reports as the
  real-session complement to deterministic sandbox/headless checks. The Sprint
  76 report entry is `server/battle-report.mjs`; Sprint 77 adds the prompt and
  workflow wrapper around it.
- **Architecture tests/guardrails:** fixture tests for report classification,
  low-sample handling, story-only filtering, sandbox/endless exclusion, cohort
  grouping and stable machine-readable output for agents.

## Test Cases

- [ ] Fixture with high Chapter 2 win rate, short duration and high HP produces
      `too_easy` flags.
- [ ] Fixture with low samples produces `low_sample`, not `too_easy`.
- [ ] Sandbox/endless fights do not affect default story balance report.
- [ ] Agent review template produces evidence, owner, recommendation and
      regression-anchor sections.
- [ ] A proposed balance follow-up points to `balance-pass` or a targeted
      chapter design-doc instead of changing combat formulas by default.
