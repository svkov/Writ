---
priority: P1
epic: core-loop-2
tags: [ui, combat, editor, onboarding, tech-debt]
size: L
status: done
---

# arena-prep-fixes-v4 — баги из плейтеста после Sprint 41

Исход: Sprint 42 (feat/sprint-42, коммиты c3ed0c3 → fcdbe5d). Все 9 багов закрыты, E2E-покрытие в `src/tests/e2e/sprint42.spec.ts` (9 тестов). Инвариант first-auto-win level gate зафиксирован в `docs/architecture/decision-log.md`.

## Проблема

Owner dogfooding Sprint 41 (2026-06-21, после merge в main) нашло 9 проблем. Группирую по корневым причинам:

### Группа A: правая панель не адаптируется к нижней (2 бага)

1. **Drag-resize правой панели ломается при скролле в самый низ.** `#right-panel-resize-handle` (`index.html`, Sprint 41) позиционирован статично; при скролле контента `#battle-script-panel` handle уходит из зоны клика. Ожидание: handle всегда доступен на левом краю панели.
2. **Правая панель не «приклеена» к `#bottom-bar`.** CSS `#battle-script-panel.planning-mode { bottom: calc(#bottom-bar height + 8px) }` вычисляется один раз; при drag-resize `#bottom-bar` (через `#bottom-resize-handle`, `uiManager.ts:122`) правая панель не обновляет `bottom`. Ожидание: правая панель динамически следует за высотой нижней.

### Группа B: speed-кнопки запускают бой (1 баг)

3. **Клик по `.speed-btn` в planning-режиме продолжает бой.** `uiManager.initSpeedControls` (`uiManager.ts:216`) навешивает обработчик без проверки `planningPreviewActive`. `setTimeScale` (`uiManager.ts:230`) меняет скорость, но `planningPreviewActive = true` в `main.ts:205` уже выставлен, и снятие паузы (speed > 0) активирует game loop. Ожидание: в planning-режиме speed-кнопки меняют только `timeScale` (для будущего боя), но НЕ снимают паузу планирования.

### Группа C: состав отряда — toggle и canvas-click (2 бага)

4. **Повторный клик по выбранному герою в `#tab-party` не убирает его из отряда.** `fillPartyTabForPrep` (`uiManager.ts:730`) вызывает `callbacks.onCardClick(card.charId, true)` — второй аргумент `true` = «всегда выбирать». В `arenaPrepScreen.ts:249` `selectedIds.add(charId)` без проверки `has` → toggle не работает. Ожидание: повторный клик по выбранному убирает его (если `selectedIds.size > 1`).
5. **Клик по персонажу на canvas во вкладке `E — Отряд` не проваливается в тактику.** `inputSystem.onAllySelected` (`main.ts:125`) вызывает `focusPartyMember(charId)` — фокус есть, но вкладка остаётся на `E`. Ожидание: клик по союзнику на canvas в planning-режиме переключает на вкладку скрипта (или эквивалент — раскрывает inspector справа, если он скрыт).

### Группа D: лишний блок угрозы (1 баг)

6. **Блок «Угрозы и цели» в правой панели дублирует canvas-hover.** Sprint 40 оставил compact threats в правой панели над inspector (PM-рекомендация из `arena-prep-shell-v2.md`). На практике hover/click по врагу на canvas уже показывает карточку — стационарный блок избыточен. Ожидание: убрать стационарный блок, оставить только canvas-hover (как в дизайне `arena-battle-prep.md`).

### Группа E: шаблоны скриптов хардкодят Лиру (1 баг)

7. **`starter_focus` всегда выставляет `precise_shot`.** `createTemplateScript` (`ruleTemplates.ts:53-54`) хардкодит `skill_id: 'precise_shot'` — это скилл Лиры (archer). Для healer/paladin/zara/kaios этот skill_id не существует → правило никогда не сработает. `skill_rotation` корректно использует `getCharacterSkillDefs(charId)`, но `starter_focus` — нет. Ожидание: `starter_focus` использует первый доступный скилл героя из `getCharacterSkillDefs(charId)` (или explicit mapping по классу).

### Группа F: плашка «ты автоматизировал бой» на L6 (1 баг, системный)

8. **`shouldCelebrateFirstAutoWin` не привязан к уровню.** `firstAutoWin.ts:13` проверяет `automationUnlocked && wonWithoutInput && scriptRunning && !firstAutoWinShown` — но НЕ проверяет `levelId`. Плашка срабатывает на первом авто-выигрыше ANY уровня (включая L6 Главы 2), если игрок не видел её раньше. Раньше «чинили» патчем — снова ломается. Ожидание: плашка показывается ТОЛЬКО после L3 (уровень, на котором открывается автоматизация, `AUTOMATION_UNLOCK_LEVEL_ID`), и никогда после. Нужен инвариант в `decision-log`, чтобы перестать «чинить» одно и то же.

