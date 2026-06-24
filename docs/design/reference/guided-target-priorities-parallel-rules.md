---
priority: P1
epic: core-loop-2
tags: [editor, onboarding, combat]
size: XL
status: done
---

# guided-target-priorities-parallel-rules — Приоритеты атак и параллельные правила

## Проблема

Игрокам трудно понять, как редактор выбирает цель и как читается список правил. Текущая последовательная модель провоцирует ошибки: игрок ожидает независимые правила поведения, а получает порядок команд, где верхние строки и fallback-логика важны как в программе.

Сигналы: [PT 2026-06-22 lorwok](../../playtests/2026-06-22-lorwok.md) #6, #8, #9; `F-16`, `F-28`, `F-42`, `F-47`, `F-57`.

## Гипотеза и success-метрика

Верим, что для новичка default mental model должен быть параллельным: "у героя есть набор независимых правил, каждое отвечает за свою ситуацию". Приоритеты атак нужно вводить отдельным примером "сначала лекарь, потом громила", а последовательные цепочки оставить как advanced-механику позже.

Success:

- игрок сам добавляет приоритет "Лекарь выше Громилы";
- UI объясняет, кого герой будет атаковать и почему;
- правила по умолчанию читаются как независимые, а не как программа сверху вниз;
- последовательные команды доступны, но не мешают первому обучению;
- старые скрипты не ломаются или мигрируют предсказуемо.

## Решение

1. **Guided priority lesson.** После первого skill automation ввести пример: враг-лекарь опасен, добавь его в priority list выше обычных целей.
2. **Приоритет цели отдельно от действия.** Новичок сначала выбирает "кого бить", затем "что делать с целью". Правое окно показывает роль врага и ожидаемый target.
3. **Parallel rules by default.** В UI правила выглядят как независимые карточки/слоты поведения, а не как ordered program. Если несколько правил применимы, UI должен явно объяснить arbitration model.
4. **Sequences как advanced.** Последовательные команды остаются в системе, но спрятаны за раскрытием/advanced action или unlock позже. Их не показывать как базовую модель первого редактора.
5. **Правое окно подготовки.** Переработка правого окна входит в скоуп: верх панели должен вести обучение приоритетам и показывать выбранного врага/роль/следующий клик.

## Реализация

Вероятные узлы:

- `src/ui/scriptEditorControls.ts` — representation of rule cards, priority controls, advanced sequence affordance.
- `src/core/scriptEngine.ts` — проверить, можно ли сохранить sequential execution internally while presenting parallel UI.
- `src/core/ruleTemplates.ts` / script data schema — migration/defaults if UI model changes.
- `src/ui/arenaPrepScreen.ts` — right-panel hierarchy and enemy-role guidance.
- `src/ui/flowRenderer.ts` — show why a priority/rule fired.
- `src/tests/e2e/` — guided priority lesson and regression for old scripts.

## Архитектурный план

Architect gate пройден при ограничении: "parallel rules" в этом спринте означает UI/mental model для новичка, а не новую execution semantics.

### Затронутые системы

- `src/core/scriptEngine.ts` — existing v2 semantics: `targetPriorities -> first matching action rule`.
- `src/ui/scriptEditorControls.ts` — rule cards, priority controls, advanced sequence affordance.
- `src/core/ruleTemplates.ts` / script migration — old scripts continue to load.
- `src/ui/arenaPrepScreen.ts` — right-panel hierarchy and enemy-role guidance.
- `src/ui/flowRenderer.ts` — show selected priority and fired rule.
- `src/core/scriptRuleAnalyzer.ts` (from Sprint 45) — warnings/suggestions for priority lesson where useful.
- `src/tests/e2e/` — guided priority lesson and old-script regression.

### Boundaries

- Execution semantics stay one action per hero tick. `PriorityCharacterScript` remains target priority list + action rules.
- "Parallel" is presentation: action cards look like independent behaviours, but arbitration is explicit in UI.
- If multiple action rules are applicable, the engine still chooses the first matching action according to existing v2 ordering. UI must explain this, not hide it.
- Advanced sequences preserve legacy/`switch_target` compatibility and are not the first-editor path.
- No second script engine and no multi-action-per-tick implementation in this sprint.

### Последовательность работ

1. Reuse existing priority editor model from `target-priority-and-actions` / shared editor controls.
2. Add guided lesson: put `Лекарь` above `Громила`, show enemy role and expected target.
3. Change novice UI representation to independent action cards with explicit arbitration explanation.
4. Hide advanced sequences behind an affordance/unlock, while keeping old scripts compatible.
5. Add flow explanation: selected priority + fired rule.
6. Add regression tests for old v1/v2 scripts loading/migration.

### Что можно параллелить

- Priority lesson copy/right-panel work can run alongside flow explanation if both consume the same priority/action state.
- Old-script regression tests can be prepared before UI polish.

### Нельзя делать

- не делаем продвинутые фазы/lanes из `editor-priority-groups`;
- не строим полный debugger;
- не добавляем новые enemy roles ради урока;
- не меняем боевой баланс вне обучающего примера.
- не менять `scriptEngine` на multi-action-per-tick;
- не создавать второй priority/rule editor.

### Ненадёжные механизмы, которые dev должен проверить

- `scriptEngine` v2 уже реализует `targetPriorities -> first matching action rule`. Sprint 46 должен переиспользовать это, а не строить параллельный engine.
- Существуют старые scripts/templates и `switch_target`-совместимость. Их нельзя silently ломать новой карточной подачей.

## Тест-кейсы

- [ ] В guided lesson игрок добавляет `Лекарь` выше `Громила` в priority list.
- [ ] Правое окно объясняет роль лекаря и показывает, что герой будет фокусить его первым.
- [ ] Новое правило по умолчанию отображается как независимая карточка, без требования понимать порядок строк.
- [ ] UI явно объясняет arbitration: одно действие героя за тик; если применимо несколько карточек, выбирается первое/приоритетное по существующей v2-модели.
- [ ] Advanced sequence можно раскрыть/создать, но он не виден как основной путь новичка.
- [ ] Старый скрипт загружается без потери поведения или получает безопасную миграцию.
- [ ] В бою видно, что герой атакует приоритетную цель и почему.

## Открытые вопросы

- Когда и как открывать advanced sequences?

## Исход

Сработало для delivery-среза: guided lesson добавляет `Лекарь` выше `Громила`, prep UI показывает независимые action cards и explicit arbitration, battle flow показывает выбранный priority + fired rule. Success-метрика по реальному новичку остаётся за следующим плейтестом.
