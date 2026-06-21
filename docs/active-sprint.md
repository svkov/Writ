# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

### Спринт 39 — Единый UI-компонент редактора скриптов

Сигнал: техническая приёмка после [script-editor-prep-ux](design/reference/script-editor-prep-ux.md) и owner-observation 2026-06-21. В коде есть общая модель скриптов, но UI приоритетов/правил рендерится отдельно в arena prep, full preparation editor, node editor и flow view. Спринт убирает дублирование перед следующим dogfooding, не меняя семантику ScriptEngine.

**Статус:** ready. Worktree reconciliation закрыт: stale worktrees `feat/sprint-38` и `feat/sprints-33-37` уже приняты в `main`, а старая ветка `feat/sprints-33-34` с text registry помечена `abandoned` в decision-log. Архитектурный план готов, [script-editor-shared-ui](design/active/script-editor-shared-ui.md) переведён в `ready`.

- [x] **ГОРИТ: reconcile active worktrees** — смержить или явно закрыть все активные worktree (`main`, `automate_rpg_sprint33`, `automate_rpg_tl_33_37`, `automate_rpg_sprint38`), восстановить/решить судьбу потерянного text registry из `feat/sprints-33-34`, убрать фантомные `done`-спринты перед новой разработкой.
  → [decision-log: Worktree reconciliation before new sprint work](architecture/decision-log.md)
- [x] **Architecture gate для shared script editor UI** — запустить архитектора по [script-editor-shared-ui](design/active/script-editor-shared-ui.md), добавить архитектурный план, boundaries, sequencing и decision-log; только после этого статус design-doc может стать `ready`.
  → [script-editor-shared-ui](design/active/script-editor-shared-ui.md)

- [ ] **Shared priority editor controls** — вынести общий builder/component для строк `P1/P2/P3`, value-select по типу селектора, add/remove/reorder callbacks и стабильных `data-*`.
  → [script-editor-shared-ui](design/active/script-editor-shared-ui.md)
- [ ] **Arena prep + full prep на одном priority UI** — `arenaPrepScreen.ts` и `preparationScreen.ts` используют общий priority editor, сохраняя compact/full layout.
  → [script-editor-shared-ui](design/active/script-editor-shared-ui.md)
- [ ] **Общие rule condition/action controls** — `nodeEditor.ts` и `preparationScreen.ts` используют shared builders для subject/predicate/param и action/param, включая условия «готов»/«перезаряжается».
  → [script-editor-shared-ui](design/active/script-editor-shared-ui.md)
- [ ] **Read-only flow/summary contract** — `flowRenderer.ts`, priority summary и battle highlight используют единые labels/data-attributes для priority/rule rows.
  → [script-editor-shared-ui](design/active/script-editor-shared-ui.md)
- [ ] **Регрессии editor UI** — E2E закрепляют оба editable пути и read-only highlight; старые тесты спринта 38 остаются зелёными.
  → [script-editor-shared-ui](design/active/script-editor-shared-ui.md)

### Тест-кейсы спринта 39

- [x] `git worktree list --porcelain` не показывает активных незакрытых worktree с `done`-работой вне текущей принятой линии.
- [x] Потерянный text registry из `feat/sprints-33-34` либо восстановлен/смёржен, либо явно помечен `abandoned` с причиной в decision-log.
- [x] Design-doc shared UI содержит архитектурный план и статус `ready` до старта dev.
- [ ] В arena prep inspector можно изменить `P1/P2` для Лиры и второго героя; изменения применяются в бою.
- [ ] В full preparation editor можно добавить, удалить и переставить приоритеты; результат совпадает с arena prep model.
- [ ] В `nodeEditor` и full preparation editor список условий навыка одинаково показывает «готов» и «перезаряжается».
- [ ] Flow/read-only view показывает те же labels приоритетов, а подсветка выбранного `priorityId` в бою работает.
- [ ] Полный `npm run test:e2e` зелёный после удаления дублированной разметки.

### Общие файлы

| Файл | Почему общий |
|------|--------------|
| `docs/architecture/decision-log.md` | фиксирует worktree reconciliation и architecture gate |
| `docs/agents/architect.md`, `docs/agents/pm.md`, `docs/agents/tech-lead.md` | новый процесс PM → architect → tech-lead |
| `docs/agent-workflow.md`, `AGENTS.md`, `CLAUDE.md` | статус `needs-architecture` и агентные инструкции |
| `src/ui/scriptEditorControls.ts` | новый общий UI-слой для priority/rule controls |
| `src/ui/arenaPrepScreen.ts` | compact inspector должен перейти на shared priority editor |
| `src/ui/preparationScreen.ts` | full editor содержит дубли priority/rule controls |
| `src/ui/nodeEditor.ts` | node editor содержит отдельные rule controls и priority summary |
| `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts` | read-only view и подсветка priority/rule rows |
| `src/core/scriptEngine.ts` | источник типов/labels; семантику менять нельзя |
| `src/tests/e2e/arena-battle-prep.spec.ts`, `src/tests/e2e/target-priority-and-actions.spec.ts` | регрессии editable/read-only editor UI |

## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) закрыт функционально, но перед следующим dogfooding нужен короткий тех/UX-стабилизационный спринт редактора: единый UI-слой для приоритетов и правил, чтобы полировка не расходилась между четырьмя экранами.

После Sprint 39 не начинать новый продуктовый UX-слой вслепую: ближайшие два слота лучше отдать ускоряющему рефакторингу из [технического бэклога](backlog.md#технический-ускоряющий-бэклог--2026-06-21), если dogfooding не обнаружит P0/P1 продуктовый разрыв.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
