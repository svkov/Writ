# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

## Спринт 47 — Unblock fixes после плейтеста 43-46

**Тема:** убрать P1-трение из owner-плейтеста 43-46 до следующего внешнего показа: хоткеи, ранний баланс, третий skill slot, дублирование редактора и устаревшие кнопки.

**Design-doc:** [post-sprint46-unblock-fixes](design/active/post-sprint46-unblock-fixes.md)

**Задачи:**

- [ ] Переназначить хоткеи: герои на `Digit1`…`Digit5`, навыки активного героя на `KeyQ`…`KeyT`, интерфейсные `KeyQ/KeyW/KeyE` временно убрать.
- [ ] Починить третий skill slot: навык Лиры "Осколки" и другие 3+ навыки срабатывают кликом и хоткеем.
- [ ] Перебалансировать раннюю Главу 1: L3 = `Лекарь + 2 Громилы`, L4 = `2 Лекаря + 2 Громилы`, колдунов сдвинуть ниже, добавить два новых уровня Главы 1.
- [ ] Убрать дублирование редактирования скриптов: right panel остаётся guidance/preview, основной editing surface один.
- [ ] Убрать кнопку "Лекарь выше Громилы"; lesson должен учить через существующий priority control, а не делать действие за игрока.
- [ ] Убрать бесполезную кнопку "Запустить" на script screen.
- [ ] Добавить regression coverage по хоткеям, skill slot 3, новой лестнице L3/L4, отсутствию дублирующего editor и устаревших кнопок.

### Порядок и зависимости

Sprint 47 не меняет semantics `scriptEngine`: последовательная/parallel execution вынесена в отдельный [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md) со статусом `needs-architecture`.

Если во время реализации выяснится, что удаление дублирующего editor требует изменения ScriptEngine/runtime contract, остановиться и вернуть вопрос архитектору.

### Общие файлы Sprint 47

| Файл/зона | Почему общий |
|-----------|--------------|
| `src/core/inputSystem.ts` | battle hotkeys, skill slot routing |
| `src/ui/uiManager.ts` | интерфейсные hotkeys, battle panel, skill controls |
| `src/core/levelManager.ts` | каталог уровней Главы 1 |
| `src/core/worldMap.ts` | новые узлы/доступность Главы 1 |
| `src/ui/arenaPrepScreen.ts` | right panel guidance, priority lesson, duplicate editor cleanup |
| `src/ui/nodeEditor.ts` | основной script editing surface, obsolete run button |
| `src/tests/e2e/` | regression coverage |

### Тест-кейсы Sprint 47

- [ ] В бою `Digit1`…`Digit5` выбирают героев, `KeyQ`…`KeyT` запускают навыки активного героя.
- [ ] `KeyQ/KeyW/KeyE` больше не переключают интерфейсные вкладки во время обычного боя/редактора.
- [ ] Третий навык Лиры после прокачки "Осколков" запускается хоткеем и кликом.
- [ ] Новый профиль проходит L3 (`Лекарь + 2 Громилы`) и L4 (`2 Лекаря + 2 Громилы`) без обязательной арены; колдуны появляются позже.
- [ ] В prep/editor нет двух равноправных мест редактирования одного скрипта.
- [ ] Нет кнопки "Лекарь выше Громилы"; игрок меняет priority order через основной control.
- [ ] На script screen нет бесполезной кнопки "Запустить".

## Architecture Gate Next

- [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md) — P1, `needs-architecture`: определить новую default semantics независимых `если -> то`, action arbitration, migration и flow/debug contract до разработки.

## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) и стабилизационные спринты 38–42 закрыты функционально, но внешний плейтест lorwok показал P1-разрыв: игроку нужно дольше поиграть руками, затем линейно пройти Гл.1 без обязательного гринда и только после этого получить обученную автоматизацию без пресетов.

Следующий пакет после Sprint 46 должен пройти PM/architect gate перед разработкой.

Технический ускоряющий бэклог остаётся важным, но уступает этому продуктово подтверждённому P1-разрыву до повторной проверки хука.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
