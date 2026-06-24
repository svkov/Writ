---
priority: P1
tags: [architecture, content, ui]
size: L
status: needs-architecture
---

# content-enemy-view-model — Один владелец enemy display facts

## Контекст

Enemy facts частично централизованы в `levelManager`, но UI всё ещё собирает
карточки и summaries в нескольких местах: world map preview, arena prep,
hover-inspect, deprecated preparation screen и будущие replay/result surfaces.
Это главный риск повторного вывода одной и той же информации в UI.

## Цель

Создать `EnemyViewModel` / `EncounterViewModel`, чтобы имя, роль, tactics,
weaknesses, focus hint и preview врага собирались один раз в Content Catalog, а
UI только отображал готовую модель.

## Архитектурный план

1. Добавить golden fixtures для L2, L4 duplicate enemies и Chapter 2 boss.
2. Вынести builder из `levelManager` в content/view-model module без изменения
   исходных level definitions.
3. Перевести `worldMapScreen`, `arenaPrepScreen`, `prepSharedControls` и
   deprecated `preparationScreen` на общий builder.
4. Сохранить stable selectors/data attributes, чтобы E2E проверяли контракт, а
   не случайный DOM.
5. После миграции удалить локальные сборки enemy card facts из UI.

## Что НЕ делаем

- Не переносим весь level catalog за один спринт.
- Не меняем названия, роли, составы encounter-ов или баланс.
- Не объединяем этот slice с Rewards или PrepViewModel.

## Проверка

- [ ] Unit golden: L2, L4 duplicate enemies, Chapter 2 boss.
- [ ] `levelManager.test.ts` или новый content test подтверждает прежние facts.
- [ ] `arena-battle-prep` targeted E2E зелёный.
- [ ] Manual QA: world-map preview, prep hover card and battle target names
      совпадают.
