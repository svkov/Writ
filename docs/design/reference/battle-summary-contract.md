---
priority: P1
tags: [architecture, combat, rewards, ui]
size: L
status: done
---

# battle-summary-contract — D5b BattleSummary contract

## Контекст

D5a добавил `DamageCalculationTrace` и сделал damage/heal calculations
объяснимыми без изменения боя, replay schema, rewards или result flow.
Следующий риск — result payload после боя всё ещё собирается из нескольких
мест: `battleSystem.getBattleResultFlags()`, `combatStats.getStates()`,
`combatStats.getEntityBattleStats()`, `levelManager.getPartyHpSummary()`,
локальных `levelManager` context fields и replay finish labels.

Без единого payload-а Rewards/Post-Battle, replay, analytics и result UI могут
начать восстанавливать deaths, objective status, manual-input flags или combat
stats по разным источникам.

## Цель

Ввести `BattleSummary` как immutable Combat Runtime output для downstream
потребителей. D5b должен убрать scattered result facts из post-battle/replay
entrypoints, но не менять reward math, reward amounts, replay event schema,
level definitions или текущее поведение result UI.

Success: после D5b result/rewards/replay entrypoints получают один snapshot
итога боя, а Rewards/Post-Battle остаётся владельцем reward plan/math и
использует `BattleSummary` только как вход.

Исход: сработало. Добавлен `src/core/battleSummary.ts` с immutable
`BattleSummary` contract, clone/freeze helper path и runtime adapter поверх
`battleSystem`/`combatStats`/D5a traces. `levelManager` production victory,
story defeat and endless defeat result flows сначала строят summary snapshot,
затем собирают существующие overlay/reward/replay payloads из summary +
level/reward/profile data. Reward amounts, reward definitions, loot policy,
replay event schema and result UI contract не менялись.

## Решение

- Добавить typed `BattleSummary` contract рядом с Combat Runtime.
- Собрать summary на завершении боя из уже существующих источников Combat
  Runtime: battle outcome, elapsed time, battle result flags, objective
  statuses, entity battle stats, party HP snapshot and D5a calculation traces
  or trace-derived facts needed for guardrails.
- Перевести `levelManager` result flow на summary input: post-battle overlay,
  first-auto-win check, replay availability/result label and reward pipeline
  no longer read scattered Combat facts directly.
- Оставить reward definitions, XP/essence/loot/level-up/unlock calculations in
  Rewards/Post-Battle / existing progression compatibility path. Full
  `RewardSummaryViewModel` остаётся отдельным slice G.

## Реализация

1. Добавить pure contract/builder, предпочтительно `src/core/battleSummary.ts`.
   Если dev оставит contract внутри `battleSystem.ts`, public API всё равно
   должен быть named and tested.
2. Snapshot fields:
   - `outcome: 'victory' | 'defeat'`;
   - battle context passed by caller: `runMode`, `levelId`, `nodeId`,
     `battleLabel`, optional `skipped`;
   - Combat-owned facts: `elapsedSec`, `partyHp`, `manualInputUsed`,
     `wonWithoutInput`, `objectives: { id, status }[]`, `entityStats`;
   - replay-facing metadata: `resultLabel`, `replayAvailable` adapter input;
   - D5a dependency: cloned `DamageCalculationTrace[]` or documented
     trace-derived aggregate used only for contract/debug tests.
3. В `levelManager.handleVictory` and `handleDefeat` сначала получить
   immutable summary, затем строить текущий overlay payload from summary +
   level/reward/profile data.
4. Для endless defeat использовать тот же summary adapter for elapsed/stats/top
   performer/replay availability, не меняя `endlessResultScreen` contract.
5. Replay recorder/player остаются на текущей event schema. D5b может только
   передавать `resultLabel`/availability from summary; no new replay event type.
6. Сохранить compatibility для existing UI args в `postBattleOverlay.ts`.
   Перевод на `RewardSummaryViewModel` не входит в D5b.

## Архитектурный план

- **Затронутые системы:** Combat Runtime (`src/core/battleSystem.ts`,
  `src/core/combatStats.ts`, D5a `src/core/combatTrace.ts`, preferred new
  `src/core/battleSummary.ts`), result orchestration in
  `src/core/levelManager.ts`, replay adapter points
  (`src/core/replayRecorder.ts`, `src/core/replayPlayer.ts`,
  `src/ui/replayScreen.ts` only if needed for tests), Rewards/Post-Battle input
  adapter (`src/core/postBattleRewards.ts` only for reward-owned math),
  post-battle UI compatibility (`src/ui/postBattleOverlay.ts`,
  `src/ui/endlessResultScreen.ts` only if a typed adapter is needed), tests.
- **Owner/contract:** Combat Runtime owns `BattleSummary` as an immutable
  completed-battle snapshot. Rewards/Post-Battle owns reward plan/math and may
  consume `BattleSummary`, level reward definition and profile snapshot. UI
  owns rendering only. Replay owns event playback schema and may reference
  summary metadata, not recompute battle outcome.
