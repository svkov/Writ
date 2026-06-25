# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

Доменная миграция (slices A-K) завершена. Следующий пакет — продуктовые ворота перед внешним показом: три спринта по открытым 🔴/🟡 пунктам фидбека, сгруппированным по кластерам ступени воронки. Источник приоритизации — [feedback-log](feedback-log.md) (перечитан целиком) + [launch-plan](launch-plan.md) (ворота валидации хука).

Спринты идут строго последовательно: Sprint 51 правит copy, который Sprint 50 делает видимым; Sprint 52 правит баланс/progression, который зависит от стабильного editor. Каждый — отдельный worktree.

### Sprint 50 — Editor/automation trust

**Цель:** убрать главный разрыв на `→редактор → авто-победа`: игрок видит работу скрипта и доверяет ему.

**Design-doc:** [editor-automation-trust](design/active/editor-automation-trust.md) — `needs-architecture`

- [x] **50.1: Стабильный battle flow panel (F-78)** — `#battle-script-panel` шире 250px; reject note в зарезервированной зоне, не меняет высоту row; `tickBattleScriptHighlights` не прыгает каждый тик. Затронутые файлы: `index.html`, `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts`.
- [x] **50.2: Рабочий first automation overlay (F-79)** — `scrollIntoView` для target перед показом рамки; убрать двойное затемнение; временное расширение `#bottom-bar` на время lesson. Затронутые файлы: `src/ui/arenaPrepScreen.ts`, `index.html`.
- [x] **50.3: Analyzer quick-fix и fallback consistency (F-80)** — default rule `any_enemy exists → attack` (вместо `current_enemy`); warning «нет fallback» с кнопкой quick-fix «Атаковать любого врага». Затронутые файлы: `src/core/scriptRuleAnalyzer.ts`, `src/core/ruleTemplates.ts`, `src/ui/scriptEditorControls.ts`.
- [ ] **50.4: Диагностика «почему правило не сработало» (F-57/F-28)** — в explanation panel список rejected candidates с reason label; reject reason рядом с правилом в flow view; статическая диагностика «этот герой не владеет скиллом X». Затронутые файлы: `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts`, `src/core/scriptRuleAnalyzer.ts`.
- [x] **50.5: Priority label + editor ergonomics (F-71, F-74, F-75)** — priority label обновляется инкрементально при смене selector; autogrow suggestion chip для занятого action; suggestion chips content-width. Затронутые файлы: `src/ui/scriptEditorControls.ts`.
- [ ] **50.6: Action наследует цель из условия (F-41)** — `createActionCandidate` для `attack`/`use_skill` использует target из condition match, не из `TargetComponent`. Проверить, что не ломает parallel-default-rule-semantics (Sprint 49). Затронутые файлы: `src/core/scriptEngine.ts`, `src/core/battleSystem.ts`.
- [ ] **50.7: Подтвердить закрытые F-76, F-77** — проверить E2E `sprint48` на script-tab highlight sync и combat log attached/collapsed; если проходят — отметить пункты проверено в feedback-log.

### Тест-кейсы Sprint 50

- [ ] Во время боя flow panel не прыгает: reject note в зарезервированной зоне.
- [ ] `#battle-script-panel` шире 250px, переносов строк меньше.
- [ ] First automation overlay: target виден без скролла, нет двойного затемнения, скролл не лагает.
- [ ] Analyzer warning «нет fallback» предлагает quick-fix; после применения warning снимается.
- [ ] Default rule снимает warning без ручных действий.
- [ ] Если правило matched, но action rejected — в explanation panel видна понятная причина.
- [ ] Priority label обновляется сразу при смене selector.
- [ ] Suggestion chips по ширине контента, «Применить» рядом.
- [ ] Условие `враг класса маг существует → атаковать` направляет атаку в мага (если не ломает Sprint 49).

---

### Sprint 51 — Copy & hotkeys cleanup

**Цель:** убрать технические термины и stale hotkey copy перед внешним показом.

**Design-doc:** [copy-hotkeys-cleanup](design/active/copy-hotkeys-cleanup.md) — `needs-architecture`

