---
priority: P1
epic: core-loop-2
tags: [combat, editor, onboarding]
size: L
status: done
---

# post-sprint46-unblock-fixes — фиксы после owner-плейтеста 43-46

## Проблема

Owner-плейтест после Sprint 46 показал, что delivery формально работает, но путь к core loop всё ещё спотыкается о несколько P1-трений: неудобные хоткеи ручного боя, слишком резкую сложность L3/L4, неработающий третий skill slot, дублирование редактора скриптов, обучающую кнопку, которая делает действие за игрока, и устаревшую кнопку "Запустить" в скриптах.

Сигнал: [PT 2026-06-24 owner](../../playtests/2026-06-24-owner-sprints43-46.md) #1-#6; связанные F-60…F-65 в [feedback-log](../../feedback-log.md).

## Гипотеза и success-метрика

Верим, что если убрать эти friction points до следующего внешнего показа, игрок сможет дольше играть руками, понятнее пройти Главу 1 и открыть/настроить автоматизацию без ощущения, что UI спорит сам с собой.

Success:

- игрок переключает героев цифрами `1/2/3/4/5`, а навыки запускает `QWERT`;
- L3/L4 дают понять роли лекаря/громилы без внезапной стены, колдуны появляются позже;
- третий skill slot срабатывает у Лиры и не ломается у других героев;
- скрипт редактируется в одном основном месте, без дублирования right panel и bottom/W;
- priority lesson не делает `Лекарь > Громила` одной магической кнопкой;
- кнопка "Запустить" исчезает из script screen, если она больше не запускает скрипты.

## Решение

1. **Переназначить хоткеи боя.** Герои: `Digit1`…`Digit5`; навыки активного героя: `KeyQ`…`KeyT`; interface-tab hotkeys `KeyQ/KeyW/KeyE` временно убрать, чтобы они не конкурировали с боем.
2. **Перебалансировать раннюю Главу 1.** L3: `Лекарь + 2 Громилы`; L4: `2 Лекаря + 2 Громилы`; уровни с колдунами сдвинуть ниже и добавить два новых узла/уровня в Главу 1.
3. **Починить skill slot 3+.** Проверить mapping skill hotkeys на unlocked skills, особенно третий навык Лиры после "Осколков"; покрыть unit/e2e.
4. **Убрать дубль редактирования скриптов.** Right panel оставляет guidance/preview/explanation, но не полноценный второй editor. Основное редактирование остаётся в одном выбранном surface.
5. **Заменить guided button.** Убрать кнопку "Лекарь выше Громилы"; оставить обучение через явный шаг/подсветку/пустой слот, где игрок сам делает действие.
6. **Удалить устаревший run button.** Кнопка "Запустить" на script screen исчезает, если не меняет состояние; старт боя остаётся только battle/prep CTA.

## Реализация

Вероятные узлы:

- `src/core/inputSystem.ts`, `src/ui/uiManager.ts` — hotkey routing, skill slots, tab hotkeys.
- `src/core/levelManager.ts`, `src/core/worldMap.ts`, тесты прогрессии — каталог уровней/узлы Главы 1.
- `src/core/skillTree.ts`, `src/core/roster.ts`, `src/tests/e2e/` — третий skill slot и прокачка Лиры.
- `src/ui/arenaPrepScreen.ts`, `src/ui/nodeEditor.ts`, `src/ui/scriptEditorControls.ts` — editing surface, priority lesson, run button.
- `src/tests/e2e/sprint47.spec.ts` или тематические regression tests.

## Архитектурный план

Системные boundaries не меняются: `scriptEngine` semantics остаётся прежней до отдельного [parallel-default-rule-semantics](parallel-default-rule-semantics.md).

### Затронутые системы

- Input/hotkeys: один source of truth для battle hotkeys.
- Chapter 1 catalog/world map: добавить уровни без ломки сейвов и smoke tests.
- Script editor UI: один editing surface; right panel как guidance, не второй editor.

### Boundaries

- Не менять ScriptEngine execution semantics в этом спринте.
- Не вводить новые enemy roles; использовать существующих `Лекарь`, `Громила`, `Страж`, `Колдун`.
- Не возвращать старый modal preparation screen как основной путь.
- Не добавлять новые интерфейсные hotkeys вместо `QWE`; лучше временно убрать.

### Последовательность

1. Hotkeys + skill slot bug.
2. Balance/catalog/world-map adjustments.
3. Editor surface cleanup: remove duplicate editing, remove magic priority button, remove obsolete run button.
4. Regression tests and docs closeout.

## Тест-кейсы

- [x] В бою `Digit1`…`Digit5` выбирают героев, `KeyQ`…`KeyT` запускают навыки активного героя.
- [x] `KeyQ/KeyW/KeyE` больше не переключают интерфейсные вкладки во время обычного боя/редактора.
- [x] Третий навык Лиры после прокачки "Осколков" запускается хоткеем и кликом.
- [x] Новый профиль проходит L3 (`Лекарь + 2 Громилы`) и L4 (`2 Лекаря + 2 Громилы`) без обязательной арены; уровни с колдунами доступны позже.
- [x] В prep/editor нет двух равноправных мест редактирования одного скрипта; right panel не выглядит как дублирующий editor.
- [x] Нет кнопки "Лекарь выше Громилы"; игрок сам меняет priority order через основной control.
- [x] На script screen нет бесполезной кнопки "Запустить".

## Исход

Sprint 47 реализован как unblock-пакет без изменения `scriptEngine` semantics и без `version:3`/parallel execution.

- Хоткеи боя переведены на `Digit1`…`Digit5` для выбора героя и `KeyQ`…`KeyT` для skill slots; интерфейсные `Q/W/E`-hotkeys отключены.
- Skill slot 3+ работает через общий skill-slot routing; регрессия покрывает "Осколки" Лиры кликом и `KeyE`.
- Глава 1 расширена: L3/L4 стали лекарь/громилы, старые уровни с колдунами сдвинуты ниже, карта мигрирует старые save states через unlock children completed-узлов.
- Right panel в prep оставлен как guidance/preview only; редактирование priority/rules происходит через основной script editor surface.
- Кнопки "Лекарь выше Громилы" и "Запустить" удалены из пользовательского path.

## Открытые вопросы

- Нет открытых вопросов по Sprint 47. Отдельный boundary-док `parallel-default-rule-semantics` остаётся следующим architecture/dev gate.