- **Границы:** `BattleSummary` may contain objective statuses and combat stats,
  but not XP/essence totals, loot resolution, level-up results, unlock summary,
  CTA labels or player-facing copy. Level/content ids in summary are context
  fields supplied by `levelManager`; Combat does not become owner of level
  definitions. D5b must not introduce `RewardSummaryViewModel` or move
  post-battle cards to a new view-model pipeline.
- **Dependencies on D5a:** D5b starts only from the D5a branch where
  `DamageCalculationTrace` and trace tests exist. Summary tests must prove that
  damage/heal totals or trace references are copied from D5a trace output
  without running a second calculator. If traces are not embedded in summary,
  the design must document the exact trace-derived aggregate and guard it with
  unit tests.
- **New/shared modules:** Prefer `src/core/battleSummary.ts` for pure types,
  clone/freeze helpers and builder tests. Keep `battleSystem.ts` as runtime
  orchestrator. Do not create `resultEngine`, `rewardEngine`,
  `postBattleManager` or another combat/rewards runtime.
- **Последовательность:** first add pure summary fixture tests and builder from
  explicit inputs. Then wire `BattleSystem`/`CombatStats` snapshot on victory
  and defeat. Then migrate `levelManager.handleVictory`, story defeat and
  endless defeat one entrypoint at a time. Then add deletion guard tests for
  direct scattered reads. Finish with replay/post-battle E2E smoke and docs.
- **Параллелить можно:** with Graphics catalog/gallery only if that work avoids
  `battleSystem`, `combatStats`, `levelManager`, replay files, post-battle UI
  and result tests. D5b must be sequential with Rewards/Post-Battle view-model,
  Application shell adapters and any task changing result/replay flow.
- **Нельзя делать:** no reward amount changes, no level definition changes, no
  loot drop policy changes, no replay schema changes, no result UI behavior or
  copy/layout changes, no combat balance changes, no tick timing changes, no
  target/death semantics changes, no analytics event redesign. Do not move
  reward math into Combat Runtime. Do not fold slice G
  `rewards-postbattle-view-model` into D5b.
- **Deletion criteria:** after D5b, post-battle/replay/reward entrypoints do
  not call `battleSystem.getBattleResultFlags()`, `combatStats.getStates()`,
  `combatStats.getEntityBattleStats()` or local party HP collectors directly,
  except inside the `BattleSummary` builder/adapter. Objective completion,
  manual-input flags, outcome label, elapsed time, party HP and stats flow
  through one summary snapshot. Any remaining direct read must be documented as
  compatibility-only with owner and follow-up removal criteria.
- **Документация:** update `docs/ARCHITECTURE.md` if D5b adds
  `src/core/battleSummary.ts` or changes public `battleSystem`/`combatStats`
  APIs. Update this design-doc outcome before moving it to `reference/`.
  `docs/architecture/decision-log.md` is not required for this gate: the
  long-lived invariant already exists in domain-map and the 2026-06-24
  decision-log entry about cross-system fact boundaries.
- **Архитектурные тесты/guardrails:** add unit contract tests for summary
  immutability/cloning, victory flags, defeat flags, objective status ids,
  entity stats and D5a trace linkage. Add a regression that result/reward
  orchestration uses one summary fixture instead of independently reading
  `battleSystem` and `combatStats`. Existing D5a `combatTrace.test.ts`,
  `battleSystem.test.ts`, `combatStats.test.ts`, `replayPlayer.test.ts`,
  `postBattleRewards.test.ts` and post-battle E2E must stay green.

## Что НЕ делаем

- Не меняем reward amounts, reward definitions, loot tables or level
  definitions.
- Не меняем replay event schema or replay UI behavior.
- Не меняем result overlay layout, copy, CTA policy or keyboard behavior.
- Не вводим `RewardSummaryViewModel`; это отдельный
  [Rewards/Post-Battle slice](../backlog/rewards-postbattle-view-model.md).
- Не переносим reward math в Combat Runtime.
- Не переписываем `levelManager`/application shell шире result summary adapter.

## Проверка

- [x] Unit: `BattleSummary` builder returns an immutable clone and preserves
      outcome, elapsed, party HP, flags, objective ids/statuses and entity stats.
- [x] Unit: D5a traces or trace-derived aggregate are copied from existing
      `DamageCalculationTrace` output without recalculating damage.
- [x] Unit: victory summary drives first-auto-win context from
      `wonWithoutInput` without direct scattered flag reads.
- [x] Unit: defeat summary has zero rewards at adapter level while reward math
      remains outside Combat Runtime.
- [x] Unit: replay fixture/result label continues to match existing
      `ReplayData` schema.
- [x] E2E: `post-battle-summary.spec.ts` remains green.
- [x] E2E: Chapter 1 smoke still reaches victory/result/replay entrypoints.
- [x] E2E or targeted smoke: open replay from story result and endless result.
- [ ] Manual QA: story victory with objective bonus and loot choice, story
      defeat/retry, first-auto-win celebration, replay scrub, endless defeat
      result.
- [x] `npm test`, `npm run lint:docs`, `npm run lint:process`, `npm run build`
      pass before implementation is accepted.

## Открытые вопросы

- Нет блокирующих вопросов для старта разработки. Whether `BattleSummary`
  stores full D5a trace list or only a trace-derived aggregate is an
  implementation choice; the choice must be explicit in the implementation PR
  and covered by tests.