- [ ] **51.1: Analyzer/flow copy — убрать жаргон (F-81, F-83)** — «arbitration»/«resolver»/«v3» → понятные русские объяснения в `scriptRuleAnalyzer.ts`, `flowRenderer.ts`, `scriptEditorControls.ts`.
- [ ] **51.2: Hotkey copy audit (F-67, F-68, F-69)** — `index.html:#battle-hotkey-hint` placeholder вместо статичного text; `syncHotkeyCopy` расширить на все hotkey-hint элементы; аудит через grep.
- [ ] **51.3: Стат/термин consistency — минимальный проход (F-4)** — `ATK`/`DEF`/`HP`/`CD` → `Урон`/`Защита`/`Здоровье`/`восстановление` в player-facing descriptions. Полный registry — отдельный спринт.
- [ ] **51.4: E2E assertions** — добавить проверки отсутствия `arbitration`/`v3`/`resolver` в player-facing text.

### Тест-кейсы Sprint 51

- [ ] В player-facing UI нет «arbitration», «resolver», «v3» (кроме compat migration banner).
- [ ] Analyzer warning про fallback читается по-русски.
- [ ] `#battle-hotkey-hint` при первой загрузке показывает актуальные клавиши из registry.
- [ ] E2E `sprint48` copy checks зелёные; новый assertion на отсутствие жаргона зелёный.

---

### Sprint 52 — Balance & progression gate

**Цель:** сгладить стену сложности и направить игрока к усилению.

**Design-doc:** [balance-progression-gate](design/active/balance-progression-gate.md) — `needs-architecture`

- [ ] **52.1: Смягчить L2 (F-27)** — снизить Лекарь heal или кулдаун; свериться с `chapter1-l2-onboarding-balance.md`. Затронутые файлы: `src/core/levelManager.ts`.
- [ ] **52.2: Progression gate перед Крепостью (F-53, F-32)** — `defeatHint` Крепости упоминает Мастерскую/Арену; narrative подсказка перед первым сложным уровнем; `primaryLabel` «В мастерскую» при 2+ проигрышах. Затронутые файлы: `src/core/levelManager.ts`, `src/core/postBattleRewards.ts`, `src/core/narrativeManager.ts`.
- [ ] **52.3: Primary CTA после боя (F-54)** — `primaryButton` визуально доминантный; secondary кнопки secondary styling; подсказка под «К следующему бою» про Мастерскую/Арену. Затронутые файлы: `src/ui/postBattleOverlay.ts`.
- [ ] **52.4: Старт боя без скролла prep (F-55)** — `startBtn` sticky/всегда виден; проверить, что устаревшая «Запустить» убрана. Затронутые файлы: `src/ui/arenaPrepScreen.ts`, `index.html`.
- [ ] **52.5: Стабилизация скролла prep (F-11)** — сохранять/восстанавливать `scrollTop` при `render()`/смене персонажа; видимый scrollbar styling. Затронутые файлы: `src/ui/arenaPrepScreen.ts`, `src/ui/nodeEditor.ts`, `index.html`.

### Тест-кейсы Sprint 52

- [ ] L2: новичок проходит без обязательного приоритета.
- [ ] Перед Крепостью — подсказка про Мастерскую/Арену.
- [ ] При 2+ проигрышах — primary CTA «В мастерскую».
- [ ] После боя primary CTA визуально доминирует.
- [ ] Кнопка «В бой» в prep всегда видна без скролла.
- [ ] Смена персонажа в prep не сбрасывает скролл.
- [ ] Scrollbar виден в prep-панелях.

---

### Порядок и зависимости

| Спринт | Зависит от | Общие файлы | Worktree |
|--------|-----------|-------------|----------|
| 50 | — | `uiManager.ts`, `flowRenderer.ts`, `scriptEditorControls.ts`, `scriptEngine.ts`, `index.html` | `feat/sprint-50` |
| 51 | 50 | `scriptRuleAnalyzer.ts`, `flowRenderer.ts`, `scriptEditorControls.ts`, `hotkeys.ts`, `index.html` | `feat/sprint-51` (ребейз на 50) |
| 52 | 51 | `levelManager.ts`, `postBattleOverlay.ts`, `arenaPrepScreen.ts`, `index.html` | `feat/sprint-52` (ребейз на 51) |

Строго последовательно: 51 правит copy, который 50 делает видимым; 52 правит баланс/progression, который зависит от стабильного editor. Финальное сведение — в `feat/sprints-50-52`.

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

Доменная миграция (slices A-K) завершена. Ближайший пакет — продуктовые ворота перед внешним показом (Sprint 50-52): editor trust → copy cleanup → balance/progression gate. После — dogfooding 10-15 мин и внешний показ ~20 RU-игрокам по воронке launch-plan.

Следующий пакет после Sprint 52 должен пройти PM/architect gate перед разработкой.

Технический ускоряющий бэклог остаётся важным, но уступает этому продуктово подтверждённому P1-разрыву до повторной проверки хука.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
