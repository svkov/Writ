---
priority: P1
epic: core-loop-2
tags: [ui, editor, workshop, preparation, tech-debt]
size: L
status: done
---

# editor-surface-contract — единый contract редактора между Workshop и prep

## Проблема

Сигналы [F-89](../../feedback-log.md), [F-92](../../feedback-log.md) и старый
кластер [F-63](../../feedback-log.md), [F-72](../../feedback-log.md),
[F-46](../../feedback-log.md), [F-47](../../feedback-log.md): настройка
скриптов снова расходится между surfaces. После свежего owner-плейтеста
[2026-06-28](../../playtests/2026-06-28-owner-post-sprints58-60.md) видно две
связанные проблемы:

- в Мастерской можно зайти во вкладку `Скрипт` до открытия
  скриптов/автоматизации, и это раскрывает editor раньше продуктового hook;
- настройка скриптов в Мастерской работает не ровно так же, как подготовка к
  бою, хотя игрок ожидает один и тот же editor с одной логикой.

В проекте уже есть delivered shared editor UI
([script-editor-shared-ui](../reference/script-editor-shared-ui.md)) и Workshop
script tab
([workshop-build-hub-followup](../reference/workshop-build-hub-followup.md)),
но свежий сигнал показывает, что этого недостаточно: нужен не только общий
контрол строк/правил, а surface-level contract — когда editor доступен, как
он встраивается, какие props получает, где сохраняет и какие states обязан
вести одинаково.

## Гипотеза и success-метрика

Верим, что explicit embeddable editor surface contract уберёт рассинхрон
Workshop/prep и снизит риск, что будущая поверхность снова создаст локальный
вариант редактора.

Проверим:

- до unlock automation вкладка/entry `Скрипт` в Мастерской недоступна или
  показывает понятный locked state, не полноценный editor;
- после unlock automation Workshop и prep редактируют один и тот же
  `CharacterScript` через один shared editor contract;
- изменение script/priority в Workshop видно в prep без ручной синхронизации;
- изменение script/priority в prep видно в Workshop;
- analyzer warnings, quick-fix, labels, disabled states и save behavior
  совпадают на обеих surfaces;
- добавить новую editor surface можно через documented contract, без локальной
  сборки rule/priority controls и без нового save path.

## Решение

### 1. Unlock gate на уровне surface

Мастерская может показывать вкладку `Скрипт`, но до unlock automation она не
должна открывать полноценный editor. Допустимые варианты:

- скрыть вкладку до unlock;
- показать disabled tab с коротким player-facing объяснением;
- открыть read-only locked state с CTA обратно к core loop.

Выбор варианта можно оставить dev/UX-решением внутри задачи, но контракт
обязателен: pre-unlock Workshop не раскрывает IF/THEN editor и не даёт менять
скрипты.

### 2. Один embeddable editor contract

Ввести или формализовать общий contract для host surfaces:

- input: `charId/entityId`, текущий `CharacterScript`, automation unlock state,
  доступные actions/conditions, analyzer diagnostics, save callback;
- output: script mutations, priority mutations, focus/selection events,
  dirty/saved state;
- host-owned: layout, tab navigation, locked/unlocked shell, return route;
- shared-owned: rule/priority controls, analyzer warnings, quick-fix rendering,
  display labels, save semantics and validation states.

Workshop и prep должны быть двумя host adapters над одним editor contract, а не
двумя реализациями поведения.

### 3. Round-trip consistency

Изменение в любой surface сразу сохраняется в тот же canonical script storage,
который использует подготовка к бою. Если нужен deferred save/dirty state, он
должен быть одинаковым для Workshop и prep и явно описан в архитектурном плане.

### 4. Process guardrail

После реализации нужен дешевый guardrail против третьего локального editor:

- documented allowed module(s) для editable rule/priority controls;
- targeted test или lint/report, который ловит прямую локальную сборку
  condition/action/priority controls вне shared editor contract;
- docs update, объясняющий как встраивать editor в новую surface.

## Feel Contract

**Intended feel.** Мастерская не выглядит пустой или сломанной до unlock
automation, но и не спойлерит полноценный IF/THEN editor раньше момента, когда
игрок понял потребность в автоматизации. После unlock вкладка `Скрипт` в
Мастерской и prep ощущаются как один и тот же редактор одного и того же скрипта.

**Anti-goals.**

- Не показывать editable IF/THEN editor до unlock automation.
- Не скрывать будущую возможность так глубоко, чтобы Мастерская казалась
  неполной.
- Не создавать разные save/label/analyzer поведения между Workshop и prep.
- Не вводить `dirty/apply` модель в одном surface, если другой сохраняет сразу.
- Не показывать raw `charId`, `skillId`, rule ids или внутренние labels.

**Tuning surface.**

- Locked tab policy: вкладка `Скрипт` видна как disabled tab с коротким
  player-facing объяснением, почему она пока недоступна.
- Locked copy and CTA: текст может отправлять игрока обратно в core loop, но не
  раскрывает полноценный редактор.
