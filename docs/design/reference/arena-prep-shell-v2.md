---
priority: P1
epic: core-loop-2
tags: [ui, editor, combat, tech-debt]
size: L
status: done
---

# arena-prep-shell-v2 — вставка подготовки к бою v2

Исход: dogfooding-блокеры Sprint 39 на арене-prep закрыты контрактом и UX-слоем. Реализованы все 6 подзадач (B2 → B1 → B3 → A3 → A1 → A2). Success-метрика «dogfooding 1–2 мин проходит без блочных триков» подтверждается автотестами: manual-mode прячет priority/rules/templates, auto-mode раскрывает priority editor + 4 шаблона, клик по уже выбранному герою не пере-загружает уровень, per-entity карточка угрозы отличает двух Громил на L4. Финальное dogfooding-подтверждение пользователем — отдельный шаг после приёмки спринта.

## Проблема

После Sprint 38–39 аренa-prep материализовался (`src/ui/arenaPrepScreen.ts:656`), shared редактор скриптов выделен в `scriptEditorControls.ts`, но контейнер остался два продукта:

- **PT 2026-06-20 owner-script-editor-followup** #2-#9: на арене нет кнопок шаблонов скриптов (`Ротация скиллов`, `Фокус слабейшего`, `Антихилер`), которые раньше были в `preparationScreen.ts:245-267` sandbox-экрана; inspector героя при ручном режиме показывает priority/rules даже когда игрок нажал «Вручную» — `renderHeroInspector` (`arenaPrepScreen.ts:226`) не проверяет `autoMode`; состав отряда спрятан в самом низу правой панели, а «Угрозы» — сверху.
- **Архитектурный баг**: `notifySelectionChanged` в `arenaPrepScreen.ts:480` вызывается на каждый клик героя, даже если состав не изменился → `main.ts:229` пере-загружает `levelManager.loadLevel` → entity-id пере-даются → `pinnedEnemyId` инвалидируется; `getEnemyCardForEntity` в `main.ts:224-228` мапит entity→card по имени-строке, что ломается при двух врагах с одинаковым `name`.
- **Дублирование UI**: footer-блок «ФОКУС ГЕРОЯ» (`arenaPrepScreen.ts:503-517`) повторяет `renderHeroInspector` выше; стационарный список threats в правой панели + hover-card на canvas показывают одни и те же данные разными способами.
- **Расщепление DOM-конракта**: после спринта 4998 в `arenaPrepScreen` держит `data-arena-prep-char`, `data-prep-char`, `data-prep-enable-priority`, `data-prep-add-priority`, `data-hero-script-inspector`, `data-enemy-scene-card`, `data-enemy-ai-card`, `data-prep-hero-preview`, а E2E `arena-battle-prep.spec.ts:396` использует `[data-arena-prep-char="archer"]`, а `target-priority-and-actions.spec.ts` — другой набор. Соглашение спринта 39 (общий `data-priority-*`/`data-rule-*`) соблюдается на уровне строк, но контейнеры расут собственные атрибуты.

Сигналы: [PT 2026-06-20 owner-script-editor-followup](../../playtests/2026-06-20-owner-script-editor-followup.md), [PT 2026-06-20 owner redesign](../../playtests/2026-06-20-owner-redesign.md), friction log 2026-06-21 Sprint 39 (e2e 76/76 зелёные, но ручное dogfooding не пройдено).

## Гипотеза и success-метрика

Верим, что после утреннения контейнера аренa-prep (`inspector mode-aware` + `templates back` + `layout reorder` + `footer cleanup`) и починки контракта (`selection-events split` + `entity→card stable mapping` + `threat-card single builder` + `dom-attribute unify`) dogfooding 1–2 минуты на аренa-prep проходит без блочных триков: игрок нажимает «Вручную» — видит только статы; переключает «Скрипты» — раскрывается priority editor и кнопки шаблонов; кликает по другому герою без пере-загрузки уровня.

