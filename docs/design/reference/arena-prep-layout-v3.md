---
priority: P1
epic: core-loop-2
tags: [ui, combat, editor, tech-debt]
size: L
status: done
---

# arena-prep-layout-v3 — правая панель = скрипт-панель, состав в E-таб, персонажи выше

## Проблема

После Sprint 40 аренa-prep контейнер стал компактнее, но layout всё ещё конфликтует с нижней и правой панелями боя. Три наблюдения owner-а (ручное dogfooding после merge Sprint 40, 2026-06-21):

1. **Сжатый «Состав отряда» в правой панели** — `renderComposition` в `arenaPrepScreen.ts` рисует грида `auto-fit,minmax(164px,1fr)` внутри правой панели шириной 390px → при 3+ героях карточки узкие, при 5+ — скролл. Состав критичен для шага «выбрать отряд», но ему тесно. При этом нижняя панель `#bottom-bar` уже содержит вкладку `E — Отряд` (`index.html:699`, `uiManager.ts:552 initPartyTab`), которая в planning-режиме пустует.

2. **Правая панель накладывается на нижнюю** — правый `rightPanel` в `arenaPrepScreen.ts:138` имеет `bottom:196px` (180px bottom-bar + 16px gap), а отдельный `#battle-script-panel` (`index.html:390`, 220px, `top:50px;bottom:186px`) в planning-режиме показывается `visible` (`uiManager.ts:277-278`) и дублирует эту область. Flow-скрипт на экране подготовки не нужен: его можно посмотреть в редакторе (`W`-таб, `nodeEditor.ts`).

3. **Нижняя панель «накрывает» персонажей при 5+ героях** — `PARTY_BOTTOM_PADDING = 110` (`levelManager.ts:177`) считает нижний отступ от viewport, но `#bottom-bar` высотой 180px (`index.html:165`) перекрывает нижние ~70px спавна. При 5+ героях нижний ряд уходит под панель и при клике/фокусе не виден.

Сигналы: owner dogfooding после Sprint 40 (2026-06-21, не в плейтестах), [PT 2026-06-20 owner-redesign](../../playtests/2026-06-20-owner-redesign.md) #2, #12.

## Гипотеза и success-метрика

Верим, что если вынести «Состав отряда» в нижнюю `E — Отряд` панель (которая в planning-режиме пустует), заменить правую панель на расширенную скрипт-панель с drag-resize как у `#bottom-bar`, и поднять `PARTY_BOTTOM_PADDING` так, чтобы нижний ряд героев не уходил под панель, dogfooding на L3/L4 (5+ героев, 5 врагов) перестанет спотыкаться о визуальные наложения.

Success:
- «Состав отряда» редактируется в нижней `E` панели на экране аренa-prep; правая панель больше не рисует свой composition-grid.
- В planning-режиме правая панель занимает место прежнего `#battle-script-panel` (flow скрипта скрыт, остаётся заголовок и компактный скрипт-snapshot героя в фокусе), можно расширять/сужать через drag-resize handle как `#bottom-bar`.
- При 5 героях на L3+ нижний ряд не перекрывается `#bottom-bar` (виден хедер карточки и стат-блок); при 6 героях (future) тоже остаётся виден.
- E2E `arena-battle-prep.spec.ts` покрывает: состав в `#tab-party`, drag-resize правой панели, видимость 5+ героев при `#bottom-bar`.
- `npm run test:e2e` остаётся зелёным (83/83 + новые кейсы).

## Решение

### 1. Состав отряда → в нижнюю `E` панель (P0)

В planning-режиме `arenaPrepScreen` больше не рисует `composition`-секцию в `rightPanel`. Вместо этого:
- `uiManager.enterPlanningMode()` или новая точка вызывает `initPartyTab(party)` из `uiManager.ts:552` с данными из аренa-prep (`selectedIds` + `focusedCharId`).
- В `#tab-party` рисуются карточки heroes (аналог текущих `card.innerHTML` в `arenaPrepScreen.ts:434-495`), клик по карточке переключает `focusedCharId` и `selectedIds` через те же колбэки (`onFocusCharacter`, `onSelectionChanged`), что сейчас.
- При выходе из planning-режима (`exitPlanningMode`) `#tab-party` отчищается (или возвращается к battle-режимной версии).

