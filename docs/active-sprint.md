# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

## Спринт 45 — Первое правило навыка без пресетов

**Тема:** первое знакомство с автоматизацией становится guided, но не пресетом: игрок сам собирает `если скилл готов -> использовать скилл`, получает автодополнение/диагностику и видит срабатывание в бою.

**Design-doc:** [guided-skill-automation](design/active/guided-skill-automation.md)

**Задачи:**

- [ ] Ввести общий чистый analyzer для правил (`scriptRuleAnalyzer` или близкий модуль): suggestions, warnings/impossible reasons, без DOM и без live ECS evaluation.
- [ ] Покрыть analyzer unit tests: `skill ready -> use skill`, `use skill -> suggest ready condition`, heal/shield suggestion для Фреи, impossible-for-hero warning.
- [ ] Подключить analyzer к shared `scriptEditorControls`: UI только отображает suggestions/warnings и применяет accepted suggestion, без локальной grammar validation.
- [ ] Перестроить first guided automation path в arena prep/right panel: после unlock игрок видит задачу собрать skill rule сам, а не готовый пресет.
- [ ] Скрыть пресеты из первого guided path, но оставить их доступными позже/advanced; existing script data не менять.
- [ ] Добавить E2E: игрок создаёт skill-ready -> use-skill rule, запускает бой и видит, что правило сработало.

### Порядок и зависимости

Sprint 45 стартует после принятых Sprint 43–44: manual-first и линейная Гл.1 уже задают место первого automation lesson. Sprint 46 зависит от analyzer/shared-controls результата Sprint 45.

Нельзя переходить к Sprint 46, если analyzer реализован локально в UI или guided flow использует готовый пресет вместо собранного игроком правила.

### Общие файлы пакета 45–46

| Файл/зона | Почему общий |
|-----------|--------------|
| `src/core/scriptEngine.ts` | grammar/runtime metadata и fail reasons |
| `src/core/scriptRuleAnalyzer.ts` или `src/core/editor/scriptRuleAnalyzer.ts` | общий pre-battle analyzer для Sprint 45 и подсказок Sprint 46 |
| `src/ui/scriptEditorControls.ts` | shared controls для suggestions/warnings/priority UI |
| `src/ui/arenaPrepScreen.ts` | guided lesson/right-panel hierarchy |
| `src/core/ruleTemplates.ts` | пресеты скрыты из первого path, но остаются advanced |
| `src/core/roster.ts` | profile-scoped lesson flags |
| `src/ui/flowRenderer.ts` | визуальное подтверждение срабатывания правила |
| `src/tests/e2e/` | guided automation и будущий priority lesson |

### Тест-кейсы Sprint 45

- [ ] После unlock automation игрок видит guided task на создание skill rule, а не готовый пресет.
- [ ] Выбор условия `Скилл X готов` автозаполняет/предлагает действие `Использовать скилл X`.
- [ ] Выбор действия `Использовать скилл X` предлагает добавить условие готовности.
- [ ] Для Фреи условие `Союзник HP < N%` предлагает heal/shield action, если он доступен.
- [ ] Невозможное правило подсвечивается с причиной до запуска боя.
- [ ] Analyzer unit tests покрывают MVP-autocomplete и impossible-for-hero warning.
- [ ] Созданное игроком правило срабатывает в бою и это видно в UI/flow.

## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) и стабилизационные спринты 38–42 закрыты функционально, но внешний плейтест lorwok показал P1-разрыв: игроку нужно дольше поиграть руками, затем линейно пройти Гл.1 без обязательного гринда и только после этого получить обученную автоматизацию без пресетов.

Следующий пакет должен пройти architect gate перед разработкой:

| Спринт | Цель | Док |
|--------|------|-----|
| 46 | Обучение приоритетам атак + параллельная модель правил по умолчанию | [guided-target-priorities-parallel-rules](design/active/guided-target-priorities-parallel-rules.md) |

Технический ускоряющий бэклог остаётся важным, но уступает этому продуктово подтверждённому P1-разрыву до повторной проверки хука.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
