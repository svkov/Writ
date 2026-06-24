---
priority: P1
epic: core-loop-2
tags: [ui, editor, onboarding]
size: XL
status: ready
---

# post-sprint47-ui-onboarding-cleanup — подсказки, первый редактор и prep layout

## Проблема

Sprint 47 убрал часть P1-трения, но owner-плейтест сразу показал следующий слой: тексты остались привязаны к старым хоткеям, первый путь автоматизации не объясняет, где искать скрипты, right panel всё ещё конкурирует с нижним editor, а редактор требует лишних ручных действий и лишнего движения мышью.

Сигнал: [PT 2026-06-24 owner follow-up](../../playtests/2026-06-24-owner-sprint47-followup.md) #1-#12; F-67…F-77 в [feedback-log](../../feedback-log.md).

## Гипотеза и success-метрика

Верим, что если тексты будут идти из hotkey config, первый script lesson станет настоящим guided tour, а prep right panel перестанет быть вторым editor, игрок поймёт где и как настраивать автоматизацию до первой авто-победы.

Success:

- stale copy про `Z/X` и tab hotkeys отсутствует во всех player-facing hints;
- нижние tab labels не показывают hotkeys;
- future hotkey copy берётся из одного registry/config;
- first automation lesson затемняет экран, указывает на нижнюю вкладку "Скрипт" и проводит через создание skill rule для одного персонажа;
- после урока игрок получает короткую всплывашку, что остальных героев можно настраивать так же;
- priority row label обновляется при изменении selector;
- right panel prep содержит только top actions (`Назад`, `В бой`) и optional objectives;
- editor condition `skill X ready` автоматически выращивает action `use skill X`, но action changes не мутируют condition;
- analyzer suggestions имеют content-width, а не full-width;
- выбор героя в script tab синхронизирует battle-scene highlight;
- combat log attached к bottom panel и по умолчанию collapsed.

## Решение

1. **Hotkey-aware text registry.** Вынести player-facing hotkey labels в один module/config и использовать его в hints, skill bar, battle top-right copy, bottom tabs.
2. **Remove tab hotkey copy.** Нижние вкладки остаются просто `Навыки`, `Скрипт`, `Отряд` без `Q/W/E`.
3. **First automation guided overlay.** При первом automation lesson показывать dialog-like dim overlay, подсветить bottom script tab, затем конкретный row в editor, затем action suggestion/confirm step.
4. **Right panel simplification.** В prep right panel убрать hero tactics section полностью: сверху actions, ниже optional objectives. Script setup lives only in bottom editor.
5. **Editor ergonomics.** Condition skill selection autogrows matching action; analyzer chips shrink to content; priority labels normalize on selector change.
6. **Selection sync.** Character selected in script tab updates prep/battle highlight and right-panel context consistently.
7. **Combat log docking.** Log belongs to bottom panel layout and defaults collapsed.

## Реализация

Вероятные узлы:

- `src/core/inputSystem.ts` или новый `src/core/hotkeys.ts` — hotkey config/labels.
- `src/ui/uiManager.ts` — bottom tabs, battle top-right copy, combat log layout/default state, scene highlight sync.
- `src/ui/arenaPrepScreen.ts` — right panel layout, objectives placement, start/back actions, removal of hero tactics section.
- `src/ui/nodeEditor.ts` and `src/ui/scriptEditorControls.ts` — first automation guided flow, skill condition/action coupling, priority label normalization, suggestion chip width.
- `src/core/scriptRuleAnalyzer.ts` — suggestion wording/contract if used for guided overlay.
- `src/tests/e2e/` — guided tour, stale copy, right panel simplification, selection sync, combat log docking.

## Архитектурный план

