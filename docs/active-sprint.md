# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

### Sprint 41 — arena-prep layout v3: состав в E-таб, правая панель = скрипт-панель, персонажи выше

**Тема:** закрыть layout-блокеры dogfooding после Sprint 40: «Состав отряда» переезжает из сжатой правой панели в нижнюю `E — Отряд` панель (которая в planning-режиме пустует); правая панель аренa-prep заменяет отдельный `#battle-script-panel` и становится расширяемой через drag-resize (как `#bottom-bar`); flow-скрипт в planning-режиме скрыт (его смотрят в `W`-редакторе); персонажи поднимаются выше, чтобы `#bottom-bar` не перекрывал нижний ряд при 5+ героях.

**Эпик:** [core-loop-2](design/epics/core-loop-2.md) · **Дизайн-док:** [arena-prep-layout-v3](design/active/arena-prep-layout-v3.md) (status: needs-architecture, архитектурный план внутри)

**Порядок и зависимости.** Внутри одного worktree последовательно по архитектурному плану: layout-bump → CSS+resize-handle → party-tab-fill → arenaPrep refactor → E2E. Общие файлы: `src/ui/arenaPrepScreen.ts` + `src/ui/uiManager.ts` + `index.html`.

| # | Приоритет | Задача | Файлы | Зависимость |
|---|-----------|--------|-------|-------------|
| L1 | P0 | `PARTY_BOTTOM_PADDING = 200` + unit-тест на видимость 5 героев | `src/core/levelManager.ts`, unit-тест | первая, атомарна |
| L2 | P0 | CSS + drag-resize handle для `#battle-script-panel.planning-mode`; persist ширины в `playerSettings.prepRightPanelWidth` | `index.html`, `src/ui/uiManager.ts`, `src/core/playerSettings.ts` | после L1 |
| L3 | P0 | `fillPartyTabForPrep(partyData)` в `uiManager` — заполняет `#tab-party` карточками prep (stаты + toggle выбора + locked-state); `enterPlanningMode`/`exitPlanningMode` вызывают её/отчищают | `src/ui/uiManager.ts` | после L2 |
| L4 | P0 | `arenaPrepScreen` рефактор: удалить `rightPanel` overlay и `renderComposition` из правой панели; inspector рендерить в `#battle-script-flow`; навешивать `planning-mode` на `#battle-script-panel`; composition-выбор через `#tab-party` колбэки | `src/ui/arenaPrepScreen.ts`, `src/main.ts` | после L3 |
| L5 | P0 | E2E: состав в `#tab-party`, drag-resize правой панели, видимость 5 героев при `#bottom-bar`, flow скрыт в planning-режиме | `src/tests/e2e/arena-battle-prep.spec.ts`, `src/tests/e2e/helpers.ts` | после L4 |

**Общие файлы:** `src/ui/arenaPrepScreen.ts` (правится в L4), `src/ui/uiManager.ts` (правится в L2, L3, L4), `index.html` (правится в L2). Ведёт один dev в одном worktree, последовательно.

### Тест-кейсы спринта 41

- [ ] На арене L1 planning-режим: `#battle-script-panel.planning-mode` показывает inspector героя; `.flow-rule` НЕ виден.
- [ ] На арене L3 (5 героев) `#tab-party` содержит 5 `[data-prep-char]` карточек; клик по каждой меняет фокус в inspector; выбранные отмечены `✓`.
- [ ] Drag `#right-panel-resize-handle` меняет ширину `#battle-script-panel` в [280, 600]; после reload ширина persist-ится.
- [ ] На арене L3 при 5 героях нижний ряд не пересекает boundingbox `#bottom-bar`.
- [ ] На арене L1 manual-mode inspector в правой панели показывает только имя/статы/экип/пассив; auto-mode раскрывает priority editor + templates (Sprint 40 invariant сохраняется).
- [ ] Locked-герои в `#tab-party` disabled с текстом «Открывается после ур. X» / «Нанимается за N эсс.».
- [ ] Полный `npm run test:e2e` зелёный; `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

**Ворота завершения.** Спринт закрыт, когда все 5 подзадач `[x]`, дизайн-док перенесён в `design/reference/arena-prep-layout-v3.md` с записанным «Исход:» (сработало/нет/неясно относительно success-метрики dogfooding на L3 с 5 героями), и layout-блокеры из owner dogfooding 2026-06-21 подтверждены повторным dogfooding-ом.





## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) и стабилизационные спринты 38–40 закрыты функционально. Sprint 40 закрыл dogfooding-блокеры аренa-prep (inspector mode-aware, templates back, layout reorder, stable entity→card mapping, selection events split, single threat-card builder). Следующий шаг — dogfooding 1–2 мин и/или ускоряющий техрефакторинг из бэклога.

После Sprint 40 не начинать новый продуктовый UX-слой вслепую: ближайшие два слота лучше отдать ускоряющему рефакторингу из [технического бэклога](backlog.md#технический-ускоряющий-бэклог--2026-06-21), если dogfooding Sprint 40 не обнаружит P0/P1 продуктовый разрыв.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
