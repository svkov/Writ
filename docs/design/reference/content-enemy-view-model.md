---
priority: P1
tags: [architecture, content, ui]
size: L
status: done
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

- **Затронутые системы:** Content Catalog, Presentation / View Models,
  Planning / Preparation и compatibility-only deprecated prep path. Рабочие
  файлы dev-slice: `src/core/levelManager.ts`, новый
  `src/core/enemyViewModel.ts`, `src/ui/worldMapScreen.ts`,
  `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`,
  deprecated `src/ui/preparationScreen.ts`, `src/tests/levelManager.test.ts`,
  новый `src/tests/enemyViewModel.test.ts` или эквивалентный content contract
  test, targeted E2E `src/tests/e2e/arena-battle-prep.spec.ts`. Если dev
  выберет другое имя нового `src/`-файла, оно должно быть единственным
  Content/Enemy view-model contract и должно попасть в `docs/ARCHITECTURE.md`.
- **Owner/contract:** owner исходных enemy facts пока остаётся в текущих level
  definitions внутри `levelManager`: names, encounter counts, stats, roles,
  tactics, weaknesses, focus hints, `characterClass`, `attackType`, `rank`.
  Новый `EnemyViewModel` / `EncounterViewModel` — чистый presentation contract
  Content Catalog над этими definition objects, а не новый catalog. Минимальный
  contract: `EnemyViewModel` для per-entity card, aggregate `EnemyViewModel`
  для preview/grouped cards, `EncounterViewModel` с `summary`, `enemies`,
  `getByDisplayName`/эквивалентом для duplicate names. Старый
  `LevelEnemyCard` может быть временным alias-ом только для миграции callers;
  целевое имя публичного контракта — `EnemyViewModel`.
- **Границы:** builder не создаёт и не копирует level catalog, не владеет
  reward tables/objectives/world nodes и не читает runtime ECS как source of
  truth. Runtime mapping `entityId -> EnemyViewModel` строится при spawn-е из
  того же `EnemyConfig`, который создаёт enemy entity. UI получает готовые
  view-models и только рендерит поля; UI не нормализует имена, не агрегирует
  duplicate enemies, не подбирает fallback role/summary и не вычисляет stats.
- **Новые/общие модули:** один новый pure module для enemy view-model builder.
  Разрешённые зависимости модуля — content types/data passed in from
  `levelManager` и shared core types (`CharacterClass`, `AttackType`), без DOM,
  Pixi, rewards, prep-session state, script editor и storage. Не добавлять
  второй `enemyCards` helper в UI или отдельный adapter для каждого экрана.
- **Последовательность:** сначала перенести текущие golden fixtures из
  `levelManager.test.ts` в contract test будущего builder-а и убедиться, что
  L2, L4 duplicates и Chapter 2 boss зафиксированы. Затем вынести pure
  normalize/fallback/build/aggregate логику из `levelManager` в новый module,
  оставив level definitions на месте. Потом заменить `getLevelEnemyCards`,
  `getLevelEnemyCardByName`, `getLevelEnemySummary`,
  `getEnemyCardByEntityId` на thin wrappers или прямые вызовы нового contract-а.
  После этого перевести `worldMapScreen`, `arenaPrepScreen`,
  `prepSharedControls` и deprecated `preparationScreen` на `EnemyViewModel`
  без изменения DOM selectors. В конце удалить старые локальные builder-функции
  из `levelManager` и сузить типы/exports до одного public contract.
- **Параллелить можно:** только с slices, которые не трогают
  `src/core/levelManager.ts`, `src/ui/worldMapScreen.ts`,
  `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`,
  `src/ui/preparationScreen.ts` и enemy golden tests. Graphics work можно вести
  параллельно, если он не меняет enemy content names/stats/counts и не переносит
  `charKind`/visual catalog через этот slice.
