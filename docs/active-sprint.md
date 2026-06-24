# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

Нет активного спринта. Следующий пакет после Sprint 49 должен пройти PM/architect gate перед разработкой.

## Архитектурное планирование: миграция на доменную схему

**Статус:** planning-only, не считается продуктовым/разработческим спринтом.

**Цель:** подготовить безопасную пошаговую миграцию к доменной схеме из
[domain-map](architecture/domain-map.md), не меняя текущее поведение игры без
явных regression tests и ручной проверки.

**Правило запуска dev:** tech-lead/dev-агенты не стартуют, пока не готовы:
test coverage audit, migration roadmap, design-doc каждого slice и критерии
приёмки.

### Верхнеуровневые TODO

- [ ] **Проверить baseline поведения.** Составить regression matrix текущей игры:
  новый профиль, ручной бой, automation unlock, script editor, rewards,
  workshop, replay/endless, localStorage/reset, analytics/feedback.
- [ ] **Проверить достаточность тестов.** Сопоставить matrix с unit/E2E:
  какие сценарии уже закрыты, где нужны characterization tests до миграции,
  какие старые Playwright-сценарии защищают UX, а какие проверяют случайный DOM.
- [ ] **Провести доменный inventory.** Найти текущие места дублирования фактов:
  текст/hotkeys, enemy cards, reward summaries, script diagnostics, visual ids,
  storage keys, combat calculations/view-models.
- [ ] **Составить migration roadmap.** Разбить миграцию на независимые slices,
  оценить порядок, зависимости, общие файлы, что можно параллелить, что строго
  последовательно.
- [ ] **Завести design-doc на каждый slice.** В каждом доке зафиксировать:
  текущий owner, целевой owner, contract/interface, пошаговую миграцию,
  критерии удаления старого пути, tests/guardrails, ручной QA.
- [ ] **Оценить размер пакета.** Дать реалистичную оценку количества
  разработческих спринтов и выделить минимальный полезный первый пакет, который
  уменьшает дублирование без big-bang refactor.
- [ ] **Подготовить tech-lead handoff.** Сформировать список ready-задач,
  sequencing, worktree strategy и запреты на параллельные правки общих файлов.

### Предварительные migration slices

| Slice | Цель | Предварительный статус |
|-------|------|------------------------|
| Test baseline / characterization | Защитить текущее поведение до миграции | needs-audit |
| Text / Copy / Input Language | Убрать строки с hotkey literals и ввести token/action-id контракт | needs-design |
| Graphics / Visual Assets + gallery | Ввести visual catalog и viewer для art-приёмки без прохождения игры | needs-design |
| Content Catalog / Enemy ViewModel | Один владелец enemy names/roles/tactics/weaknesses для prep/battle/replay | needs-design |
| Combat trace / BattleSummary | Объяснимые расчёты урона/лечения/status modifiers и summary для потребителей | needs-design |
| Rewards / Post-Battle ViewModel | UI рисует reward plan, не пересчитывает награды/summary локально | needs-design |
| Persistence registry | Owner/version/reset/migration policy для localStorage keys | needs-design |
| Presentation/shared view-model guardrails | Защитить UI от повторного локального собирания cards/controls/facts | needs-design |

### Контекст уже закрытого gate

Эти архитектурные задачи уже реализованы и остаются reference-контекстом, а не
текущей работой:

- [x] [post-sprint47-ui-onboarding-cleanup](design/reference/post-sprint47-ui-onboarding-cleanup.md) — P1, `done`: Sprint 48 реализован; hotkey registry, guided overlay, right panel simplification, editor sync и combat log docking закрыты без изменения runtime semantics.
- [x] [parallel-default-rule-semantics](design/reference/parallel-default-rule-semantics.md) — P1, `done`: Sprint 49 реализован; новые/default scripts используют `version: 3`, runtime оценивает правила независимо и выбирает максимум одно действие через arbitration/debug contract; v1/v2 остаются compat без silent migration.

## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md), стабилизационные спринты 38–42 и follow-up Sprint 43–49 закрыты функционально. Следующий большой технический пакет — доменная миграция, чтобы дальнейшие фичи не плодили вторые источники правды в UI, логике, текстах, графике и persistence.

Следующий пакет после Sprint 49 должен пройти PM/architect gate перед разработкой.

Технический ускоряющий бэклог остаётся важным, но уступает этому продуктово подтверждённому P1-разрыву до повторной проверки хука.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
