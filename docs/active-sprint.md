# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

Нет активного разработческого спринта. Завершённые migration slices
перенесены в [`completed-phases.md`](completed-phases.md).
Следующие migration slices запускать только из отдельного worktree/ветки.

## Архитектурное планирование: миграция на доменную схему

**Статус:** planning-only, не считается продуктовым/разработческим спринтом.

**Цель:** подготовить безопасную пошаговую миграцию к доменной схеме из
[domain-map](architecture/domain-map.md), не меняя текущее поведение игры без
явных regression tests и ручной проверки.

**Правило запуска dev:** tech-lead/dev-агенты не стартуют, пока не готовы:
test coverage audit, migration roadmap, design-doc каждого slice и критерии
приёмки.

### Верхнеуровневые TODO

- [x] **Проверить baseline поведения.** Составить regression matrix текущей игры:
  новый профиль, ручной бой, automation unlock, script editor, rewards,
  workshop, replay/endless, localStorage/reset, analytics/feedback.
- [x] **Проверить достаточность тестов.** Сопоставить matrix с unit/E2E:
  какие сценарии уже закрыты, где нужны characterization tests до миграции,
  какие старые Playwright-сценарии защищают UX, а какие проверяют случайный DOM.
- [x] **Провести доменный inventory.** Найти текущие места дублирования фактов:
  текст/hotkeys, enemy cards, reward summaries, script diagnostics, visual ids,
  storage keys, combat calculations/view-models.
- [x] **Составить migration roadmap.** Разбить миграцию на независимые slices,
  оценить порядок, зависимости, общие файлы, что можно параллелить, что строго
  последовательно.
- [x] **Завести design-doc на каждый slice.** В каждом доке зафиксировать:
  текущий owner, целевой owner, contract/interface, пошаговую миграцию,
  критерии удаления старого пути, tests/guardrails, ручной QA.
- [x] **Оценить размер пакета.** Дать реалистичную оценку количества
  разработческих спринтов и выделить минимальный полезный первый пакет, который
  уменьшает дублирование без big-bang refactor.
- [x] **Подготовить tech-lead handoff.** Сформировать список ready-задач,
  sequencing, worktree strategy и запреты на параллельные правки общих файлов.

### Детальный список задач planning gate

#### 0. Обновить фактическую карту кода

- [x] Запустить read-only codebase inventory по [`docs/agents/codebase-auditor.md`](agents/codebase-auditor.md), потому что последний аудит 2026-06-22 был до Sprint 44-49 и уже устарел для доменной миграции.
- [x] Создать отчёт [`docs/audits/codebase-inventory/2026-06-24.md`](audits/codebase-inventory/2026-06-24.md) с фокусом на доменные границы: owner facts, duplicate UI facts, deprecated paths, high-risk modules, missing tests.
- [x] Обновить [`docs/audits/codebase-inventory/index.md`](audits/codebase-inventory/index.md): `Last run`, `Last report`, `Next due`, `Run History`.
- [x] Перенести findings в этот planning gate как входные сигналы, не превращая их автоматически в dev-задачи.

#### 1. Baseline / characterization matrix

- [x] Завести [`docs/architecture/domain-migration-test-matrix.md`](architecture/domain-migration-test-matrix.md).
- [x] Зафиксировать golden paths текущего поведения:
  - новый профиль → title → world map → L1 manual;
  - ручной бой несколькими героями: выбор active hero, basic attack, skill slots, target switching;
  - automation unlock flow после ручной Главы 1;
  - first script lesson, v3 default rules, compat v1/v2 scripts;
  - prep composition/focus/editor, workshop round-trip;
  - post-battle rewards, loot choice/auto-grant, level-up/unlock summaries;
  - world map progression, optional arena, retry/failure;
  - replay, endless, sandbox;
  - localStorage reset/migration/corrupt saves;
  - analytics/feedback no-track/buffer behavior.
- [x] Для каждого golden path указать: существующие unit tests, существующие E2E, missing coverage, manual QA note.
- [x] Разделить E2E на contract tests vs stale layout tests: что защищает поведение, а что можно заменить после view-model extraction.
- [x] Сформировать список characterization tests, которые нужно добавить **до** любой миграции.

#### 2. Domain inventory

