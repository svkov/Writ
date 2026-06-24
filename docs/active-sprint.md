# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

## Спринт 48 — UI/onboarding cleanup после Sprint 47

**Тема:** убрать stale hotkey copy, сделать первый вход в редактор скриптов guided, упростить right panel, поправить ergonomics редактора, selection sync и combat log layout.

**Design-doc:** [post-sprint47-ui-onboarding-cleanup](design/active/post-sprint47-ui-onboarding-cleanup.md)

**Задачи:**

- [ ] Вынести player-facing hotkey labels в общий registry/config и заменить устаревшие подсказки (`Z/X`, tab `Q/W/E`, battle top-right).
- [ ] Нижние вкладки показывают только `Навыки`, `Скрипт`, `Отряд` без hotkey labels.
- [ ] Первый automation lesson затемняет экран, указывает на bottom tab `Скрипт` и проводит через создание `skill ready -> use skill` для одного персонажа.
- [ ] После завершения урока показать короткую подсказку, что остальных героев можно настроить так же.
- [ ] Упростить prep right panel: сверху `Назад` + широкая `В бой`, ниже optional objectives; убрать hero priorities/rules/inspector.
- [ ] Починить priority label stale bug: первый row обновляет label при смене selector (`any -> support` и т.п.).
- [ ] В editor при выборе `если skill X ready` автоматически выставлять/предлагать `то use skill X`; изменение action не мутирует condition.
- [ ] Analyzer suggestion chips не растягиваются на всю ширину editor.
- [ ] Выбор героя во вкладке `Скрипт` синхронизирует yellow highlight на battle scene в prep.
- [ ] Combat log attached к bottom panel и collapsed by default.
- [ ] Добавить regression coverage по stale copy, guided overlay, right panel simplification, editor ergonomics, selection sync и combat log docking.

### Порядок и зависимости

Sprint 48 не меняет `scriptEngine.evaluateScript`, schema versions или runtime semantics. [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md) стартует отдельным Sprint 49 только после приёмки/merge Sprint 48.

### Общие файлы Sprint 48

| Файл/зона | Почему общий |
|-----------|--------------|
| `src/core/inputSystem.ts` / новый hotkey registry | source of truth для hotkey labels/copy |
| `src/ui/uiManager.ts` | bottom tabs, top-right hint, combat log layout, selection sync |
| `src/ui/arenaPrepScreen.ts` | right panel layout, guided overlay orchestration |
| `src/ui/nodeEditor.ts` | script tab selection, first automation flow integration |
| `src/ui/scriptEditorControls.ts` | priority label, skill condition/action auto-grow, suggestion chip layout |
| `src/ui/flowRenderer.ts` | проверить copy/flow compatibility |
| `src/tests/e2e/` | regression coverage |

### Тест-кейсы Sprint 48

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

## Architecture Gate Next

- [x] [post-sprint47-ui-onboarding-cleanup](design/active/post-sprint47-ui-onboarding-cleanup.md) — P1, `ready`: архитектурный план добавлен; hotkey registry, guided overlay, right panel simplification, editor sync и combat log docking разложены по существующим boundaries.
- [x] [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md) — P1, `ready`: architecture gate пройден; dependency уточнён — запускать после Sprint 48, runtime migration остаётся отдельной.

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
