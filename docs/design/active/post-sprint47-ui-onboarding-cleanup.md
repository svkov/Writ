---
priority: P1
epic: core-loop-2
tags: [ui, editor, onboarding]
size: XL
status: needs-architecture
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

TODO by architect before dev. Нужны:

- выбрать module boundary for hotkey config/text labels;
- решить где хранится state первого guided overlay и как он стыкуется с `skillAutomationLessonSeen`;
- определить final ownership right panel vs bottom editor;
- спроектировать selection sync path without duplicate state;
- определить CSS/layout contract for combat log docking.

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
