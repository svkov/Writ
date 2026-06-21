# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

### Sprint 40 — arena-prep shell v2: inspector mode-aware + templates back + layout reorder

**Тема:** закрыть dogfooding-блокеры после Sprint 39 на аренa-prep: inspector героя раскрывается только в auto-режиме, кнопки 4 шаблонов возвращаются, состав подымается в верх правой панели, дублирующий блок «ФОКУС ГЕРОЯ» убирается; параллельно починить контракты — `notifySelectionChanged` не пере-загружает уровень на пустом клике, `entity→card` мапится по стабильному id, а не по имени-строке, `threat-card` отрисовывается одним shared builder.

**Эпик:** [core-loop-2](design/epics/core-loop-2.md) · **Дизайн-док:** [arena-prep-shell-v2](design/active/arena-prep-shell-v2.md) (status: needs-architecture, архитектурный план внутри)

**Порядок и зависимости.** Внутри одного worktree последовательно по архитектурному плану: B2 → B1 → B3 → A3 → A1 → A2. B2 атомарно правит `levelManager`; B1+B3 правят `arenaPrepScreen`+`main.ts` под контракт; A-поток правит только `arenaPrepScreen` (layout/inspector/templates) и заканчивается на E2E.

| # | Приоритет | Задача | Файлы | Дока/статус |
|---|-----------|--------|-------|-------------|
| B2 | P1 | `levelManager` сторит `Map<entityId, LevelEnemyCard>` и отдаёт `getEnemyCardByEntityId` | `src/core/levelManager.ts`, unit-тест | готов к разработке после архитектурного ревью |
| B1 | P1 | `notifySelectionChanged`/`onFocusCharacter` split в `arenaPrepScreen`+`main.ts` + кэш `prevSelectedIds` | `src/ui/arenaPrepScreen.ts`, `src/main.ts` | после B2 |
| B3 | P1 | `createThreatCard(enemy, mode)` shared builder; `arenaPrepScreen` (`inspectCard`, `enemyList`) переходит на него | `src/ui/prepSharedControls.ts` (новый) либо `src/ui/scriptEditorControls.ts` (расширение), `src/ui/arenaPrepScreen.ts` | после B1 |
| A3 | P0 | Layout reorder правой панели: шапка → состав → inspector → threats (chip) → footer (mode+В бой); дублирующий «ФОКУС ГЕРОЯ» убран из footer | `src/ui/arenaPrepScreen.ts` | после B3 |
| A1 | P0 | `renderHeroInspector` ветвится по `autoMode`: `manual` = статы+экип+пассив, `auto` = + priority editor + rules preview | `src/ui/arenaPrepScreen.ts` | после A3 |
| A2 | P0 | Templates back в auto-mode: 4 кнопки (`starter_focus`, `skill_rotation`, `focus_weakest`, `anti_healer`) через `RULE_TEMPLATES`/`createTemplateScript` | `src/ui/arenaPrepScreen.ts`, `src/core/ruleTemplates.ts` (чтение) | после A1 |

**Общие файлы:** `src/ui/arenaPrepScreen.ts` — правится в B1, B3, A3, A1, A2; ведёт один dev в одном worktree, последовательно. `src/main.ts` — правится в B1 и B2 (маппинг). `src/tests/e2e/arena-battle-prep.spec.ts` — расширется в конце на все 6 подзадач.

### Тест-кейсы спринта 40

- [ ] На арене L1 `autoMode=true` → inspector героя видит `P1`/`P2` priority editor и 4 кнопки шаблонов; клик «Ротация скиллов» добавляет правила `use_skill` по готовности и отображает их в rules-preview.
- [ ] На арене L1 переключение «Вручную» → inspector **не** показывает priority editor и блок rules; видны только имя/класс/ур., статы, экипировка, пассив.
- [ ] Клик по уже выбранному герою (без изм. состава) **не** пере-загружает `levelManager.loadLevel`; `pinnedEnemyId` остаётся; экран не мерцает.
- [ ] Hover по врагу на canvas + клик по другому врагу: карточка угрозы показывает данные конкретного врага через `levelManager.getEnemyCardByEntityId`, а не по имени-строке.
- [ ] На арене с двумя врагами одного `name` (2 «Громила») hover/click по каждому показывает корректную карточку конкретного врага.
- [ ] Правая панель: состав сразу после шапки; inspector за составом; «Угрозы» — compact chip; footer не дублирует inspector.
- [ ] `starter_focus`-onboarding-блок и кнопка `starter_focus` в блоке шаблонов не дублируются: до `roster.hasSeenFirstEditorTutorial()` — onboarding-блок; после — кнопка в общем блоке.
- [ ] После `openWorkshop` и возврата inspector пере-загружает статы, кнопки шаблонов и `appliedTemplates` не теряются.
- [ ] `pinnedEnemyId` после оправданного пере-выбора состава (новый `loadLevel`) обновляется на первый враг нового состава, а не зависает на старом entity-id.
- [ ] Полный `npm run test:e2e` остаётся зелёным; `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

**Ворота завершения.** Спринт закрыт, когда все 6 подзадач `[x]`, дизайн-док перенесён в `design/reference/arena-prep-shell-v2.md` с записанным «Исход:» (сработало/нет/неясно относительно success-метрики dogfooding 1–2 мин), и PT 2026-06-20 owner-script-editor-followup пункты #2, #8, #3, #4 подтверждены повторным dogfooding-ом (не «вслепую» — по `feedback-log.md` статусу «проверено»).

_Note: `needs-architecture` → `ready` переводится после того, как архитектор явно подтвердит план в дизайне-доке (или сам PT-сессии — PM может выпустить архитектора-субагента по триггеру `НУЖЕН ARCHITECT`, но в этой сессии план уже записан внутри дока как результат совместной PM+architect работы)._



## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) и стабилизационный Sprint 39 закрыты функционально. Следующий шаг перед новым продуктовым UX-слоем — dogfooding и/или ускоряющий техрефакторинг из бэклога.

После Sprint 39 не начинать новый продуктовый UX-слой вслепую: ближайшие два слота лучше отдать ускоряющему рефакторингу из [технического бэклога](backlog.md#технический-ускоряющий-бэклог--2026-06-21), если dogfooding не обнаружит P0/P1 продуктовый разрыв.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