- [x] Для каждого домена из [`domain-map`](architecture/domain-map.md) заполнить таблицу в [`domain-inventory.md`](architecture/domain-inventory.md):
  current files, owner facts, public contracts, duplicate facts, high-risk callers, proposed first extraction.
- [x] Отдельно пройти UI-дубли:
  - enemy names/roles/tactics/weaknesses/previews;
  - reward summaries/loot/level-up/unlock wording;
  - script diagnostics/arbitration/debug display;
  - hotkey/action copy;
  - visual ids/portraits/render recipes;
  - localStorage keys/reset behavior.
- [x] Отдельно пройти hidden-logic риски:
  - damage/heal/status modifiers без trace;
  - progression/unlock flags;
  - reward application vs reward display;
  - script v1/v2/v3 compat и migration preview;
  - replay/endless/sandbox обходы основного flow.
- [x] Для каждого найденного дубля указать target owner domain и ближайший contract, не предлагая локальный fix в UI.

#### 3. Migration roadmap

- [x] Завести [`docs/architecture/domain-migration-roadmap.md`](architecture/domain-migration-roadmap.md).
- [x] Разбить миграцию на slices так, чтобы каждый slice оставлял игру playable и уменьшал один конкретный класс дублирования.
- [x] Для каждого slice указать:
  - цель и owner domain;
  - touched files/shared files;
  - dependency order;
  - what can be parallelized;
  - what must not be done;
  - deletion criteria for old paths;
  - unit/contract/E2E/manual QA;
  - expected sprint size: S/M/L/XL.
- [x] Выделить минимальный первый dev-пакет на 2-3 спринта, который даст пользу без big-bang refactor.
- [x] Отдельно отметить slices, которые требуют нового shared guardrail/lint.

#### 4. Design-doc backlog для migration slices

- [x] Создать design-doc [`docs/design/reference/domain-test-baseline.md`](design/reference/domain-test-baseline.md) или backlog-doc, если scope окажется шире одного dev-спринта; D1 закрыт.
- [x] Создать design-doc [`docs/design/reference/text-input-domain.md`](design/reference/text-input-domain.md); D2 закрыт.
- [x] Создать design-doc [`docs/design/reference/graphics-visual-catalog-gallery.md`](design/reference/graphics-visual-catalog-gallery.md); D4 закрыт.
- [x] Создать design-doc [`docs/design/reference/content-enemy-view-model.md`](design/reference/content-enemy-view-model.md); D3 закрыт.
- [x] Создать design-doc [`docs/design/reference/combat-trace-battle-summary.md`](design/reference/combat-trace-battle-summary.md); D5a закрыт.
- [x] Создать design-doc [`docs/design/reference/rewards-postbattle-view-model.md`](design/reference/rewards-postbattle-view-model.md); slice G закрыт.
- [x] Создать design-doc [`docs/design/reference/persistence-registry.md`](design/reference/persistence-registry.md); slice H закрыт.
- [x] Создать design-doc [`docs/design/reference/application-shell-adapters.md`](design/reference/application-shell-adapters.md); slice J закрыт.
- [x] Создать design-doc [`docs/design/reference/presentation-view-model-guardrails.md`](design/reference/presentation-view-model-guardrails.md); slice K import-boundary enforcement закрыт.
- [x] В каждом design-doc добавить обязательный раздел «Архитектурный план» и оставить status `needs-architecture` до финальной проверки; D1 после реализации перенесён в `reference` со статусом `done`.

#### 5. Guardrails и критерии готовности к dev

- [x] Проверить, нужны ли новые scripts/lints:
  - hardcoded hotkey/text scanner;
  - domain import boundary check;
  - localStorage registry completeness check;
  - duplicate enemy/reward view facts check;
  - visual catalog completeness check.
- [x] Для каждого предложенного guardrail определить first useful version, чтобы не строить тяжёлую платформу заранее.
- [x] Обновить [`docs/architecture/domain-map.md`](architecture/domain-map.md), если inventory уточнит owner domains или contracts.
- [x] Добавить decision-log записи только для новых долгоживущих инвариантов, не для каждой мелкой extraction-задачи; новых инвариантов не появилось, действует запись 2026-06-24 про domain map.
- [x] Считать planning gate готовым, только если:
  - test matrix создана;
  - inventory обновлён;
  - roadmap создан;
  - первый dev-пакет имеет ready/почти-ready design-docs;
  - нет slice, который требует big-bang изменения `levelManager`/`uiManager`/`battleSystem` без characterization tests.

