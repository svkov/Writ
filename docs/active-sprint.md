# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

## Спринт 46 — Приоритеты атак и параллельные правила

**Тема:** после первого skill automation игрок учится задавать priority targets ("Лекарь выше Громилы"), а правила в novice UI читаются как независимые action cards с явным объяснением arbitration.

**Design-doc:** [guided-target-priorities-parallel-rules](design/active/guided-target-priorities-parallel-rules.md)

**Задачи:**

- [ ] Добавить guided priority lesson: игрок добавляет `Лекарь` выше `Громила` в priority list.
- [ ] Правое окно объясняет роль лекаря, ожидаемую цель и почему герой будет фокусить её первой.
- [ ] Перевести novice UI правил на независимые action cards, не требующие понимать порядок строк как программу.
- [ ] Явно объяснить arbitration: одно действие героя за тик; если применимо несколько карточек, выбирается первое/приоритетное по существующей v2-модели.
- [ ] Спрятать advanced sequences/legacy sequence affordance из первого path, оставив совместимость старых scripts/templates.
- [ ] Добавить flow explanation: выбранный priority + fired rule.
- [ ] Добавить E2E/regression: guided priority lesson, видимый target reason, старый v1/v2 script загружается без потери поведения.

### Порядок и зависимости

Sprint 46 стартует только после принятого Sprint 45: analyzer/shared-controls уже должны существовать и использоваться UI без локальной диагностики.

Нельзя менять `scriptEngine` на multi-action-per-tick и нельзя создавать второй priority/rule editor.

### Общие файлы Sprint 46

| Файл/зона | Почему общий |
|-----------|--------------|
| `src/core/scriptEngine.ts` | v2 semantics: target priorities -> first matching action rule |
| `src/core/scriptRuleAnalyzer.ts` | shared warnings/suggestions для priority lesson, если нужны |
| `src/ui/scriptEditorControls.ts` | rule cards, priority controls, advanced sequence affordance |
| `src/ui/arenaPrepScreen.ts` | guided priority lesson/right-panel hierarchy |
| `src/core/ruleTemplates.ts` | defaults/templates/legacy compatibility |
| `src/ui/flowRenderer.ts` | объяснение выбранного priority и сработавшего rule |
| `src/tests/e2e/` | guided priority lesson и старые scripts regression |

### Тест-кейсы Sprint 46

- [ ] В guided lesson игрок добавляет `Лекарь` выше `Громила` в priority list.
- [ ] Правое окно объясняет роль лекаря и показывает, что герой будет фокусить его первым.
- [ ] Новое правило по умолчанию отображается как независимая карточка, без требования понимать порядок строк.
- [ ] UI явно объясняет arbitration: одно действие героя за тик; если применимо несколько карточек, выбирается первое/приоритетное по существующей v2-модели.
- [ ] Advanced sequence можно раскрыть/создать, но он не виден как основной путь новичка.
- [ ] Старый скрипт загружается без потери поведения или получает безопасную миграцию.
- [ ] В бою видно, что герой атакует приоритетную цель и почему.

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