- Save behavior: immediate save при изменении правила/приоритета; UI не требует
  отдельной кнопки "сохранить".
- Analyzer/quick-fix presentation: warnings, labels and disabled states должны
  совпадать между Workshop и prep.

**Feel regression scenarios.**

- До unlock automation вкладка `Скрипт` видна, но disabled, и не содержит
  editable rule/priority controls.
- Locked state объясняет, что скрипты откроются по прогрессии, без технических
  терминов и ids.
- После unlock игрок меняет priority/rule в Workshop и видит тот же скрипт в
  prep.
- Игрок меняет priority/rule в prep и видит тот же скрипт в Workshop.
- Analyzer warning + quick-fix отображаются одинаково на обеих surfaces.

**Playtest brief.**

Попросить игрока открыть Мастерскую до unlock и объяснить, что означает вкладка
`Скрипт`. После unlock попросить изменить правило в Мастерской, перейти в prep и
сказать, тот ли это скрипт. Если игрок воспринимает disabled tab как баг или
находит два разных редактора, contract не выполнен.

## Реализация

Вероятные узлы:

- `src/ui/scriptEditorControls.ts` / `src/ui/nodeEditor.ts` — существующий
  shared editor UI/controls, не дублировать.
- `src/ui/workshopScreen.ts` — host adapter и locked/unlocked tab behavior.
- `src/ui/arenaPrepScreen.ts` — production prep host adapter.
- `src/core/scriptLibrary.ts` / script save path — canonical persistence.
- `src/core/roster.ts` или current progression/lesson state — source of
  automation unlock.
- `src/tests/e2e/workshop*.spec.ts`, `arena-battle-prep*.spec.ts` — round-trip
  и locked-state regression.

## Архитектурный план

- **Затронутые системы:** Automation editor presentation
  (`src/ui/nodeEditor.ts`, `src/ui/scriptEditorControls.ts`), Workshop host
  (`src/ui/workshopScreen.ts`), production prep host
  (`src/ui/arenaPrepScreen.ts` + `src/ui/uiManager.ts` planning containers),
  Application Shell wiring (`src/main.ts` planningScripts/workshop round-trip),
  canonical script persistence (`src/core/scriptLibrary.ts`,
  `automate_rpg_script_library_v1`), Progression/Profile unlock state
  (`src/core/roster.ts::isAutomationUnlocked()` and existing
  `isAutomationTutorialLocked`/lock reason adapter), Automation diagnostics
  (`src/core/scriptRuleAnalyzer.ts` as consumer contract, not new logic),
  Text/Copy registry for locked-state copy and editor labels, E2E Workshop/prep
  specs plus process guardrails.
- **Границы:** Workshop and prep are host adapters. They may own layout, tab
  navigation, selected hero, return route, locked-shell presentation and
  workshop/prep-specific CTA placement. They must not own script grammar,
  priority/rule controls, analyzer warnings, quick-fix behavior, script version
  migration, default script creation policy, persistence semantics or unlock
  truth. `scriptEditorControls` remains the shared DOM/control owner for
  priority/rule UI; `nodeEditor` remains the production bottom-tab editor
  facade. The new surface contract is a thin adapter/facade around these
  existing pieces, not a second editor. `roster.isAutomationUnlocked()` plus
  the existing tutorial lock adapter in `main.ts` is the source of automation
  availability; surfaces receive an `automationUnlocked/lockReason` snapshot
  and do not re-derive progression gates locally. `scriptLibrary` remains the
  only durable script store; host-local maps (`planningScripts`,
  `workshopScripts`) are in-session buffers only and must flush through the
  same active preset path.
- **Новые/общие модули:** add one small shared module/facade only if needed,
  preferably `src/ui/scriptEditorSurface.ts`, exposing an explicit host
  contract such as `EditorSurfaceState`, `EditorSurfaceHost`,
  `createEditorSurfaceSession` or equivalent. The module should normalize
  `CharacterScript`, provide `getScript/commitScript`, handle immediate save
  semantics, expose `readOnly/locked` state and render/apply shared
  priority/rule controls through `scriptEditorControls`/`nodeEditor` helpers.
  It must not import Pixi, ECS, `levelManager`, combat runtime or world-map
  flow. If dev can meet the same contract by tightening existing
  `nodeEditor`/`scriptEditorControls` public APIs without a new file, that is
  acceptable; the public boundary still needs to be documented in
  `ARCHITECTURE.md`. Do not introduce `workshopScriptEditor`,
  `prepScriptEditor`, a second analyzer facade or a second storage helper.
- **Последовательность:** first write the contract/guardrail tests that
  characterize current round-trip behavior: Workshop edit writes the same
  `CharacterScript` shape that prep reads, prep edit writes the same active
  script that Workshop reads, and pre-unlock Workshop cannot render editable
  rule/priority controls. Then introduce or tighten the shared
  `EditorSurface` facade with immediate-save semantics. Then adapt
  `workshopScreen.ts::renderScriptSection` to consume the facade and render a
  locked state before automation unlock. Then adapt prep wiring in
  `arenaPrepScreen`/`main.ts` only enough to use the same commit/get path while
  preserving `planningScripts`, focus, party selection and lesson overlay
  behavior. Then add copy for locked Workshop state through Text/Copy registry.
  Finish with docs updates and E2E coverage for locked Workshop, Workshop -> prep
  and prep -> Workshop round-trips.
