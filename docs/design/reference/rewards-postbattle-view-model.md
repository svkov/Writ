---
priority: P2
tags: [architecture, rewards, ui]
size: L
status: done
---

# rewards-postbattle-view-model — Reward plan вместо локального пересчёта UI

## Контекст

`postBattleRewards.ts` уже содержит чистый helper для single-loot auto-grant vs
real choice, а D5b добавил immutable `BattleSummary` для завершённого боя.
Однако `levelManager` всё ещё одновременно применяет reward/progression effects
и собирает presentation payload для `postBattleOverlay`: objective bonuses,
XP/essence totals, loot resolution, level-up/unlock summary, next-step card and
defeat zero-reward state. Post-battle screens затем форматируют часть reward
facts локально.

Это риск дублирования наград, loot choice, level-up и unlock summaries: UI может
начать показывать reward facts, которые не совпадают с фактическим применением
награды к профилю.

## Цель

UI post-battle должен рисовать `RewardSummaryViewModel`, полученную из единого
Rewards/Post-Battle pipeline:

`BattleSummary` + level reward definition + profile snapshot ->
`PostBattleRewardPlan` -> `RewardApplicationResult` ->
`RewardSummaryViewModel`.

Success: reward amounts, loot choice/default, objective bonuses,
level-up/unlock summary and defeat zero-reward state имеют один owner contract,
а `postBattleOverlay`, `lootScreen` и `levelUpScreen` не пересчитывают reward
facts из raw level/profile/combat data.

Исход: сработало. `src/core/postBattleRewards.ts` стал Rewards/Post-Battle
contract owner для `PostBattleRewardPlan`, `RewardApplicationResult` и
`RewardSummaryViewModel`. Production result flow строит plan из D5b
`BattleSummary` + level reward definition + profile snapshot, применяет rewards
через один adapter поверх existing roster APIs, а `postBattleOverlay` получает
готовый view-model. Reward amounts, objective bonuses, loot policy, level
definitions, unlock rules, save schema, result layout/copy/CTA semantics and
stable selectors не менялись. `src/ui/levelUpScreen.ts` and
`src/ui/unlockScreen.ts` удалены намеренно: после переноса строк level-up and
unlock summary в `RewardSummaryViewModel` они стали неиспользуемыми
formatter-only modules без callers; stale imports отсутствуют, `lint:exports`
зелёный.

## Решение

- Ввести typed Rewards/Post-Battle contract рядом с текущим
  `postBattleRewards.ts`.
- Использовать D5b `BattleSummary` как обязательный combat input: outcome,
  runMode, levelId, skipped, objectives, party HP, stats, replay metadata and
  `wonWithoutInput` приходят из summary, без прямого чтения scattered Combat
  Runtime state.
- Собрать reward plan из `BattleSummary`, current level reward definition,
  loot candidates and profile snapshot. Plan отвечает на вопрос "что должно
  быть выдано/показано", но не мутирует профиль.
- Применять plan одним command path, который возвращает
  `RewardApplicationResult`: added XP/essence, auto-granted loot, selected loot
  callback contract, level-ups, automation/new-character unlocks.
- Строить `RewardSummaryViewModel` из plan + application result + existing
  flow notes/next-step metadata. UI получает готовые поля/cards and callbacks.

## Реализация

1. Зафиксировать golden reward cases до переноса:
   - victory with completed objective XP/essence bonus;
   - single loot auto-grant;
   - real loot choice with first item as safe default;
   - level-up summary;
   - automation/new-character unlock summary;
   - defeat with zero rewards and retry CTA.
2. Расширить `src/core/postBattleRewards.ts` или добавить один соседний pure
   module, например `src/core/postBattleRewardSummary.ts`, с public types:
   `PostBattleRewardPlan`, `RewardApplicationResult`,
   `RewardSummaryViewModel`.
3. Перенести из `levelManager.handleVictory` reward-owned расчёты в pipeline:
   objective reward totals from summary objectives + level definition,
   `resolvePostBattleLoot`, auto-grant list, XP/essence totals, level-up/unlock
   summary. `levelManager` остаётся orchestrator-ом, но не форматирует reward
   cards.
