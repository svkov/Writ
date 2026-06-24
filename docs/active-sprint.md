# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

## Спринт 49 — Parallel default rule semantics

**Тема:** новые скрипты `version: 3` исполняются как независимые `если -> то` правила: все условия оцениваются каждый тик, но герой выполняет максимум одно действие через понятный action arbitration/debug contract.

**Design-doc:** [parallel-default-rule-semantics](design/active/parallel-default-rule-semantics.md)

**Задачи:**

- [ ] Добавить `version: 3` script schema/debug types без silent migration v1/v2.
- [ ] Реализовать independent evaluation in `scriptEngine`: все enabled rules оцениваются; matched candidates попадают в debug; resolver выбирает максимум одно fired action.
- [ ] Сохранить one-action-per-tick budget и compat behavior для v1/v2 scripts.
- [ ] Реализовать action arbitration ranks/reasons: support/defense/offense/basic attack/wait, cooldown/unavailable/no-target/higher-priority/same-rank reasons.
- [ ] Перевести default templates/editor-created scripts/first automation path на v3; старые saves/templates/replays остаются compat.
- [ ] Добавить/обновить analyzer warnings для v3 conflicts, `use_skill` without ready, `switch_target`, missing fallback и т.п.
- [ ] Обновить flow/debug UI: показывать matched rules, fired rule, rejected candidates и arbitration reason; v1/v2 показывать compat label.
- [ ] Добавить migration preview/banner для v1/v2 в editor без автоматического применения.
- [ ] Добавить unit/storage/E2E coverage и обновить `ARCHITECTURE.md`.

### Порядок и зависимости

Sprint 49 стартует после принятого Sprint 48. Нельзя менять manual hotkeys, balance, prep right-panel layout или first automation overlay кроме необходимых адаптаций к v3 debug/flow.

### Общие файлы Sprint 49

| Файл/зона | Почему общий |
|-----------|--------------|
| `src/core/scriptEngine.ts` | schema, runtime semantics, debug contract |
| `src/core/scriptRuleAnalyzer.ts` | v3 warnings/suggestions |
| `src/core/ruleTemplates.ts` | new/default v3 scripts |
| `src/core/scriptLibrary.ts` | localStorage preservation v1/v2/v3 |
| `src/ui/scriptEditorControls.ts` | migration banner/controls, analyzer copy |
| `src/ui/flowRenderer.ts` | matched/fired/rejected visualization |
| `src/ui/nodeEditor.ts` | editor integration and flow debug |
| `src/ui/uiManager.ts` | battle flow debug consumer |
| `src/ui/arenaPrepScreen.ts` | only if needed for v3 defaults; no right-panel editor regression |
| `src/tests/` and `src/tests/e2e/` | unit/storage/E2E coverage |

### Тест-кейсы Sprint 49

- [ ] Два независимых правила с разными условиями оба оцениваются, даже если первое true.
- [ ] Если два rules хотят несовместимые active actions за один tick, UI показывает arbitration reason.
- [ ] Rule order больше не делает нижнее правило unreachable только потому, что верхнее true.
- [ ] Skill-ready use-skill выигрывает у basic attack; cooldown/unavailable skill не блокирует attack fallback.
- [ ] Старый v1/v2 script сохраняет compat behavior и показывает migration banner/preview без silent migration.
- [ ] New/default scripts/templates сохраняются как `version: 3` в existing script-library storage key and survive reload.
- [ ] Flow view показывает selected priority, matched rules, fired action and rejected candidates.
- [ ] `scriptEngine` по-прежнему возвращает максимум одно действие на тик; multi-action-per-tick не появляется.

## Architecture Gate Next

- [x] [post-sprint47-ui-onboarding-cleanup](design/reference/post-sprint47-ui-onboarding-cleanup.md) — P1, `done`: Sprint 48 реализован; hotkey registry, guided overlay, right panel simplification, editor sync и combat log docking закрыты без изменения runtime semantics.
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