Locked-герои в `#tab-party` показываются, но disabled — как сейчас в composition-grid (`arenaPrepScreen.ts:485-492`).

### 2. Правая панель = расширяемая скрипт-панель (P0)

`arenaPrepScreen` больше не создаёт свой `rightPanel` overlay. Вместо этого используется существующий `#battle-script-panel` (`index.html:390, 672`):
- В planning-режиме панель получает класс `planning-mode` (вместо/вместе с `visible`), CSS адаптируется: `width` становится дефолтной 380px (вместо 220px), `top` остаётся 50px, `bottom` динамический = `#bottom-bar` height + gap.
- Внутри панели рисуется **inspector героя** (имя/статы/экип/пассив + priority editor + templates в auto-mode — то, что сейчас делает `renderHeroInspector` в `arenaPrepScreen.ts:226-312`). Inspector переезжает в `#battle-script-flow` контейнер.
- Flow-скрипт (`renderFlowDiagram` из `flowRenderer.ts`) **не показывается** в planning-режиме — только в бою. Это уже почти так: `battleScriptFlow` в `uiManager.ts:225` привязывается к `#battle-script-flow`, но в planning-режиме аренa-prep overlay перехватывает всё. После рефактора — явное разделение.
- `threats`-секция (compact chip-список из Sprint 40) остаётся либо в правой панели над inspector, либо переезжает в `#tab-party` (решается в dev). Предпочтение — наверху правой панели, т.к. это «угрозы и цели», а не состав.
- **Drag-resize handle** добавляется к `#battle-script-panel` (левый край, `cursor: ew-resize`), по образцу `initResizeHandle` в `uiManager.ts:122-149`. Ширина persist-ится в `playerSettings` (новое поле `prepRightPanelWidth`), как уже сделано для `battleSpeed`.

### 3. Персонажи выше (P0)

Поднимаем `PARTY_BOTTOM_PADDING` в `levelManager.ts:177` так, чтобы при viewport=800 (E2E) и 5 героях нижний ряд оставался выше `#bottom-bar` (180px) + запас 20px:
- `PARTY_BOTTOM_PADDING = 200` (вместо 110) → безопасный нижний Y = `vh - 200 - 100(UNIT_SIZE)` = `vh - 300`. При vh=800 → 500, что выше верхней границы `#bottom-bar` (620px = 800-180).
- Дополнительно `PARTY_TOP_Y` остаётся 80, `PARTY_PREFERRED_STEP` 118 → при 5 героях span = 4×118 = 472, безопасный диапазон 500-180=320 → step остаётся 118, span умещается. При 6 героях — span=5×118=590 > 320, step сжимается до 64, что читаемо.
- Альтернатива: динамически отступать от `#bottom-bar` через `getComputedStyle(document.getElementById('bottom-bar')).height`. Это точнее, но добавляет coupling между layout и DOM. Для спринта — статичная константа с комментарием-инвариантом.

### 4. Что НЕ делаем

- Не меняем `#bottom-bar` высоту по умолчанию (180px) — это влияет на боевой режим.
- Не убираем `#battle-script-panel` целиком — он нужен в бою для flow-скрипта.
- Не переносим весь `arenaPrepScreen` в `index.html`-структуру — overlay остаётся, но использует существующие DOM-узлы (`#battle-script-panel`, `#tab-party`) вместо своих.
- Не трогаем `flowRenderer.ts` — он остаётся для боя.
- Не вводим `PrepModel` единую state-модель — это backlog `prep-model-unify`; спринт ограничивается layout-рефактором.

## Реализация

Вероятные узлы:

- `src/ui/arenaPrepScreen.ts` — удалить `rightPanel` overlay и `renderComposition` из правой панели; inspector героя рендерить в `#battle-script-flow`; навешивать класс `planning-mode` на `#battle-script-panel` через `uiManager.enterPlanningMode()`; оставить overlay только для `inspectCard` (canvas-hover угрозы) и `#tab-party` wiring.
- `src/ui/uiManager.ts` — `enterPlanningMode`/`exitPlanningMode` получают аргументы для заполнения `#tab-party` (или новый метод `fillPartyTabForPrep`); добавить `initRightPanelResizeHandle` по образцу `initResizeHandle`; persist ширины в `playerSettings`.
- `index.html` — CSS: `#battle-script-panel.planning-mode { width: var(--prep-right-panel-width, 380px); bottom: calc(var(--bottom-bar-height, 180px) + 8px); }`; drag-resize handle добавляется в `#battle-script-panel` (левый край).
- `src/core/levelManager.ts` — `PARTY_BOTTOM_PADDING = 200` + комментарий-инвариант про `#bottom-bar` высоту.
- `src/core/playerSettings.ts` — новое поле `prepRightPanelWidth` (default 380, min 280, max 600).
- `src/tests/e2e/arena-battle-prep.spec.ts` — новые кейсы: состав в `#tab-party`, drag-resize правой панели (mousedown/mousemove на handle), видимость 5 героев при `#bottom-bar` (boundingbox не пересекается).
- `src/tests/e2e/helpers.ts` — если `navigateToBattle` ожидал состав в правой панели, обновить селектор на `#tab-party`.

## Архитектурный план

- **Затронутые системы:**
  - `src/ui/arenaPrepScreen.ts` — основной рефактор: `rightPanel` overlay убирается, inspector переезжает в `#battle-script-flow`, composition-выбор переезжает в `#tab-party` через `uiManager`.
  - `src/ui/uiManager.ts` — `enterPlanningMode`/`exitPlanningMode` становятся stateful: принимают party-data, заполняют `#tab-party`, навешивают `planning-mode` класс на `#battle-script-panel`. Добавляется `initRightPanelResizeHandle`.
  - `index.html` — CSS для `#battle-script-panel.planning-mode` + новый drag-resize handle (`#right-panel-resize-handle`).
  - `src/core/levelManager.ts` — `PARTY_BOTTOM_PADDING` bump + комментарий.
  - `src/core/playerSettings.ts` — новое persist-поле.
  - E2E `arena-battle-prep.spec.ts`, `helpers.ts`.
- **Границы:**
  - `arenaPrepScreen` остаётся владельцем бизнес-логики prep (selectedIds, focusedCharId, autoMode, inspector content, threat-card hover). Но он перестаёт владеть layout-overlay: правая панель и состав переезжают в существующие DOM-узлы `index.html`.
  - `uiManager` становится владельцем planning-режимного layout: `#battle-script-panel.planning-mode` + `#tab-party` заполнение. Это расширение его текущей ответственности (`enterPlanningMode` уже существует), не новая система.
  - `levelManager` владеет layout-константами спавна; `PARTY_BOTTOM_PADDING` остаётся статичной константой с инвариантом в комментарии (связь с `#bottom-bar` height), не вычисляется динамически — чтобы не плодить DOM-coupling.
  - `flowRenderer` не трогается; используется только в бою через `battleScriptFlow`.
- **Новые/общие модули:**
  - Не создаются. `initRightPanelResizeHandle` живёт в `uiManager.ts` рядом с `initResizeHandle` (DRY: можно вынести `createVerticalResizeHandle(el, opts)` helper, но для одного нового handle — избыточно; решение в dev).
  - `prepSharedControls.ts` (Sprint 40) не трогается.