#### 6. Tech-lead handoff

- [x] Сформировать в `active-sprint.md` следующий **разработческий** спринт только после готовности planning gate.
- [x] Указать worktree strategy: один доменный slice = отдельный worktree/branch; slices с общими файлами идут последовательно.
- [x] Указать запреты для dev-агентов:
  - не менять поведение в migration slice без regression test;
  - не переносить строки/графику/контент в новый owner без adapter compatibility;
  - не создавать второй engine/renderer/storage path;
  - не удалять deprecated path без deletion criteria из design-doc.
- [x] Подготовить ручной QA-чеклист для владельца игры после каждого 1-2 dev-спринтов.

### Предварительные migration slices

| Slice | Цель | Предварительный статус |
|-------|------|------------------------|
| Test baseline / characterization | Защитить текущее поведение до миграции | roadmap-ready, needs-design |
| Text / Copy / Input Language | Убрать строки с hotkey literals и ввести token/action-id контракт | roadmap-ready, needs-design |
| Graphics / Visual Assets + gallery | Ввести visual catalog и viewer для art-приёмки без прохождения игры | done |
| Content Catalog / Enemy ViewModel | Один владелец enemy names/roles/tactics/weaknesses для prep/battle/replay | roadmap-ready, needs-design |
| Combat trace / BattleSummary | D5a DamageCalculationTrace и D5b BattleSummary contract закрыты: downstream result/replay/reward entrypoints получают immutable battle summary без переноса reward math в Combat | done |
| Rewards / Post-Battle ViewModel | UI рисует reward plan, не пересчитывает награды/summary локально | done: [design/reference/rewards-postbattle-view-model.md](design/reference/rewards-postbattle-view-model.md) |
| Persistence registry | Owner/version/reset/migration policy для localStorage keys | done |
| Application shell adapters | Убрать UI imports из core orchestration через shell callbacks | done: [design/reference/application-shell-adapters.md](design/reference/application-shell-adapters.md) |
| Presentation/shared view-model guardrails | Защитить UI от повторного локального собирания cards/controls/facts | done: [design/reference/presentation-view-model-guardrails.md](design/reference/presentation-view-model-guardrails.md) |

### Контекст уже закрытого gate

Эти архитектурные задачи уже реализованы и остаются reference-контекстом, а не
текущей работой:

- [x] [post-sprint47-ui-onboarding-cleanup](design/reference/post-sprint47-ui-onboarding-cleanup.md) — P1, `done`: Sprint 48 реализован; hotkey registry, guided overlay, right panel simplification, editor sync и combat log docking закрыты без изменения runtime semantics.
- [x] [parallel-default-rule-semantics](design/reference/parallel-default-rule-semantics.md) — P1, `done`: Sprint 49 реализован; новые/default scripts используют `version: 3`, runtime оценивает правила независимо и выбирает максимум одно действие через arbitration/debug contract; v1/v2 остаются compat без silent migration.
- [x] [text-input-domain](design/reference/text-input-domain.md) — P1, `done`: Sprint D2 реализован; active production hotkey/action copy идёт через `src/core/hotkeys.ts`, scanner allowlist сузился до deprecated `preparationScreen`, runtime `e.code` routing не менялся.
- [x] [graphics-visual-catalog-gallery](design/reference/graphics-visual-catalog-gallery.md) — P1, `done`: Sprint D4 реализован; `VisualAssetDefinition` catalog покрывает production visual ids, production preview/renderer path резолвит catalog через adapter, `?gallery=visuals` показывает assets и variants без gameplay flow.
- [x] [application-shell-adapters](design/reference/application-shell-adapters.md) — P1, `done`: Sprint J реализован; result/replay/stats/endless/dialogue/tooltip presentation side effects идут через shell callbacks, `src/core` больше не импортирует `src/ui`.
- [x] [presentation-view-model-guardrails](design/reference/presentation-view-model-guardrails.md) — P2, `done`: Sprint K реализован; `domain:import-boundary` enforce-mode подключён к `lint:process`.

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