- **Параллелить можно:** after the facade shape and tests are fixed, one dev
  can work on Workshop locked/unlocked host rendering while another updates E2E
  selectors/copy. Prep wiring, facade save semantics and `scriptLibrary`
  persistence must be sequential because they share the canonical script
  contract. Do not run in parallel with Sprint 58 id-leakage work if both touch
  `workshopScreen.ts`, `scriptEditorControls.ts`, `nodeEditor.ts` or
  Text/Copy ids; do not run in parallel with Sprint 60 deprecated prep guardrail
  if both migrate editor/prep tests.
- **Нельзя делать:** do not create a second script editor implementation, local
  Workshop-only condition/action/priority controls, local analyzer checks,
  local target-priority labels, a new localStorage key, a new script schema,
  silent v1/v2 -> v3 migration, another automation unlock flag, a second first
  automation lesson flag, or a separate Workshop script preset system. Do not
  change ScriptEngine evaluation, target-priority semantics, rule arbitration,
  battle skill dispatch, skill-tree unlock rules, recruitment/progression
  economy, prep layout containers or deprecated `preparationScreen.ts` in this
  slice. Do not show raw `charId`, `skillId`, rule ids or enum ids as
  player-facing locked/editor text.
- **Документация:** update `docs/ARCHITECTURE.md` if a new
  `scriptEditorSurface.ts` file is added or if public responsibilities of
  `nodeEditor`, `scriptEditorControls`, `workshopScreen`, `arenaPrepScreen`,
  `main.ts` or `scriptLibrary` change. Keep `script-editor-shared-ui` as the
  DOM controls reference and this doc as the surface-host reference after
  implementation. After dev, move this design-doc to `docs/design/reference/`
  with `status: done` and an `Исход:` section. This architecture pass adds a
  decision-log invariant: editable script surfaces use one host contract and
  one persistence/unlock source.
- **Архитектурные тесты/guardrails:** add a pure or DOM-light contract test for
  the shared surface/facade if introduced: normalization, immediate commit,
  locked/read-only state and no schema change. Add script persistence tests
  proving Workshop and prep writes preserve `CharacterScript.version`,
  `targetPriorities`, `rules` and the active preset under
  `automate_rpg_script_library_v1`. Add targeted E2E: pre-unlock Workshop
  script tab is hidden/disabled/locked and has no editable `.rule-row`,
  `.script-priority-row` controls or add-rule button; post-unlock Workshop uses
  shared controls; Workshop priority/rule edit appears in prep; prep edit
  appears in Workshop; analyzer warning/quick-fix renders consistently on both
  surfaces. Add or extend a process guardrail in `npm run lint:process` or a
  dedicated report so new editable condition/action/priority controls outside
  `scriptEditorControls`/the surface facade are reported. Required checks for
  implementation: `npm test`, `npm run build`, `npm run lint:process`, targeted
  Workshop/prep E2E on fresh Vite and `npm run lint:texts` if locked-state copy
  changes.

## Тест-кейсы

- [x] До unlock automation Мастерская не открывает полноценный `Скрипт` editor.
- [x] Locked state в Мастерской не использует технические ids и объясняет, что
      automation откроется по прогрессии.
- [x] После unlock вкладка `Скрипт` в Мастерской открывает editor выбранного
      героя через shared controls.
- [x] Изменение priority/rule в Workshop видно в prep после перехода к бою.
- [x] Изменение priority/rule в prep видно в Workshop после возврата.
- [x] Analyzer warning + quick-fix отображаются одинаково в Workshop и prep.
- [x] Нельзя добавить local condition/action/priority controls вне shared
      contract без тестового/линтерного сигнала.

## Исход

Сработало для functional success-метрики Sprint 63: pre-unlock Workshop теперь
показывает locked `Скрипт` surface без editable IF/THEN controls, unlocked
Workshop и prep пишут один `CharacterScript` через `scriptEditorSurface` /
`scriptLibrary` active preset, analyzer warning + quick-fix рендерятся через
shared controls на обеих surfaces, а `lint:process` ловит новые editable
condition/action/priority controls вне разрешённого editor surface набора.

Feel success требует человеческого подтверждения по Playtest brief: автоматика
проверяет отсутствие спойлера editor до unlock и round-trip consistency, но не
может сама доказать, что disabled/locked tab воспринимается игроком не как баг.

## Открытые вопросы

- Решено: locked `Скрипт` tab остаётся видимым and opens a locked read-only
  explanation state without editable controls.
- Решено: save остаётся immediate и пишет active preset одинаково из prep и
  Workshop.
- Нужен ли отдельный мини-contract для read-only script summary вне editor?