- **DOM/атрибуты:**
  - `#battle-script-panel.planning-mode` — новый CSS-класс, distinguishes planning vs battle.
  - `#right-panel-resize-handle` — новый DOM-узел (левый край `#battle-script-panel`), `cursor: ew-resize`.
  - `#tab-party` в planning-режиме содержит карточки с теми же `data-prep-char="<charId>"` что и раньше (Sprint 40 invariant сохраняется); `data-arena-prep-char` alias больше не нужен (был transition).
  - `data-prep-inspector-mode`, `data-prep-template`, `data-prep-threat-mode` (Sprint 40) сохраняются.
- **Последовательность:**
  1. `PARTY_BOTTOM_PADDING` bump + unit-тест на видимость 5 героев — атомарно, не трогает UI.
  2. CSS + drag-resize handle для `#battle-script-panel` (`initRightPanelResizeHandle` + `playerSettings.prepRightPanelWidth`) — без изменения содержимого, просто resize работает.
  3. `uiManager.enterPlanningMode(partyData)` / `fillPartyTabForPrep` — заполняет `#tab-party` карточками; `exitPlanningMode` отчищает.
  4. `arenaPrepScreen` — удалить `rightPanel` overlay, рендерить inspector в `#battle-script-flow`, навешивать `planning-mode` на `#battle-script-panel`, перенести composition в `#tab-party` (через колбэки `onFocusCharacter`/`onSelectionChanged`).
  5. E2E — новые кейсы + обновить `helpers.ts` если нужно.
- **Параллелить можно:** 1 и 2 независимы (layout-константа vs CSS/handle), но 3-4 строго последовательны (общий `arenaPrepScreen` + `uiManager` wiring). В одном worktree — последовательно по списку.
- **Нельзя делать:**
  - Не менять `#bottom-bar` высоту или `bottom-resize-handle` — это боевой контракт.
  - Не убирать `#battle-script-panel` целиком — нужен в бою.
  - Не показывать flow-скрипт в planning-режиме (только inspector).
  - Не вводить `PrepModel` класс или новый overlay-слой.
  - Не трогать `scriptEditorControls`/`prepSharedControls` — Sprint 39/40 invariant сохраняется.
  - Не переносить `arenaPrepScreen` в `index.html`-структуру как persistent DOM — он остаётся overlay, использующим существующие узлы.
- **Документация:**
  - `docs/ARCHITECTURE.md` — обновить описание `arenaPrepScreen.ts` (правая панель = `#battle-script-panel.planning-mode`, состав в `#tab-party`), `uiManager.ts` (planning-режим заполняет `#tab-party` + resize handle).
  - `docs/architecture/decision-log.md` — новая запись `accepted`: «arena-prep layout ownership: `arenaPrepScreen` владеет бизнес-логикой prep, `uiManager`+`index.html` владеют layout-контейнерами (правая панель, `#tab-party`)». Это фиксирует, что будущие prep-экраны не создают свои overlay-панели, а используют существующие.
  - Если `data-arena-prep-char` alias окончательно снимается — отдельная запись `supersedes` к Sprint 40 decision-log entry.
- **Архитектурные тесты/guardrails:**
  - E2E: в planning-режиме `#battle-script-panel` имеет класс `planning-mode` и не содержит `.flow-rule` (flow скрыт).
  - E2E: `#tab-party` содержит `[data-prep-char]` для каждого unlocked героя; клик меняет `focusedCharId` в inspector (`#battle-script-flow`).
  - E2E: drag-resize handle `#right-panel-resize-handle` меняет `#battle-script-panel` width в пределах [280, 600]; после reload ширина persist-ится из `playerSettings.prepRightPanelWidth`.
  - E2E: при 5 героях (L3, `selectedCharIds = ['archer','healer','paladin','zara','kaios']`) нижний ряд не пересекает boundingbox `#bottom-bar`.
  - E2E: существующие 83 теста остаются зелёными (включая `target-priority-and-actions.spec.ts` — он использует `showPreparationScreen` для sandbox, не arena-prep; но проверка, что аренa-prep inspector работает, остаётся).