4. Оставить profile mutation in existing Progression/Profile APIs
   (`roster.addEssence`, `roster.addXp`, `roster.levelUp`, `roster.unlock`,
   `roster.addItem`) behind one reward application command/adaptor. Не менять
   save schema.
5. Перевести `showPostBattleOverlay` на `RewardSummaryViewModel` input or a
   thin compatibility adapter. `lootScreen` renders `viewModel.loot.choiceItems`
   and selected id only; `levelUpScreen`/`unlockScreen` formatters may stay as
   presentation helpers but do not decide whether growth happened.
6. Сузить старые overlay args only after callers are migrated, preserving stable
   DOM selectors used by E2E (`#result-overlay`, `#result-btn`,
   `[data-postbattle-card]`, `[data-loot-card]`).

## Архитектурный план

- **Затронутые системы:** Rewards/Post-Battle
  (`src/core/postBattleRewards.ts`, optional one new pure reward summary module),
  Progression/Profile application adapter in `src/core/levelManager.ts`,
  D5b Combat Runtime input contract (`src/core/battleSummary.ts` as read-only
  dependency), post-battle presentation (`src/ui/postBattleOverlay.ts`,
  `src/ui/lootScreen.ts`, `src/ui/levelUpScreen.ts`,
  `src/ui/unlockScreen.ts` only as formatting compatibility if needed), reward
  unit tests, `post-battle-summary` E2E, docs.
- **Owner/contract:** Rewards/Post-Battle owns `PostBattleRewardPlan`,
  `RewardApplicationResult` and `RewardSummaryViewModel`. Combat Runtime owns
  only `BattleSummary`; Progression/Profile owns profile mutation APIs and save
  schema; Presentation owns DOM rendering and user commands. `RewardSummaryViewModel`
  is the only cross-screen presentation contract for XP/essence totals,
  objective reward rows, loot auto-grant/choice state, growth/unlock summary,
  next-step reward CTA and defeat zero-reward state.
- **Границы:** reward math stays in Rewards/Post-Battle owner. Combat Runtime
  must not calculate XP, essence, loot, level-ups, unlocks, next-step cards or
  reward copy. UI must not recompute objective bonuses, auto-grant vs choice,
  XP/essence totals, empty/defeat reward state, level-up existence or unlock
  existence. `levelManager` may pass `BattleSummary`, level definition/profile
  snapshot, callbacks and flow notes, but should not remain the formatter of
  reward/result UI facts. Do not mix this slice with Application shell adapters
  or `PrepViewModel`.
- **Новые/общие модули:** prefer evolving `src/core/postBattleRewards.ts` into
  the owner contract if the file stays focused. Add at most one pure neighbor
  module if plan/application/view-model types make the existing file too broad.
  No `rewardEngine`, `resultEngine`, second `levelManager`, app router or
  screen-specific reward helpers.
- **Последовательность:** first add pure reward summary golden tests from
  explicit `BattleSummary` fixtures and level/profile fixtures. Then introduce
  plan/result/view-model types without behavior changes. Then wire victory flow
  through the reward pipeline while preserving current overlay compatibility.
  Then wire defeat flow as a zero-reward view-model. Then migrate overlay/loot
  rendering to the view-model and remove local reward formatting. Finish with
  deletion guard checks, E2E and docs.
- **Параллелить можно:** only with slices that do not touch
  `src/core/levelManager.ts`, `src/core/postBattleRewards.ts`,
  `src/ui/postBattleOverlay.ts`, `src/ui/lootScreen.ts`,
  `src/ui/levelUpScreen.ts`, reward tests or post-battle E2E. This slice is
  sequential after D5b BattleSummary and should not run concurrently with
  Persistence registry changes to E2E reward/profile seed helpers,
  Presentation/ViewModel guardrails, PrepViewModel or Application shell adapters.
