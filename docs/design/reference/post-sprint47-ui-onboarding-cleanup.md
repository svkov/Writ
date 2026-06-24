---
priority: P1
epic: core-loop-2
tags: [ui, editor, onboarding]
size: XL
status: done
---

# post-sprint47-ui-onboarding-cleanup — подсказки, первый редактор и prep layout

Исход: `docs/design/active/post-sprint47-ui-onboarding-cleanup.md`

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

- `src/core/hotkeys.ts` добавлен как hotkey text registry поверх `HERO_SELECT_HOTKEYS` / `SKILL_SLOT_HOTKEYS` из `inputSystem`.
- `index.html`, `uiManager` и player-facing hints переведены на актуальные labels/copy; bottom tabs больше не показывают hotkeys.
- `arenaPrepScreen` стал владельцем first automation overlay и упрощённого right panel: только actions + objectives.
- `scriptEditorControls` фиксит stale priority labels, auto-grow для `skill ready -> use skill` и content-width analyzer chips.
- `nodeEditor` отдаёт выбор героя в существующий focus path, чтобы prep battle scene подсвечивал того же героя.
- `combatLogPanel` монтируется внутри `#bottom-bar` и стартует collapsed.
- `docs/ARCHITECTURE.md` обновлён из-за нового `src/core/hotkeys.ts`.

## Архитектурный план

- **Затронутые системы:** `src/core/inputSystem.ts` как владелец физических `e.code` hotkeys; новый общий hotkey/text contract поверх него; `src/ui/uiManager.ts` + `index.html` как владельцы top-bar copy, bottom tabs, skill-bar labels, right/bottom layout and tab switching; `src/ui/arenaPrepScreen.ts` как владелец prep business state (`selectedIds`, `focusedCharId`, `autoMode`, objectives, start/back); `src/ui/nodeEditor.ts` как единственный script editing surface in bottom `#tab-script`; `src/ui/scriptEditorControls.ts` как shared priority/condition/action controls; `src/core/scriptRuleAnalyzer.ts` как shared suggestions source; `src/ui/combatLogPanel.ts` + `src/core/combatLog.ts` как event-log UI/data split; `src/render/renderSystem.ts`/`src/main.ts` focus path for scene highlight; `src/core/roster.ts` existing `skillAutomationLessonSeen` save flag.
- **Границы:** hotkey registry exposes user-facing labels and groups, while `InputSystem` remains the only owner of physical routing and `e.code` matching. UI copy must not hardcode `Z/X`, `Q/W/E` tab hints, `Digit1` labels or skill-slot labels outside the shared registry. Bottom `#tab-script` is the only editable script surface; prep right panel must not render priority rows, rule previews, hero tactics inspector or local editor controls. `scriptEditorControls` remains the only place to change priority/rule control behavior and analyzer suggestion application. `scriptRuleAnalyzer` remains the source of suggestions; UI must not duplicate skill-ready/use-skill heuristics. `combatLog` remains data/event storage; `combatLogPanel` owns DOM rendering; docking is layout-only.
- **Guided overlay state:** reused `roster.hasSeenSkillAutomationLesson()` / `markSkillAutomationLessonSeen()` as the durable completion flag. Completion is marked only after the player creates a skill-ready -> use-skill rule for a selected character.
- **Нельзя делать:** `version:3` parallel script semantics не реализованы; `scriptEngine.evaluateScript` не менялся; второй script editor/analyzer/hotkey router/persistence flag не добавлялись.

## Тест-кейсы

- [x] В UI нет player-facing `Z/X` и старых `Q/W/E` tab hints.
- [x] Нижние вкладки не показывают hotkeys.
- [x] Battle top-right hint показывает актуальную схему или не показывает конкретные клавиши.
- [x] Первый automation lesson затемняет экран, указывает на bottom script tab, проводит через skill condition -> use skill action, затем показывает подсказку про остальных героев.
- [x] Priority label меняется при изменении первого row с `any` на `support`.
- [x] Right panel prep содержит `Назад`, широкую `В бой`, optional objectives и не содержит hero priorities/rules.
- [x] Выбор `если skill X ready` автоматически выставляет/предлагает `то use skill X`; изменение action не меняет condition.
- [x] Suggestion chips в editor имеют content-width.
- [x] Выбор героя в script tab меняет yellow highlight на battle scene в prep.
- [x] Combat log attached к bottom panel и collapsed by default.

## Открытые вопросы

- Guided overlay реализован как blocking до выполнения шага.
- Отдельный флаг для "пользователь понял script tab" не добавлялся; переиспользован существующий `skillAutomationLessonSeen`.
