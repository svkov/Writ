---
priority: P1
epic: core-loop-2
tags: [editor, onboarding, ui]
size: L
status: done
---

# guided-skill-automation — Первое правило навыка без пресетов

## Проблема

Редактор скриптов слишком легко позволяет собрать правило, которое выглядит правильным, но не работает так, как ожидает игрок. lorwok решил, что "Залп" срабатывает только вручную, хотя причина была в неправильной настройке правила. Это повторяет более ранние сигналы: редактор требует программистской модели и не объясняет ошибки.

Сигналы: [PT 2026-06-22 lorwok](../../playtests/2026-06-22-lorwok.md) #6, #9; `F-28`, `F-57`.

## Гипотеза и success-метрика

Верим, что первое знакомство с автоматизацией должно быть ручным, но guided: игрок сам кликает условие и действие, а редактор автодополняет очевидную пару и предупреждает о бесполезных правилах. Тогда первый успех будет "я сам написал логику", а не "игра дала пресет".

Success:

- первый automation task собирается игроком без готового пресета;
- правило `если скилл X готов -> использовать скилл X` создаётся за несколько кликов;
- автодополнение ускоряет, но не скрывает структуру правила;
- неправильное/бесполезное правило получает понятную подсказку;
- игрок видит, что правило сработало в бою.

## Решение

1. **Убрать пресеты из первого обучения.** Готовые шаблоны не должны быть основным путём первого правила. Их можно оставить позже как advanced/library, но первый auto-success должен быть собран игроком.
2. **Guided rule builder для навыка.** Первый урок: выбрать героя, выбрать условие "скилл X готов", получить автодополненное действие "использовать скилл X", подтвердить.
3. **Автодополнения MVP:**
   - условие `Скилл X готов` -> действие `Использовать скилл X`;
   - действие `Использовать скилл X` без условия -> предложить `если Скилл X готов`;
   - условие `Союзник HP < N%` -> предложить heal/shield skill, если герой его имеет;
   - условие `Любой враг существует` -> предложить базовую атаку или первый атакующий skill;
   - выбор конкретного skill в действии -> явно показать, кто цель и почему действие применимо;
   - rule impossible for hero -> подсветить причину в блоке.
4. **Правое окно подготовки как обучение.** Вверху: выбранный герой, текущая задача, следующий клик. Вторичная справка ниже.
5. **Минимальная диагностика.** До запуска боя подсветить правила, которые никогда не сработают или не имеют применимого действия.

## Реализация

Вероятные узлы:

- `src/ui/scriptEditorControls.ts` — builder controls, autocomplete hooks, inline warnings.
- `src/ui/arenaPrepScreen.ts` — guided lesson state and right-panel hierarchy.
- `src/core/ruleTemplates.ts` — убрать/перенести стартовые пресеты из первого onboarding path.
- `src/core/scriptEngine.ts` / rule evaluation helpers — machine-readable validation reasons, если нужны.
- `src/ui/flowRenderer.ts` — показать срабатывание первого правила.
- `src/tests/e2e/` — guided first skill automation.

## Архитектурный план

Architect gate пройден с design decision: диагностика и автодополнение живут в общем core/editor analyzer, а UI только отображает suggestions/warnings.

### Затронутые системы

- Новый чистый analyzer, условно `src/core/scriptRuleAnalyzer.ts` или `src/core/editor/scriptRuleAnalyzer.ts` — общие diagnostics/autocomplete для правил.
- `src/core/scriptEngine.ts` — source types/metadata и runtime reasons, которые можно вынести/переиспользовать без запуска live ECS.
- `src/ui/scriptEditorControls.ts` — показывает suggestions/warnings из analyzer и применяет accepted suggestions.
- `src/ui/arenaPrepScreen.ts` — guided lesson state, right-panel hierarchy, но без локальной grammar validation.
- `src/core/ruleTemplates.ts` — пресеты скрываются из первого guided path, но не удаляются из игры.
- `src/core/roster.ts` — profile flags `skillAutomationLessonSeen` и позже `targetPriorityLessonSeen`.
- `src/ui/flowRenderer.ts` — визуальное подтверждение сработавшего первого правила.
- `src/tests/` и `src/tests/e2e/` — contract/unit tests для analyzer + guided E2E.

### Boundaries

- Analyzer не зависит от DOM и не вызывает live `evaluateScript` по ECS state.
- UI-экраны не реализуют локальную grammar validation. `arenaPrepScreen` и `scriptEditorControls` только отображают общий результат analyzer.
- Runtime fail reasons из `scriptEngine` можно переиспользовать или вынести, но pre-battle analyzer работает по script data + skill/enemy metadata.
- Состояние урока хранится profile-scoped через `roster`, отдельными flags: `skillAutomationLessonSeen`, позже `targetPriorityLessonSeen`.
- Existing script data сохраняется совместимым; guided flow меняет onboarding, не формат скрипта.

### Последовательность работ

1. Ввести analyzer contract: input model, `suggestions`, `warnings`, `impossibleReasons`.
2. Покрыть analyzer unit tests на MVP-autocomplete cases.
3. Подключить analyzer к shared `scriptEditorControls`.
4. Перестроить first guided automation path в arena prep/right panel.
5. Скрыть пресеты из первого guided path, оставив их доступными позже/advanced.
6. Добавить E2E: игрок сам создаёт skill-ready -> use-skill rule и видит срабатывание.

### Что можно параллелить

- Unit analyzer и UI right-panel copy можно готовить параллельно после фикса analyzer API.
- E2E писать после появления стабильных DOM hooks в shared controls.

### Нельзя делать

- не строим полноценный debugger;
- не добавляем flow graph redesign;
- не вводим target priority lesson в этот спринт;
- не удаляем пресеты из игры полностью, только из первого обучения.
- не добавлять локальные validations в `arenaPrepScreen`, `nodeEditor` или `flowRenderer`.

### Ненадёжные механизмы, которые dev должен проверить

- В коде уже есть runtime fail reasons внутри `scriptEngine`, но нет pre-battle диагностики. Копировать эти проверки в UI нельзя.
- После Sprint 39 действует shared editor DOM contract: любые новые grammar controls идут через `scriptEditorControls`, иначе снова появятся дубли.

## Тест-кейсы

- [ ] После unlock automation игрок видит guided task на создание skill rule, а не готовый пресет.
- [ ] Выбор условия `Скилл X готов` автозаполняет действие `Использовать скилл X`.
- [ ] Выбор действия `Использовать скилл X` предлагает добавить условие готовности.
- [ ] Для Фреи условие `Союзник HP < N%` предлагает heal/shield action, если он доступен.
- [ ] Невозможное правило подсвечивается с причиной до запуска боя.
- [ ] Analyzer unit tests покрывают `skill ready -> use skill`, `use skill -> suggest ready condition`, heal/shield suggestion и impossible-for-hero warning.
- [ ] Созданное игроком правило срабатывает в бою и это видно в UI/flow.

## Открытые вопросы

- Должно ли автодополнение сразу вставлять действие или показывать preview с кнопкой "Принять"?
- Нужно ли показывать текст "почему это правило полезно" или только механическую подсказку?

**Исход:** сработало технически: первый automation path больше не показывает готовый preset, игрок собирает `skill ready -> use skill` через shared analyzer suggestion, analyzer покрыт unit-тестами, E2E подтверждает срабатывание rule flow в бою. Продуктовая success-метрика требует следующего живого плейтеста.