- **Нельзя делать:** не менять enemy names, role labels, tactics, weaknesses,
  focus hints, encounter counts, duplicate-name policy, HP/ATK/DEF,
  `characterClass`, `attackType`, rank, objective text, combat numbers,
  rewards, unlocks or world-map progression. Не объединять D3 с
  Rewards/Post-Battle, PrepViewModel, Graphics catalog или full level catalog
  extraction. Не заводить второй source of truth: любые новые snapshots должны
  строиться из текущего `EnemyConfig`, а не хранить отдельный список врагов.
  Не чинить тесты изменением expected content, если нет отдельного product
  решения.
- **Deletion criteria:** в `levelManager` не остаётся собственной реализации
  `normalizeEnemyPreviewName`, fallback role/summary, aggregate count builder
  или per-entity card builder; он может только хранить definitions и вызывать
  единый enemy view-model contract. В UI нет локальной сборки `name + count`,
  fallback role, `summary` или `tactics` из raw enemy fields. Все активные
  map/prep/hover consumers получают одну и ту же model shape. Deprecated
  `preparationScreen` либо использует тот же contract, либо явно остаётся
  documented compatibility exception до отдельного prep-retirement slice.
- **Документация:** обновить `docs/ARCHITECTURE.md`, потому что появляется
  новый `src/core/enemyViewModel.ts` или эквивалентный `src/`-файл. Обновлять
  `docs/architecture/domain-map.md` не нужно, если owner остаётся Content
  Catalog как уже зафиксировано. `docs/architecture/decision-log.md` не трогать:
  действует существующий инвариант "one owner for cross-system facts" из
  2026-06-24, D3 только реализует его для enemy display facts.
- **Архитектурные тесты/guardrails:** unit contract должен проверять полный
  `EnemyViewModel`/`EncounterViewModel` golden для L2 healer, L4 duplicate
  enemies (aggregate preview and per-entity cards) и Chapter 2 boss. Тесты
  должны защищать неизменность names/roles/counts/stats/tactics/weaknesses и
  clone/immutability массивов `tactics`/`weaknesses`. `levelManager.test.ts`
  оставляет regression на spawn mapping `entityId -> EnemyViewModel`.
  Targeted E2E: `arena-battle-prep` для prep hover/scene card and stable
  selectors; world-map preview покрыть существующим smoke или targeted assertion
  на summary/cards. Manual QA: сравнить world-map preview, prep compact/hover
  card, battle target names and replay target names для тех же уровней.

## Что НЕ делаем

- Не переносим весь level catalog за один спринт.
- Не меняем названия, роли, tactics, weaknesses, focus hints, составы
  encounter-ов, combat numbers, награды или баланс.
- Не объединяем этот slice с Rewards, PrepViewModel, BattleSummary или Graphics
  catalog.
- Не создаём второй source of truth для enemy facts рядом с текущими level
  definitions.

## Проверка

- [x] Unit golden: L2, L4 duplicate enemies, Chapter 2 boss.
- [x] `enemyViewModel.test.ts` или эквивалентный content contract test
      подтверждает прежние facts, counts, stats and immutable arrays.
- [x] `levelManager.test.ts` подтверждает прежний `entityId -> EnemyViewModel`
      mapping после spawn-а.
- [x] `arena-battle-prep` targeted E2E зелёный.
- [x] World-map smoke/targeted E2E подтверждает прежний encounter summary/cards.
- [x] `npm test`, `npm run lint:process`, `npm run lint:docs` зелёные.
- [ ] Manual QA: world-map preview, prep compact/hover card, battle target names
      and replay target names совпадают с baseline.

## Исход:

Сработало на уровне contract extraction: `EnemyViewModel` /
`EncounterViewModel` стали единым Content Catalog builder-ом для summary,
aggregate preview, duplicate-name lookup и per-entity runtime cards. Runtime
content facts, encounters, stats, rewards и UI selectors не менялись.
Проверки прошли: `npm test`, build, lint/process/export checks, fresh Vite
targeted `arena-battle-prep` + `chapter1-smoke` E2E.
