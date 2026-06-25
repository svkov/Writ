---
priority: P1
tags: [architecture, ui, combat, rewards]
size: L
status: done
---

# application-shell-adapters — Core flow без прямых UI imports

## Контекст

После Content, Rewards, Persistence and Prep slices основные presentation
contracts уже есть, но `src/core/levelManager.ts` всё ещё импортирует result,
replay, stats, endless-result overlays and tooltip UI. `src/core/narrativeManager.ts`
также напрямую показывает dialogue overlay. Это оставляет `core -> ui` исключения
в `domain:import-boundary-report` и мешает включить boundary enforcement.

## Цель

Сделать первый Application Shell adapter slice без big-bang routing rewrite:
core modules возвращают typed transition/effect payloads through callbacks, а
`src/main.ts` владеет экранными side effects.

Success: informational import-boundary report показывает no core -> ui imports,
game flow title -> world -> prep -> battle -> result remains playable, and no
reward/combat/storage/input behavior changes.

## Решение

- Расширить `LevelManagerCallbacks` screen-effect callbacks для post-battle,
  replay, battle stats, endless result and shell tooltip.
- Перенести imports of post-battle/replay/stats/endless screens and
  `tooltipSystem.show` usage from `levelManager` into `main.ts`.
- Оставить `levelManager` owner of battle summary, reward plan/application and
  sandbox/endless result decisions; shell callbacks only render UI and return
  user actions.
- Оставить `narrativeManager` owner of narrative lines, but make dialogue
  presentation an explicit function provided by the shell.
- Не удалять test loaders, deprecated prep, or old DOM result overlay in this
  slice; sandbox fallback overlay remains a compatibility DOM path until a
  later level-session split.

## Архитектурный план

- **Затронутые системы:** Application Shell / Flow (`src/main.ts`), Combat
  Runtime orchestration (`src/core/levelManager.ts`), Story copy
  (`src/core/narrativeManager.ts`), presentation screens used by result/replay.
- **Owner/contract:** Core owns combat/reward/narrative facts and typed payloads;
  Application Shell owns DOM overlays, dialogue, replay/stat/endless screens,
  tooltips and callbacks that transition to world map/workshop/retry.
- **Границы:** no `src/core/*` import from `../ui/*`; UI must not recalculate
  reward or battle facts from raw runtime state. Shell may pass callbacks and
  render payloads, but must not move reward math, level definitions, storage
  payloads, combat numbers or enemy names.
- **Последовательность:** add ready design-doc, introduce callback contract,
  move UI imports to `main.ts`, run import-boundary report, then targeted
  application-shell E2E smoke.
- **Нельзя делать:** no app router rewrite, no level catalog extraction, no
  removal of E2E loaders, no reward amount/input/storage/key/copy changes, no
  hard enforcement before the report is clean.
- **Deletion criteria:** `npm run domain:import-boundary-report` prints no
  `core -> ui` imports. Any remaining DOM compatibility path is documented as
  not a module import and left for `level-session-orchestration-split`.
- **Документация:** update `docs/active-sprint.md`; move this doc to
  `docs/design/reference/` with outcome after implementation. Update
  `docs/ARCHITECTURE.md` only if new `src/` files are added; expected slice
  changes existing files only.

## Проверка

- [x] `npm test`
- [x] `npm run lint:docs`
- [x] `npm run lint:process`
- [x] `npm run lint:exports`
- [x] `npm run build`
- [x] `npm run domain:import-boundary-report`
- [x] Targeted E2E: chapter smoke, post-battle summary, sprint32/endless or
      equivalent replay/endless/sandbox smoke.

## Открытые вопросы

Нет блокирующих вопросов. Full `levelManager` split остаётся отдельным backlog
доком, потому этот slice intentionally only adapterizes current UI effects.

## Исход:

Сработало. `src/core/levelManager.ts` больше не импортирует post-battle,
replay, battle-stats, endless-result screens or `tooltipSystem`; эти side
effects идут через `LevelManagerCallbacks` и реализуются в `src/main.ts`.
`src/core/narrativeManager.ts` оставляет ownership narrative lines, но dialogue
presentation получает явным callback-ом из shell. `domain:import-boundary-report`
показывает no core -> ui imports. Runtime flow, reward amounts, combat numbers,
storage keys, hotkeys and enemy/content facts не менялись.