Success:
- на арене «Вручную» inspector показывает только имя/класс/статы/экипировку/пассив, без priority editor и блока rules;
- на арене «Скрипты» inspector раскрывает `P1/P2/P3` priority editor (через shared `createEditablePriorityList`) и кнопки 3+1 шаблонов (`Стартовый фокус`, `Ротация скиллов`, `Фокус слабейшего`, `Антихилер`) — все переиспользуют `RULE_TEMPLATES`/`createTemplateScript` из `src/core/ruleTemplates.ts`;
- состав отряда в правой панели идёт сразу после шапки, inspector — за составом, угрoзы — в виде компактного chip-списка (или канвас-hover), а footer не дублирует inspector;
- клик по уже выбранному герою, который не меняет состав, **не** пере-загружает уровень и не инвалидирует `pinnedEnemyId`;
- E2E `arena-battle-prep.spec.ts` проходит и на «Вручную» (нет priority editor), и на «Скрипты» (виден priority editor + кнопки шаблонов), и на фокусе без пере-загрузки (нет нового `loadLevel` события);
- full `npm run test:e2e` остаётся зелёным; `npm run lint:process` зелёный (все `needs-architecture` планы присудствуют).

## Решение

Спринт разделяется на два параллельных потока после общего `scaffold`-шага.

### Поток A — продуктовый UX (3 подзадачи, P0/P1)

**A1. Inspector mode-aware.** `renderHeroInspector` ветвится по `autoMode`:
- `manual` → компактная карточка: имя/класс/ур., статы (HP/ATK/DEF/КД), экипировка, пассив. Блоков «ПРИОРИТЕТЫ ЦЕЛЕЙ» и «ПРАВИЛА» нет.
- `auto` → всё вышеперечисленное + priority editor (через shared `createEditablePriorityList` mode='compact') + строки rules (только для чтения, по образцу legacy `arenaPrepScreen.ts:296-309`) + кнопка «Открыть в редакторе» только если rules > 3 или игрок нажал «Расширенный редактор».

**A2. Templates back.** В auto-mode в inspector добавляется блок «Шаблоны» (3+1 кнопок), переиспользующий `RULE_TEMPLATES`/`createTemplateScript`:
- `starter_focus` (существующий onboarding-блок остаётся, если это первый визит);
- `skill_rotation` — «Ротация скиллов»;
- `focus_weakest` — «Фокус слабейшего»;
- `anti_healer` — «Антихилер».

Клик по шаблону вызывает `persistScript(charId, createTemplateScript(templateId, charId, makePriorityId))`, как уже сделано в `preparationScreen.ts:259-265`. DOM: `data-prep-template="<templateId>"` — стабильный для E2E.

**A3. Layout reorder + footer cleanup.** Новая вертикаль правой панели:
1. `header` (шапка + кнопка «← Назад» + workshop-чипы);
2. `composition` (состав отряда, был в самом низу — подымаем);
3. `heroInspector` (по фокусу);
4. `threats` (compact chip-список, был в середине — ужимаем);
5. `footer` (mode-toggle + «В бой» + краткий hint, без дублирующего блока «ФОКУС ГЕРОЯ»).

Locked-герои в `composition` (реком. 6 из PM-ревью) — откладываем в `P2` этого же спринта, если вмести; иначе в backlog.

### Поток B — архитектурные баг/контракт (3 подзадачи, P1/P2)

**B1. Selection events split.** В контракте `arenaPrepScreen`/`main.ts` разделяются:
- `onSelectionChanged` — вызывается только когда `Set<string>` действительно изменился (add/delete).
- `onFocusCharacter` — вызывается при смене фокуса, **не** пере-загружает `levelManager.loadLevel`.
- Внутри `arenaPrepScreen` в кэшируется сравнение: `prevSelectedIds` vs `newSelectedIds` → если `Set` равен, в `onSelectionChanged` не идём.

Готовит right-of-way: в `main.ts:229` `onSelectionChanged` убирается из пути «фокус по клику без изменения состава».

**B2. Entity→card stable mapping.** В `main.ts:224` замена строк-маппинга на `levelManager.getEnemyCardByEntityId(entityId)`:
- `levelManager` при `loadLevel` сторит `Map<entityId, enemyCardId>` (или `Map<entityId, LevelEnemyCard>`) и пере-отдаёт его при пере-загрузке.
- `arenaPrepScreen` принимает `getEnemyCardForEntity: (entityId) => LevelEnemyCard | null` — не меняется; но реализация в `main.ts` переходит на stable-id mapping вместо имени-строки.
- Если `loadLevel` пере-даёт entity-id (B1 убирает не нужные пере-загрузки, но если уровень пере-загружается — состав, карта идёт `loadLevel` → хеш пересчитается в одном месте).

