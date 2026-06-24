# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

Нет активного dev-спринта: после PT 2026-06-24 Sprint 47 follow-up нужен architecture gate и явное OK пользователя на разбиение следующих работ.

## Proposed Next Sprints

- **Sprint 48 — UI/onboarding cleanup после Sprint 47**: [post-sprint47-ui-onboarding-cleanup](design/active/post-sprint47-ui-onboarding-cleanup.md), `needs-architecture`. Scope: stale hotkey copy, hotkey text registry, first automation guided overlay, simplified prep right panel, editor ergonomics, scene selection sync, docked/collapsed combat log.
- **Sprint 49 — Parallel default rule semantics**: [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md), `ready` после architecture gate. Scope: `version: 3`, independent if-then evaluation, one-action-per-tick arbitration, migration/compat, flow/debug contract.

## Architecture Gate Next

- [post-sprint47-ui-onboarding-cleanup](design/active/post-sprint47-ui-onboarding-cleanup.md) — P1, `needs-architecture`: разложить hotkey registry, guided overlay, right panel simplification, editor sync и combat log docking по коду.
- [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md) — P1, `ready`: architecture gate пройден; архитектор должен только проверить совместимость порядка Sprint 48/49 и отметить дополнительные зависимости, если они есть.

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
