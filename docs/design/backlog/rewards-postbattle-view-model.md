---
priority: P2
tags: [architecture, rewards, ui]
size: L
status: needs-architecture
---

# rewards-postbattle-view-model — Reward plan вместо локального пересчёта UI

## Контекст

`postBattleRewards.ts` уже содержит чистые helpers, но `levelManager` и
post-battle screens всё ещё собирают часть result payload и presentation facts.
Это риск дублирования наград, loot choice, level-up и unlock summaries.

## Цель

UI post-battle должен рисовать `RewardSummaryViewModel`, полученную из единого
pipeline: `BattleSummary` + reward definition + profile snapshot ->
`PostBattleRewardPlan` -> `RewardApplicationResult` ->
`RewardSummaryViewModel`.

## Архитектурный план

1. Зафиксировать golden reward cases: objective bonus, auto-grant single loot,
   real loot choice, level-up/unlock summary.
2. Ввести typed reward plan/result/view-model без изменения reward amounts.
3. Перевести `postBattleOverlay`, `lootScreen`, `levelUpScreen` на view-model.
4. Убрать локальное форматирование reward facts из UI.
5. Согласовать вход с future `BattleSummary` slice.

## Что НЕ делаем

- Не меняем баланс наград.
- Не меняем policy single-loot auto-grant vs real choice.
- Не объединяем с full profile/progression rewrite.

## Проверка

- [ ] `postBattleRewards.test.ts` расширен reward summary golden cases.
- [ ] `post-battle-summary` E2E зелёный.
- [ ] Manual QA: story battle with objective bonus and loot choice.