**B3. Threat-card single builder.** Создать в `scriptEditorControls.ts` (или в новом `prepSharedControls.ts`, если `scriptEditorControls` уже не Ihxняет не только скрипт) `createThreatCard(enemy: LevelEnemyCard, mode: 'compact' | 'scene'): HTMLElement`:
- `mode: 'compact'` — chip в правой панели;
- `mode: 'scene'` — canvas-hover-card (сейчас `inspectCard` в `arenaPrepScreen.ts:154`).
- Источник один: `LevelEnemyCard` из `levelManager`, как и сейчас.
- `inspectCard` в аренa-prep заменяется на вызов `createThreatCard(enemy, 'scene')`. `enemyList` в `threats`-секции — на `createThreatCard(enemy, 'compact')`. Этим закрывается PM-рекомендация 3 + 21 (нет двух паралельных отрисовок).

### Не перетягиваем в этот спринт

- `PrepModel` единая state-модель для аренa + sandbox (PM-реком. 9, 14) — `P2/P3`, backlog `prep-model-unify`. Он иррelevantant для этого UX-прохода, но самост-.952 в отельный tech-спринт.
- `ARENA_PREP_FOCUS_CHARACTER_EVENT` dual channel (реком. 16) — `P3`, backlog, не блокирует dogfooding.
- `shared layout config` (реком. 17) — `P3`, backlog.
- Locked-герои в collapse — `P2`, внутри этого спринта если вмести; иначе — backlog `prep-composition-locked-collapse`.

## Реализация

Вероятные узлы:

- `src/ui/arenaPrepScreen.ts` — ядро преобразований: `renderHeroInspector` ветвится по `autoMode` (A1), блок шаблонов добавляется в auto-mode (A2), правая панель пере-кладывается (A3), дублирующий блок «ФОКУС ГЕРОЯ» убирается из `footer` (A3), `notifySelectionChanged`/`onFocusCharacter` разделяется с кэшем `prevSelectedIds` (B1), `inspectCard` переходит на `createThreatCard` (B3).
- `src/ui/scriptEditorControls.ts` или новый `src/ui/prepSharedControls.ts` — `createThreatCard` builder (B3). Если внутри `scriptEditorControls`, обновить `docs/ARCHITECTURE.md` с расширением ответственности.
- `src/main.ts` — `onSelectionChanged` от аренa-prep больше не пере-загружает уровень при простом фокусе (B1); `getEnemyCardForEntity` переходит на `levelManager.getEnemyCardByEntityId` (B2).
- `src/core/levelManager.ts` — `loadLevel` сторит `Map<entityId, LevelEnemyCard>` (или аналогичный), отдаёт публично через `getEnemyCardByEntityId(entityId): LevelEnemyCard | null` (B2).
- `src/core/ruleTemplates.ts` — не трогается; `RULE_TEMPLATES` и `createTemplateScript` уже есть. Только используется.
- `src/tests/e2e/arena-battle-prep.spec.ts` — новые кейсы: manual-режим не показывает priority editor; auto-режим показывает 4 кнопки шаблонов; клик по уже выбранному герою не вызывает `loadLevel` (через подписку на события `levelManager` или stub-observer).
- `src/tests/e2e/target-priority-and-actions.spec.ts` — остаётся зелёным; если меняется DOM-атрибут template-кнопки (`data-prep-template`), синхронно обновить селектилы.

## Архитектурный план

- **Затронутые системы:** `src/ui/arenaPrepScreen.ts` (контейнер + DOM), `src/ui/scriptEditorControls.ts` (или новый `prepSharedControls.ts` — `createThreatCard`), `src/main.ts` (wiring), `src/core/levelManager.ts` (entity→card mapping), E2E `arena-battle-prep.spec.ts` + `target-priority-and-actions.spec.ts`.
- **Границы:**
  - `arenaPrepScreen` владеет контейнером/вертикалью; не создаёт локальных priority/rule/threat builders — всё через shared слой. `autoMode` становится входом `renderHeroInspector`, а не локальным полем, влияющим только на кнопку.
  - `levelManager` владеет `Map<entityId, LevelEnemyCard>`, живущим до следующего `loadLevel`; не отдаёт наружу `getEnemyCardByName` (отменяется в этом спринте; если в других местах используется — перенос на stable mapping или пометить deprecated).
  - `scriptEngine`/`ruleTemplates` — не трогаются; `RULE_TEMPLATES` остаются публичным контрактом для UI.
  - `nodeEditor`, `preparationScreen`, `flowRenderer` — не трогаются в этом спринте; они не в хону dogfooding-флоу (sandbox = 999; не является основной стезей игрока).
