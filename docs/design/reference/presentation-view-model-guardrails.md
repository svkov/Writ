---
priority: P2
tags: [architecture, ui, guardrails]
size: M
status: done
---

# presentation-view-model-guardrails — Guardrails против повторной сборки facts в UI

## Контекст

Основная боль доменной миграции — UI может снова начать собирать cards, labels,
reward summaries или debug state локально, даже если для них уже появился owner.
Нужен лёгкий guardrail, который не мешает разработке до появления контрактов, но
помогает удерживать границу после migration slices.

## Цель

Сформировать набор report/lint checks, которые включаются по мере готовности
доменных view-model builders.

## Архитектурный план

1. Начать с informational import-boundary report для `core -> ui`.
2. После `EnemyViewModel` добавить contract tests вместо text scanner-а для
   enemy facts.
3. После Rewards slice добавить golden tests на `RewardSummaryViewModel`.
4. После Application Shell adapters включить enforcement на новые `core -> ui`
   imports.
5. Документировать allowlist: owner, reason, planned removal.

## Что НЕ делаем

- Не блокируем текущие known exceptions до их migration slice.
- Не пытаемся статически понять все UI строки и cards до появления contracts.
- Не строим тяжёлый архитектурный framework.

## Проверка

- [x] `npm run lint:process` запускает актуальные guardrails.
- [x] Existing known exceptions removed or covered by an explicit clean report.
- [x] Новый запрещённый import или duplicated fact fixture ловится тестом после
      включения соответствующего enforcement.

## Исход:

Сработало для текущего migration package. Enemy facts and reward facts защищены
contract/golden tests после `EnemyViewModel` and `RewardSummaryViewModel`.
После `application-shell-adapters` `domain:import-boundary-report` стал clean,
а новый `domain:import-boundary` enforce-режим подключён к `lint:process` и
падает при любом новом `src/core -> src/ui` import. Тяжёлый UI fact scanner не
добавлялся: owner contracts уже покрывают текущие migrated duplicate classes.