- **Нельзя делать:** no reward amount changes, no XP/essence math changes, no
  loot drop table changes, no single-loot auto-grant vs real-choice policy
  changes, no unlock rules or level definition changes, no replay schema
  changes, no combat balance/tick/status semantics changes, no workshop
  rewrite, no full profile/progression rewrite. Do not move reward plan/math
  into Combat Runtime. Do not make `RewardSummaryViewModel` depend on DOM,
  Pixi, `uiManager`, Application shell state or prep-session state.
- **Deletion criteria:** after slice G, `levelManager.handleVictory` and
  `handleDefeat` no longer manually calculate or format objective reward totals,
  reward rows, loot display state, level-up/unlock display rows or defeat
  reward state outside the reward pipeline. `postBattleOverlay` does not build
  XP/essence text from raw numbers, decide "no loot" vs auto-grant vs choice, or
  decide whether growth/unlocks happened. Any remaining adapter must be named
  compatibility-only, tested, and have owner/removal criteria in this doc or a
  follow-up.
- **Документация:** update `docs/ARCHITECTURE.md` if dev adds a new
  `src/core/*Reward*` module or changes public post-battle contract names.
  Move this doc to `docs/design/reference/` with `status: done` and `Исход:`
  after implementation. Update `docs/architecture/domain-map.md` only if owner
  boundaries change; expected implementation should not require it.
  `docs/architecture/decision-log.md` не требуется для этого gate: действуют
  уже принятые invariants из domain-map и записи 2026-06-24 про one owner for
  cross-system facts.
- **Архитектурные тесты/guardrails:** add unit/contract tests for
  `RewardSummaryViewModel` golden cases: objective XP/essence bonus, auto-grant
  single loot, real loot choice/default, level-up, automation/new-character
  unlock, defeat zero rewards. Add a regression that the reward pipeline consumes
  `BattleSummary` objectives/outcome instead of direct `battleSystem`/
  `combatStats` reads. Existing `postBattleRewards.test.ts`,
  `battleSummary.test.ts`, `levelManager.test.ts`,
  `src/tests/e2e/post-battle-summary.spec.ts`, Chapter 1 smoke and loot-choice
  E2E paths must stay green.

## Что НЕ делаем

- Не меняем reward amounts, XP/essence math, objective bonuses, loot tables,
  level definitions or unlock rules.
- Не меняем policy single-loot auto-grant vs real choice.
- Не переносим reward math в Combat Runtime.
- Не объединяем slice G с Application shell adapters, Persistence registry,
  PrepViewModel, full profile/progression rewrite or workshop rewrite.
- Не меняем result overlay layout/copy/CTA semantics beyond adapting it to the
  view-model. Stable selectors for existing E2E remain.

## Проверка

- [x] Unit: `RewardSummaryViewModel` golden for objective XP/essence bonus.
- [x] Unit: single loot is auto-granted through the plan/result path and is
      shown as granted, not as a choice.
- [x] Unit: two-or-more loot candidates produce a real choice with the first
      item as safe default.
- [x] Unit: level-up, automation unlock and new-character unlock summaries come
      from `RewardApplicationResult`.
- [x] Unit: defeat creates zero rewards and retry CTA without mutating profile.
- [x] Unit/contract: reward pipeline consumes D5b `BattleSummary` objectives,
      outcome and battle metadata; it does not read scattered combat state.
- [x] E2E: `src/tests/e2e/post-battle-summary.spec.ts` stays green.
- [x] E2E: existing loot-choice/auto-grant coverage stays green or is replaced
      by equivalent post-battle contract coverage.
- [ ] Manual QA: story victory with objective bonus and loot choice; story
      victory with single auto-granted loot; level-up/unlock summary; story
      defeat/retry; first-auto-win celebration; replay button from result.
- [x] `npm test`, `npm run lint:docs`, `npm run lint:process`, `npm run build`
      pass before implementation is accepted.

## Открытые вопросы

Нет блокирующих вопросов для старта разработки. Whether the new types live in
`src/core/postBattleRewards.ts` or one pure neighbor module is an implementation
choice; if a new file is added, dev must update `docs/ARCHITECTURE.md`.