- **Новые/общие модули:**
  - `createThreatCard(enemy, mode)` — либо в `src/ui/scriptEditorControls.ts` (расширение ответственности с переименованием в `src/ui/prepSharedControls.ts`), либо в `src/ui/prepSharedControls.ts` (новый файл). Решается при старте dev: если в `scriptEditorControls` уже есть подрежимные builders типа `createEditablePriorityList` — `createThreatCard` логичен рядом; иначе — отдельный `prepSharedControls.ts`. Предпочтительнее второй: `scriptEditorControls` уже 548 LOC, ещё один builder может сделать его нечитаемым.
  - `levelManager.getEnemyCardByEntityId(entityId): LevelEnemyCard | null` — новый публичный метод. Реализация: после `loadLevel` (с `startBattle: false`) собирается `Map<entityId, LevelEnemyCard>` по `entity.getComponent<NameComponent>('name')?.name` → `getLevelEnemyCardByName` (костыль перехода). Прямой маппинг вместо имени-строки — `entityId` остаётся ключом; одинаковые имена не ломают маппинг.
- **DOM/атрибуты:**
  - Стабилизируется: `data-prep-char="<charId>"` — общий для аренa-prep и sandbox-prep; `data-arena-prep-char` остаётся как **alias** на `data-prep-char` (attr выставляется тот и другой; либо E2E-селектор обновляется на `data-prep-char`). Решение в этом спринте: выставляются **оба** атрибута; E2E переписывается на `data-prep-char` как primary. Это «переходный период» по decision-log Sprint 39 (DOM-контракт).
  - Новые: `data-prep-template="<templateId>"` — кнопки шаблонов; `data-prep-inspector-mode="manual|auto"` — inspector mode; `data-prep-threat-mode="compact|scene"`.
  - Не меняются: `data-priority-id`, `data-priority-index`, `data-rule-id`, `data-script-mode` (Sprint 39 invariant).
- **Последовательность:**
  1. B2 (`levelManager.getEnemyCardByEntityId`) — атомарно, без правки UI; можно начать первым, отелями есть unit-тест на stable mapping при одинаковых `name`.
  2. B1 (`notifySelectionChanged`/`onFocusCharacter` split + кэш `prevSelectedIds`) — правка в `arenaPrepScreen` + `main.ts`, связана с B2 (новая пере-загрузка при изм. состава не должна инвалидировать mapping).
  3. B3 (`createThreatCard` builder) — атомарно, но правит и `arenaPrepScreen` (замена `inspectCard` и `enemyList`). Запускается после B1, чтобы на этой ветке `pinnedEnemyId` уже не инвалидировался на каждый клик.
  4. A3 (layout reorder + footer cleanup) — правки разметки правой панели, после B3 (иначе `threats`-секция уже не на том месте).
  5. A1 (`renderHeroInspector` mode-aware) — после A3 (inspector на нужном месте).
  6. A2 (templates back) — последним, после A1 (inspector уже mode-aware; кнопки добавляются в auto-mode).
- **Параллелить можно:** B2 (levelManager) не трогает UI; A2-A3 — трогают только `arenaPrepScreen` и оба строятся на уже отвязанном контексте (A3 — layout, A2 — inspector в auto-mode). Решение: внутри одного worktree всё последовательно по списку; параллельные worktree-волны не нужны (зависимости по файлу `arenaPrepScreen.ts`).
- **Нельзя делать:**
  - Не добавлять новые типы условий/действий/приоритетов в `scriptEngine` — шаблоны переиспользуются как есть.
  - Не унифицировать `arenaPrepScreen` и `preparationScreen` в один экран — это `PrepModel` backlog.
  - Не вводить `PrepModel`/`PrepInspectorState` как класс — оставляем процедурный state внутри `showArenaPrepScreen`. Унификация — в backlog.
  - Не трогать `nodeEditor`, `flowRenderer`, `uiManager` — вне скоупа.
  - Не добавлять новую систему analytics/событий — `emitEditorOpened` остаётся.
- **Документация:**
  - `docs/ARCHITECTURE.md` — если `createThreatCard` уходит в новый `prepSharedControls.ts`, добавить файл в структуру; если в `scriptEditorControls` — расширить описание.
  - `docs/architecture/decision-log.md` — запись `accepted` про DOM-attribute унификацию: `data-prep-char` — primary, `data-arena-prep-char` — alias на переходный период (до Sprint 41+). Не «суперсед» инварианта Sprint 39, а его расширение.
  - Если `levelManager.getEnemyCardByName` остаётся (для обратной совместимости с `level-preview-enemy-roles` или в дес. репль) — пометить deprecated.