### Группа G: Натиск (endless) использует старую подготовку (1 баг)

9. **Sandbox/endless всё ещё использует `showPreparationScreen` (modal).** `main.ts:171` для `node.levelId === 999` вызывает старый modal-экран, а не арену-prep. После Sprint 38-41 аренa-prep стал основным UX, и старый modal выглядит чужеродно. Ожидание: Натиск использует тот же аренa-prep flow (`showArenaPrepScreen`), что и story-режим, с адаптацией под endless-специфику (auto-restart toggle, состав из всех разблокированных).

Сигналы: owner dogfooding 2026-06-21 после merge Sprint 41. Баги 3, 8 — регрессии (исправлялись ранее); 8 — третий раз ломается, нужен системное решение.

## Гипотеза и success-метрика

Верим, что после fixes: правая панель динамически следует за `#bottom-bar` (resize + скролл не ломают handle), speed-кнопки в planning безопасны, toggle состава работает, canvas-click проваливается в тактику, threats убраны из правой панели, `starter_focus` адаптивен к герою, плашка first-auto-win срабатывает строго после L3 (инвариант), а Натиск использует аренa-prep — dogfooding на L3 (story) + 1 сессия Натиска проходят без блокеров.

Success:
- drag `#bottom-bar` вверх → правая панель сразу адаптирует `bottom`; handle `#right-panel-resize-handle` доступен при любом скролле;
- клик по `.speed-btn` в planning-режиме меняет `timeScale` в `playerSettings`, но `planningPreviewActive` остаётся `true`, game loop не запускается;
- повторный клик по выбранному герою в `#tab-party` убирает его (если `selectedIds.size > 1`);
- клик по союзнику на canvas в planning → inspector справа раскрывается/обновляется (фокус);
- блок «Угрозы и цели» убран из правой панели; canvas-hover остаётся единственным источником;
- `starter_focus` для healer/paladin/zara/kaios создаёт правило с их первым скиллом, не `precise_shot`;
- плашка first-auto-win срабатывает только после L3 (юнит-тест: `shouldCelebrateFirstAutoWin` для L6 при `!firstAutoWinShown` → `false`); инвариант в `decision-log`;
- Натиск (`levelId === 999`) использует `showArenaPrepScreen` (или эквивалент), не `showPreparationScreen`;
- E2E покрывает: speed-кнопки в planning (нет game loop), toggle состава, canvas-click → inspector, starter_focus для non-archer, first-auto-win на L6 → no celebration, endless → arena-prep;
- `npm run test:e2e` остаётся зелёным (88/88 + новые кейсы).

## Решение

### Группа A: правая панель → dynamic bottom (2 fixes)

- `uiManager.initResizeHandle` (`uiManager.ts:122`) после изменения высоты `#bottom-bar` эмитит событие (или вызывает колбэк) → `#battle-script-panel` обновляет `style.bottom = (newBarHeight + 8)px`. Аналогично `initRightPanelResizeHandle` эмитит для `#bottom-bar` (если нужно). Простейший вариант: shared `panelLayoutChanged` event через `window.dispatchEvent`.
- `#right-panel-resize-handle` позиционировать `position: sticky` или `fixed` относительно `#battle-script-panel`, не скроллится с контентом. Альтернатива: handle вне `#battle-script-panel` (отдельный fixed-элемент на левом краю панели).

### Группа B: speed-кнопки в planning (1 fix)

- `uiManager.initSpeedControls` (`uiManager.ts:216`) проверяет `planningPreviewActive`-эквивалент (через `uiManager.getCurrentScreen() === 'preparation'` или новый флаг `inPlanningMode`). В planning: меняет `playerSettings.battleSpeed` и визуал кнопок, но НЕ вызывает `setTimeScale` (или вызывает с `persist=true`, но `main.ts` не снимает `planningPreviewActive`).
- Точнее: `setTimeScale(speed, persist)` остаётся, но `main.ts` game loop проверяет `if (planningPreviewActive) skip tick` — это уже так (`main.ts:136` `if (planningPreviewActive) return`). Проблема в том, что `setTimeScale` где-то снимает паузу не через `planningPreviewActive`. Найти и заглушить.

### Группа C: toggle + canvas-click (2 fixes)