- **Затронутые системы:** `src/core/inputSystem.ts` как владелец физических `e.code` hotkeys; новый общий hotkey/text contract поверх него; `src/ui/uiManager.ts` + `index.html` как владельцы top-bar copy, bottom tabs, skill-bar labels, right/bottom layout and tab switching; `src/ui/arenaPrepScreen.ts` как владелец prep business state (`selectedIds`, `focusedCharId`, `autoMode`, objectives, start/back); `src/ui/nodeEditor.ts` как единственный script editing surface in bottom `#tab-script`; `src/ui/scriptEditorControls.ts` как shared priority/condition/action controls; `src/core/scriptRuleAnalyzer.ts` как shared suggestions source; `src/ui/combatLogPanel.ts` + `src/core/combatLog.ts` как event-log UI/data split; `src/render/renderSystem.ts`/`src/main.ts` focus path for scene highlight; `src/core/roster.ts` existing `skillAutomationLessonSeen` save flag.
- **Границы:** hotkey registry exposes user-facing labels and groups, while `InputSystem` remains the only owner of physical routing and `e.code` matching. UI copy must not hardcode `Z/X`, `Q/W/E` tab hints, `Digit1` labels or skill-slot labels outside the shared registry. Bottom `#tab-script` is the only editable script surface; prep right panel must not render priority rows, rule previews, hero tactics inspector or local editor controls. `scriptEditorControls` remains the only place to change priority/rule control behavior and analyzer suggestion application. `scriptRuleAnalyzer` remains the source of suggestions; UI must not duplicate skill-ready/use-skill heuristics. `combatLog` remains data/event storage; `combatLogPanel` owns DOM rendering; docking is layout-only.
- **Новые/общие модули:** add a small `src/core/hotkeys.ts` or `src/ui/hotkeyText.ts` module that imports/reuses `HERO_SELECT_HOTKEYS` and `SKILL_SLOT_HOTKEYS` from `inputSystem` and exports display labels/helpers (`getHeroSelectHotkeyLabel(index)`, `getSkillSlotHotkeyLabel(index)`, `getBattleHotkeyHintCopy()` or equivalent). Do not move keyboard listeners out of `InputSystem` in this sprint. If guided overlay needs reusable geometry helpers, keep them internal to a small UI helper in `uiManager`/`arenaPrepScreen`; do not introduce a second tooltip/dialog system unless the existing `dialogue-overlay`/fixed overlay pattern cannot express pointer/highlight steps.
- **Guided overlay state:** reuse `roster.hasSeenSkillAutomationLesson()` / `markSkillAutomationLessonSeen()` as the durable completion flag. The overlay may keep ephemeral step state in `arenaPrepScreen` or a dedicated UI helper while prep is open, but only `roster` persists completion. Completion should be marked only after the player actually creates at least one skill-ready -> use-skill rule for a selected character, using the existing `isSkillReadyUseSkillRule` check or an equivalent core/analyzer helper. Do not add a second localStorage key for "script tab understood".
- **First automation flow:** the overlay opens only in prep when automation is unlocked and `skillAutomationLessonSeen=false`. It dims the screen with a dialog-like overlay, points to the bottom `Скрипт` tab, switches/asks to switch to `#tab-script`, guides one character through `condition: skill X is_ready` -> `action: use_skill X`, then shows a short completion hint that other heroes can be configured the same way. It must not auto-create the final rule silently; it can preselect/grow controls as ergonomic support, but the player performs/accepts the visible edit. Overlay z-index must sit above bottom/right panels and below blocking result/dialogue overlays if those can appear.
- **Right panel contract:** in prep, `#battle-script-panel.planning-mode` becomes a simple actions/objectives panel: top row with `Назад` and a full-width/primary `В бой`, then optional objectives. Hero stats, equipment, priorities, rules, advanced sequence details and editor preview leave the right panel. Party selection stays in `#tab-party`; script editing stays in `#tab-script`; scene enemy hover-card remains canvas-side. Keep `arenaPrepScreen` as owner of prep state and `uiManager` as owner of layout containers.
- **Editor ergonomics:** implement skill condition -> action auto-grow in `scriptEditorControls`, not in `nodeEditor`. When a condition becomes `skill/is_ready` with concrete `skill_id`, and action is empty/default/non-user-specific, set or offer `use_skill` with the same `skill_id`; changing the right/action block must be one-way and never mutate the left/condition block. Existing analyzer suggestion copy can remain, but after auto-grow it should not produce duplicate noise. Priority label stale bug must be fixed in `createEditablePriorityList` by keeping the preview/label derived from current selector after every `onChange` re-render; do not patch only the first row or only arena prep.
- **Selection sync:** selecting a character in script tab must call the existing focus path instead of adding new selected state. Preferred contract: `NodeEditor.selectCharacter` emits a callback/event with selected `entityId`/`charId`; `main.focusPartyMember` remains the single place that updates `inputSystem.setSelectedEntity`, `renderSystem.selectedAllyId`, `uiManager.switchToCharacter`, and arena prep focus event. Avoid bidirectional loops: scene/party click may select node editor, but node editor selection should go through the same focus function with a guard for "already selected".
- **Combat log docking:** keep `combatLogPanel` as the renderer, but mount/style `#combat-log-panel` as attached to `#bottom-bar` instead of a fixed floating panel at `bottom: 180px`. Default state becomes collapsed (`expanded=false`) when shown in battle. Existing expand/collapse behavior and filtering of script entries in compact view stay. The panel must follow bottom-bar height changes through the same layout sync path used by the planning right panel.
- **Последовательность:** 1) add hotkey text registry and replace stale top/bottom/skill/right copy; 2) simplify prep right panel to actions/objectives only and update E2E expectations; 3) add first automation overlay on top of existing `skillAutomationLessonSeen`; 4) move skill-ready/use-skill auto-grow and priority-label fix into `scriptEditorControls`; 5) wire script-tab selection to the existing `focusPartyMember` path; 6) dock/collapse combat log and update layout tests; 7) update `ARCHITECTURE.md` for any new `src/` module and close docs/tests.
- **Параллелить можно:** hotkey registry/copy audit can run independently from combat-log docking after the module boundary is agreed. Right-panel simplification and first automation overlay share `arenaPrepScreen`/`uiManager` and should be sequential. Editor ergonomics and selection sync share `nodeEditor`/`scriptEditorControls` and should be sequential unless the callback API is fixed first.
- **Нельзя делать:** do not implement `version: 3` parallel script semantics here; do not change `scriptEngine.evaluateScript` behavior; do not add multi-action-per-tick; do not create another script editor, another analyzer, another tooltip persistence store, or a second hotkey router; do not restore `Q/W/E` tab keyboard shortcuts; do not silently migrate old saves; do not edit balance/content/skill implementations except where tests need fixtures.
- **Документация:** if `src/core/hotkeys.ts` or another new `src/` file is added, update `docs/ARCHITECTURE.md`. After delivery, move this design-doc to `docs/design/reference/` with `Исход:`. Keep `parallel-default-rule-semantics` separate and update it only for dependency/order notes.
- **Архитектурные тесты/guardrails:** unit tests for hotkey label helpers and existing physical-code mapping (`inputSystem.test.ts` or new focused test); unit/analyzer or DOM-light tests for skill condition -> use skill one-way auto-grow if feasible. E2E: no visible `Z/X` and no bottom tab `Q/W/E`; first automation overlay appears once, points to script tab, completes only after a skill-ready/use-skill rule, then persists through reload; prep right panel has only `Назад`, `В бой`, objectives and no priority/rule/hero inspector text; priority row label updates from `any` to `support`; script-tab character selection updates scene highlight/active hero; combat log is attached to bottom panel, collapsed by default, expands manually, and follows bottom-bar resize.

## Тест-кейсы

- [ ] В UI нет player-facing `Z/X` и старых `Q/W/E` tab hints.
- [ ] Нижние вкладки не показывают hotkeys.
- [ ] Battle top-right hint показывает актуальную схему или не показывает конкретные клавиши.
- [ ] Первый automation lesson затемняет экран, указывает на bottom script tab, проводит через skill condition -> use skill action, затем показывает подсказку про остальных героев.
- [ ] Priority label меняется при изменении первого row с `any` на `support`.
- [ ] Right panel prep содержит `Назад`, широкую `В бой`, optional objectives и не содержит hero priorities/rules.
- [ ] Выбор `если skill X ready` автоматически выставляет/предлагает `то use skill X`; изменение action не меняет condition.
- [ ] Suggestion chips в editor имеют content-width.
- [ ] Выбор героя в script tab меняет yellow highlight на battle scene в prep.
- [ ] Combat log attached к bottom panel и collapsed by default.

## Открытые вопросы

- Должен ли guided overlay быть blocking до выполнения шага или allow-skip.
- Нужно ли хранить отдельный флаг для "пользователь понял script tab" или переиспользовать существующий automation lesson flag.