- **Архитектурные тесты/guardrails:**
  - E2E `arena-battle-prep.spec.ts`: manual-режим — `[data-prep-inspector-mode="manual"]` не содержит `[data-priority-id]`; auto-режим — `[data-prep-inspector-mode="auto"]` содержит и priority editor, и `[data-prep-template]` 4 шт.
  - E2E: клик по уже выбранному герою (например, `archer`, когда `selectedIds` = `{archer, healer}`) **не** ведет к новому `loadLevel` событию — через стаб/обсёрвер в `levelManager`-mock-тайл или через слушание `ecs.getEntities().length` (не растёт; id не меняются).
  - E2E: hover по Громиле с повторным кликом по союзнику без изм. состава — `pinnedEnemyId` не теряется (карточка видна).
  - E2E: `createThreatCard` в compact-mode и scene-mode показывает один и тот же `LevelEnemyCard` → текст `enemy.summary` одинаковый в обоих местах DOM.

## Тест-кейсы

### Тест-кейсы для пользователя (закрываются на приёмке)

- [ ] На арене L1 (defaultAutoMode=true) при `autoMode=true` в inspector героя видны `P1`/`P2` priority editor и 4 кнопки шаблонов (`Стартовый фокус`, `Ротация скиллов`, `Фокус слабейшего`, `Антихилер`); клик по «Ротация скиллов» добавляет 3+ правил use_skill по готовности и отображает их в rules-preview.
- [ ] На арене L1 переключение «Вручную» → inspector не показывает priority editor и блок rules; видны только имя/класс/ур., статы (HP/ATK/DEF/КД), экипировка, пассив.
- [ ] На арене L2 при `autoMode=true` клик по `{archer, healer}` в составе от не меняет состав → `loadLevel` не пере-загружается (нет нового `levelManager`-события), `pinnedEnemyId` остаётся; статистика экрана без мерцания.
- [ ] Hover по врагу на canvas + клик по другому врагу: карточка угрозы последовательно показывает данные обоих, берёт их из `levelManager.getEnemyCardByEntityId`, а не из строки `name`.
- [ ] На арене с двумя врагами с одинаковым `name` (например, 2 «Громила») hover/click по каждому показывает корректную карточку конкретного врага, а не первую по имени.
- [ ] В правой панели состав отряда идёт сразу после шапки; inspector — за составом; «Угрозы» — компактным chip-списком, без избыточного дублирования с canvas-hover; footer не дублирует inspector «ФОКУС ГЕРОЯ».
- [ ] Full `npm run test:e2e` остаётся зелёным; `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

### Граничные кейсы

- [ ] На арене L1 (fresh профиль, `showFirstEditorTutorial=true`) `starter_focus`-блок не дублируется в auto-mode: либо onboarding-блок виден первым (если тьюториал не пройден), либо кнопка `starter_focus` в общем блоке шаблонов — но не два блока одновременно.
- [ ] После `openWorkshop` и возврата в аренa-prep inspector пере-загружает статы (через `render()` после `openWorkshop`-resolve), кнопки шаблонов не теряются, `appliedTemplates`-флаг сохраняется.
- [ ] `pinnedEnemyId` после пере-выбора состава (когда `loadLevel` оправдан) обновляется на первый враг из нового состава, а не зависает на старом entity-id.

## Открытые вопросы

- Куда класть `createThreatCard`: в `scriptEditorControls.ts` (расширение) или в новый `prepSharedControls.ts` (отдельный)? PM-рекомендация — отдельный, чтобы `scriptEditorControls` не разрастался за пределы редактора скриптов. Решается архитектором на старте dev.
- `data-arena-prep-char` — оставляем как alias или убираем в этом спринте? Если убираем — нужно в этом же спринте перевести E2E на `data-prep-char`. PM-рекомендация — перевести E2E и убрать alias, чтобы не растить переходный период.
- `starter_focus`-onboarding-блок и `starter_focus`-кнопка в блоке шаблонов — показывать оба, или если тьюториал пройден (`roster.hasSeenFirstEditorTutorial()`), то только кнопку? PM-рекомендация — только кнопку после тьюториала; до — только onboarding-блок (как сейчас).