- `fillPartyTabForPrep` (`uiManager.ts:730`): колбэк `onCardClick(charId, true)` → `onCardClick(charId, /* toggle */ false)` или убрать второй аргумент. В `arenaPrepScreen.ts:249` логика toggle: `if (selectedIds.has(charId)) { if (size > 1) delete } else { add }`.
- `inputSystem.onAllySelected` (`main.ts:125`): в planning-режиме после `focusPartyMember(charId)` вызвать `uiManager` раскрыть правую панель (если скрыта) — но она и так видима в planning. Реальная проблема: вкладка `E` остаётся активной. Fix: в planning canvas-click на союзника переключает на `W` (скрипт) ИЛИ остаётся на `E`, но inspector справа обновляется. Решение: inspector обновляется через `focusPartyMember` → `ARENA_PREP_FOCUS_CHARACTER_EVENT` → `render()` (уже работает). Если пользователь ожидает «провалиться в тактику» = переключиться на `W`, то `switchTab('script')` в planning canvas-click. PM-рекомендация: переключать на `W` (соответствует ожиданию «тактика»), но только если `automationUnlocked`.

### Группа D: убрать стационарные threats (1 fix)

- В `arenaPrepScreen.ts` удалить рендер compact threats из `#battle-script-flow` (или где они сейчас). Canvas-hover (`inspectCard`) остаётся единственным источником. E2E: `[data-prep-threats]` или эквивалентный селектор в правой панели → `toHaveCount(0)`.

### Группа E: starter_focus адаптивен (1 fix)

- `createTemplateScript('starter_focus', charId, makeId)` (`ruleTemplates.ts:47`): заменить хардкод `precise_shot` на `getCharacterSkillDefs(charId)[0]?.id ?? 'precise_shot'` (fallback для безопасности). Юнит-тест: для healer → не `precise_shot`; для archer → `precise_shot` (если это его первый скилл).

### Группа F: first-auto-win системный фикс (1 fix, инвариант)

- `shouldCelebrateFirstAutoWin` (`firstAutoWin.ts:13`) принимает `levelId` в context и проверяет `levelId === AUTOMATION_UNLOCK_LEVEL_ID` (L3). Если `levelId` больше — `false`, даже если `!firstAutoWinShown`. Это закрывает «третий раз ломается»: условие уровня явно в коде, не в стороне caller-а.
- `decision-log`: инвариант «плашка first-auto-win срабатывает только на `AUTOMATION_UNLOCK_LEVEL_ID` (L3), никогда после». Юнит-тест защищает инвариант.

### Группа G: Натиск → аренa-prep (1 fix, крупнее)

- `main.ts:170` `if (node.levelId === 999)` — заменить `showPreparationScreen` на `showArenaPrepScreen` с endless-специфичными опциями (auto-restart toggle из `showSandboxScreen` переносится в prep-экран или остаётся в sandbox-экране как сейчас, а prep вызывается после).
- `showArenaPrepScreen` уже принимает `levelId` — передаём 999. `levelManager.loadEndlessRun` (`main.ts:183`) остаётся. Нужно проверить, что `showArenaPrepScreen` корректно работает с endless-флагом (биом, состав из всех разблокированных).
- `showPreparationScreen` (старый modal) остаётся только как fallback или удаляется, если endless полностью переходит на аренa-prep. PM-рекомендация: удалить старый modal после миграции endless, чтобы не плодить два UX (это закрывает технический debt).

### Что НЕ делаем

- Не переписываем `levelManager.loadEndlessRun` — только вызов prep-экрана меняется.
- Не трогаем `flowRenderer` / `scriptEditorControls` / `prepSharedControls`.
- Не вводим `PrepModel` единую state-модель.
- Не добавляем новые скиллы/классы — `starter_focus` использует существующие `getCharacterSkillDefs`.
- Не меняем `AUTOMATION_UNLOCK_LEVEL_ID` (L3) — это контракт онбординга.

## Реализация

Вероятные узлы:

- `src/ui/uiManager.ts` — `initResizeHandle` эмитит `panelLayoutChanged`; `initRightPanelResizeHandle` слушает; `#right-panel-resize-handle` позиционирование; `initSpeedControls` planning-guard.
- `src/ui/arenaPrepScreen.ts` — toggle логика в `onCardClick`/composition; убрать compact threats из правой панели.
- `src/main.ts` — `inputSystem.onAllySelected` в planning → `switchTab('script')` (если automationUnlocked); `levelId === 999` → `showArenaPrepScreen`.
- `src/core/ruleTemplates.ts` — `starter_focus` использует `getCharacterSkillDefs(charId)[0]`.
- `src/core/firstAutoWin.ts` — `levelId` в context + проверка `=== AUTOMATION_UNLOCK_LEVEL_ID`.
- `src/core/levelManager.ts` — передаёт `levelId` в `shouldCelebrateFirstAutoWin` (уже передаётся в `handleVictory`, нужно пробросить в context).
- `src/ui/preparationScreen.ts` — возможно удалить после миграции endless на аренa-prep (или оставить как dead code с пометкой deprecated).
- `src/tests/firstAutoWin.test.ts` — новый кейс: L6 + `!firstAutoWinShown` → `false`.
- `src/tests/ruleTemplates.test.ts` — новый кейс: `starter_focus` для healer → не `precise_shot`.
- `src/tests/e2e/arena-battle-prep.spec.ts` — speed-кнопки в planning, toggle состава, canvas-click → inspector/script-tab, threats убраны, endless → arena-prep.
- `src/tests/e2e/helpers.ts` — если `navigateToBattle` использует старый prep-флоу для endless, обновить.

## Архитектурный план

- **Затронутые системы:**
  - `src/ui/uiManager.ts` — resize-handle координация (A), speed-controls planning-guard (B).
  - `src/ui/arenaPrepScreen.ts` — toggle состава (C), убрать threats (D), endless wiring (G).
  - `src/main.ts` — canvas-click → script-tab (C), endless → arena-prep (G).
  - `src/core/ruleTemplates.ts` — starter_fix (E).
  - `src/core/firstAutoWin.ts` + `src/core/levelManager.ts` — level-gate (F).
  - E2E + unit-тесты.
- **Границы:**
  - `uiManager` владеет layout-координацией панелей (A): `#bottom-bar` и `#battle-script-panel` синхронизируются через событие/колбэк, не через DOM-coupling снаружи.
  - `arenaPrepScreen` владеет бизнес-логикой состава (C): toggle — его ответственность, `uiManager.fillPartyTabForPrep` только рендерит и зовёт колбэк.
  - `firstAutoWin.ts` владеет инвариантом уровня (F): `levelId` в context, проверка `=== AUTOMATION_UNLOCK_LEVEL_ID`. `levelManager` передаёт `levelId`, не решает сам.
  - `ruleTemplates.ts` не владеет скилл-маппингом (E): использует `getCharacterSkillDefs(charId)` из `scriptEngine`, не хардкодит.
  - `showPreparationScreen` (G): если endless мигрирует на аренa-prep, старый modal удаляется; `preparationScreen.ts` удаляется или помечается deprecated. Решение в dev: если `showPreparationScreen` больше нигде не вызывается — удалить файл.
- **Новые/общие модули:** не создаются. `panelLayoutChanged` event — простой `window.dispatchEvent(new CustomEvent(...))`, не новый модуль.
- **DOM/атрибуты:**
  - `#right-panel-resize-handle` — перепозиционирование (sticky/fixed), без новых атрибутов.
  - `data-prep-toggle` (Sprint 41) — сохраняется, но колбэк меняет семантику (toggle, не add-only).
  - `data-prep-threats` — удаляется из правой панели (блока больше нет); canvas-hover `[data-enemy-scene-card]` остаётся.
- **Последовательность:**
  1. F (first-auto-win level-gate) — атомарно, юнит-тест защищает инвариант; не трогает UI.
  2. E (starter_fix) — атомарно, юнит-тест; не трогает UI.
  3. B (speed-controls planning-guard) — правка `uiManager`, не трогает layout.
  4. C (toggle + canvas-click) — правка `arenaPrepScreen` + `main.ts` + `uiManager`.
  5. D (убрать threats) — правка `arenaPrepScreen`, после C (общий файл).
  6. A (panel resize координация) — правка `uiManager` + `index.html`, после B (общий файл).
  7. G (endless → arena-prep) — последним, самая крупная правка; после всех мелких fixes, чтобы endless-arena-prep унаследовал все fixes.
- **Параллелить можно:** F и E независимы (разные файлы, чистая логика). B и A оба трогают `uiManager`, но разные методы — можно параллелить с осторожностью. В одном worktree — последовательно по списку.
- **Нельзя делать:**
  - Не менять `AUTOMATION_UNLOCK_LEVEL_ID` (L3) — онбординг-контракт.
  - Не удалять `#battle-script-panel` или `#bottom-bar` — боевой контракт.
  - Не вводить `PrepModel` класс.
  - Не трогать `flowRenderer`/`scriptEditorControls`/`prepSharedControls`.
  - Не добавлять новые скиллы/классы для `starter_focus`.
  - Не «чинить» first-auto-win патчем уровня в caller-е — только в `firstAutoWin.ts` с инвариантом.