## Тест-кейсы

### Тест-кейсы для пользователя (закрываются на приёмке)

- [ ] На арене L1 в planning-режиме правая панель (`#battle-script-panel.planning-mode`) показывает inspector героя (имя/статы/экип/пассив + priority editor + templates в auto-mode); flow-скрипт `.flow-rule` НЕ виден.
- [ ] На арене L3 (5 героев: archer, healer, paladin, zara, kaios) в `#tab-party` видны 5 карточек `[data-prep-char]`; клик по каждой переключает фокус в inspector; выбранные герои отмечены `✓`.
- [ ] Drag-resize handle `#right-panel-resize-handle` на левом краю `#battle-script-panel`: перетаскивание меняет ширину панели в пределах [280, 600]; после reload ширина восстанавливается.
- [ ] На арене L3 при 5 героях нижний ряд (например, kaios) не перекрывается `#bottom-bar` — boundingbox героя выше верхней границы `#bottom-bar`.
- [ ] На арене L1 manual-mode (`autoMode=false`) inspector в правой панели показывает только имя/статы/экип/пассив (без priority editor/templates); auto-mode раскрывает полный inspector (Sprint 40 invariant сохраняется).
- [ ] Locked-герои в `#tab-party` disabled и показывают текст «Открывается после ур. X» или «Нанимается за N эсс.».
- [ ] Full `npm run test:e2e` зелёный; `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

### Граничные кейсы

- [ ] При ширине правой панели 280px (min) inspector не разрывается: priority editor и templates умещаются или скроллятся.
- [ ] При ширине 600px (max) inspector не растягивает action-блоки на всю ширину (Sprint 38/39 compact-layout invariant сохраняется).
- [ ] `openWorkshop` из planning-режима: после возврата `#tab-party` и `#battle-script-panel.planning-mode` пере-рендерятся; ширина панели сохраняется.
- [ ] При переходе из planning в battle (`enterBattleMode`) класс `planning-mode` снимается, `#battle-script-panel` возвращает боевой width 220px, `#tab-party` отчищается от prep-карточек.

## Открытые вопросы

- **Threats-секция:** остаётся в правой панели над inspector (compact chip) или переезжает в `#tab-party` под состав? PM-рекомендация — в правой панели наверху, т.к. это «угрозы и цели», а не состав. Решается в dev.
- **`initPartyTab` reuse:** текущий `initPartyTab` (`uiManager.ts:552`) заточен под battle-режим (показывает HP-бары, скиллы). Для planning-режима нужны другие карточки (статы + toggle выбора + locked-state). Создавать отдельный `fillPartyTabForPrep` или расширять `initPartyTab` флагом `mode: 'battle' | 'prep'`? PM-рекомендация — отдельный метод, чтобы не смешивать контракты.
- **`PARTY_BOTTOM_PADDING` динамически vs статично:** статичная 200px проще, но если игрок resize-ит `#bottom-bar` до 500px, снова пересечение. Динамическое вычисление точнее, но добавляет coupling. PM-рекомендация — статичная с инвариантом в комментарии и TODO в backlog `dynamic-party-layout`; не блокирует dogfooding.
- **`#battle-script-panel.planning-mode` width persist:** сохранять в `playerSettings` или LocalStorage напрямую? `playerSettings` уже имеет `battleSpeed` — это правильное место.

## Исход

Сработало по автоматической проверке: E2E покрывает состав в `#tab-party` (5 героев на L3), drag-resize правой панели с persist ширины в `playerSettings.prepRightPanelWidth`, видимость нижнего ряда героев выше `#bottom-bar` (boundingbox не пересекается), скрытие `.flow-rule` в planning-режиме. `fillPartyTabForPrep` реализован отдельным методом (PM-рекомендация), `PARTY_BOTTOM_PADDING=200` статично с комментарием-инвариантом, threats остались в правой панели над inspector. Ручной dogfooding на L3 с 5 героями — отдельный шаг после merge.