- **Документация:**
  - `docs/ARCHITECTURE.md` — обновить, если `preparationScreen.ts` удаляется.
  - `docs/architecture/decision-log.md` — новая запись `accepted`: «first-auto-win celebration только на `AUTOMATION_UNLOCK_LEVEL_ID` (L3), никогда после; `levelId` в context `shouldCelebrateFirstAutoWin`». Это фиксирует системное решение, чтобы баг не возвращался.
- **Архитектурные тесты/guardrails:**
  - Unit: `shouldCelebrateFirstAutoWin` для L6 + `!firstAutoWinShown` → `false` (F).
  - Unit: `createTemplateScript('starter_focus', 'healer')` → правило с skill_id ≠ `precise_shot` (E).
  - E2E: клик по `.speed-btn[data-speed="2"]` в planning → `planningPreviewActive` остаётся `true`, game loop не тикает (через проверку `getLoadLevelCount` или эквивалент) (B).
  - E2E: повторный клик по выбранному герою в `#tab-party` → `✓` пропадает, `selectedIds` уменьшается (C).
  - E2E: canvas-click по союзнику в planning → `#tab-script.active` или inspector обновлён (C).
  - E2E: `[data-prep-threats]` в правой панели → `toHaveCount(0)` (D).
  - E2E: endless (L999) → `#battle-script-panel.planning-mode` виден (G).

## Тест-кейсы

### Тест-кейсы для пользователя (закрываются на приёмке)

- [ ] Клик по `.speed-btn` в planning-режиме меняет активную кнопку, но бой не запускается (game loop на паузе).
- [ ] Повторный клик по выбранному герою в `#tab-party` убирает его из отряда (`✓` → `○`), если в отряде > 1 героя.
- [ ] Клик по союзнику на canvas во вкладке `E` в planning → переключается на `W` (скрипт) ИЛИ inspector справа обновляется (если automationUnlocked).
- [ ] Блок «Угрозы и цели» отсутствует в правой панели; hover по врагу на canvas показывает карточку.
- [ ] `starter_focus` для Фреи (healer) создаёт правило с её скиллом (не `precise_shot`); для Лиры — `precise_shot`.
- [ ] Плашка «ты автоматизировал бой» НЕ показывается на L6 (Глава 2), даже если `!firstAutoWinShown`; показывается только после L3.
- [ ] Натиск (endless) открывается через аренa-prep (не старый modal); состав выбирается в `#tab-party`, inspector справа.
- [ ] Drag `#bottom-bar` вверх → `#battle-script-panel.planning-mode` сразу адаптирует `bottom` (нет наложения).
- [ ] Drag `#right-panel-resize-handle` работает при любом скролле контента (handle доступен).
- [ ] Full `npm run test:e2e` зелёный; `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

### Граничные кейсы

- [ ] При `selectedIds.size === 1` повторный клик не убирает последнего героя (toggle блокируется).
- [ ] `starter_focus` для героя без скиллов (edge case) → fallback на `precise_shot` или правило только с `attack` (не падает).
- [ ] Endless с auto-restart: после победы/поражения аренa-prep не показывается повторно (только при явном рестарте).
- [ ] `#bottom-bar` на min height (80px) и max height (500px) — правая панель не налезает и не отрывается.

## Открытые вопросы

- **Canvas-click в planning: `switchTab('script')` или оставить на `E`?** PM-рекомендация: `switchTab('script')` если `automationUnlocked`, иначе оставаться на `E` (ручной режим). Решается в dev.
- **`showPreparationScreen` удалять или deprecated?** PM-рекомендация: удалять, если endless полностью переходит на аренa-prep. Проверить, не используется ли `showPreparationScreen` в E2E (`target-priority-and-actions.spec.ts` — да, использует). Решение: оставить `showPreparationScreen` как testing-only entrypoint для E2E sandbox-editor тестов, но не вызывать из `main.ts`. Или мигрировать эти E2E на аренa-prep. Решается в dev.
- **`panelLayoutChanged` event vs прямой колбэк:** event проще для loose coupling, но колбэк явнее. PM-рекомендация: event (window CustomEvent), чтобы не плодить прямые зависимости между `uiManager`-методами.
- **`#right-panel-resize-handle` sticky vs fixed:** sticky проще (внутри panel), fixed надёжнее (не скроллится). Решается в dev.
