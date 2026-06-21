# Architecture Decision Log

Короткий журнал архитектурных решений и инвариантов. Design-doc объясняет фичу; этот файл отвечает на вопрос: «какое системное правило теперь действует и где его проверять».

Новые записи добавляются сверху. Статусы:

- `accepted` — решение действует в текущей принятой линии.
- `superseded` — решение заменено новым.
- `abandoned` — решение было спланировано или сделано в ветке/worktree, но не принято в текущую линию.

## 2026-06-21 — First-auto-win celebration level gate invariant

- **Статус:** accepted
- **Контекст:** баг «плашка ты автоматизировал бой» показывалась на L6 (Глава 2) если геймер не видел её раньше на L3. Ломается 3-й раз: патч-level-fix в caller-е (levelManager) возвращал баг при последующих правках. Корень: `shouldCelebrateFirstAutoWin` (`src/core/firstAutoWin.ts`) не проверял `levelId` — условие `automationUnlocked && wonWithoutInput && scriptRunning && !firstAutoWinShown` срабатывало на первом авто-выигрыше ANY уровня.
- **Решение:** `shouldCelebrateFirstAutoWin` принимает `levelId` в context и явно проверяет `levelId === AUTOMATION_UNLOCK_LEVEL_ID + 1` (L3). Это уровень, на котором впервые возможна авто-победа: автоматизация разблокируется ручной победой на L2 (`AUTOMATION_UNLOCK_LEVEL_ID = 2`, на L2 старт без скрипта → авто-победы нет); на L3 старт скрипта уже разрешён. `levelManager.handleVictory` пробрасывает `levelId` в context. Документ: «L3 = AUTOMATION_UNLOCK_LEVEL_ID» — допустимо как собирательное имя, но численно `AUTOMATION_UNLOCK_LEVEL_ID = 2`, а `L3 = AUTOMATION_UNLOCK_LEVEL_ID + 1`. Не путать.
- **Инвариант:** плашка first-auto-win показывается ТОЛЬКО при `levelId === AUTOMATION_UNLOCK_LEVEL_ID + 1` (L3 story), никогда после (L4+) и никогда на L2 или ниже. `levelId` обязателен в `FirstAutoWinContext`. Юнит-тест `src/tests/firstAutoWin.test.ts` (L3 + !firstAutoWinShown → true; L6 → false) защищает инвариант. Не «чинить» патчем в caller-е — только правкой `shouldCelebrateFirstAutoWin`.
- **Затронутые системы:** `src/core/firstAutoWin.ts`, `src/core/levelManager.ts` (проброс `levelId`), `src/tests/firstAutoWin.test.ts`.
- **Ссылки:** [arena-prep-fixes-v4](../design/active/arena-prep-fixes-v4.md)

## 2026-06-21 — Text registry branch abandoned before Sprint 39

- **Статус:** abandoned
- **Контекст:** ветка/worktree `feat/sprints-33-34` содержала ранний text registry (`src/content/texts.ts`, `scripts/check-hardcoded-texts.mjs`, `lint:texts`) и альтернативное закрытие sprint 34. Текущая принятая линия уже прошла через `feat/sprints-33-37`, sprint 38 и architecture/process gate; прямое восстановление старой ветки откатывает новые editor/process изменения и конфликтует с принятыми Sprint 35-38.
- **Решение:** не мержить `feat/sprints-33-34` в текущую линию. Text registry/plain-language остаётся будущей задачей из roadmap/backlog и должен быть реализован заново поверх актуального UI/editor состояния.
- **Инвариант:** старые `done`-коммиты из непрошедшей интеграцию ветки не считаются принятыми; если их идея нужна продукту, она возвращается через новый design-doc/спринт, а не cherry-pick поверх разошедшейся архитектуры.
- **Затронутые системы:** git/worktree workflow, `docs/active-sprint.md`, `docs/backlog.md`, future text registry sprint.
- **Ссылки:** [docs/active-sprint.md](../active-sprint.md), [text-registry-and-plain-language](../design/backlog/text-registry-and-plain-language.md)

## 2026-06-21 — Arena-prep layout ownership split (business logic vs layout containers)

- **Статус:** accepted
- **Контекст:** после Sprint 40 `arenaPrepScreen` владел и бизнес-логикой prep (selectedIds, focusedCharId, inspector content), и layout-overlay (своя правая панель 390px + composition-grid). Это дублировало существующие DOM-узлы `index.html` (`#battle-script-panel` 220px, `#tab-party`), создавало визуальные наложения и блокировало resize. Sprint 41 разделил ответственность.
- **Решение:** `arenaPrepScreen` владеет бизнес-логикой prep (как у Pandemodel: selectedIds, focusedCharId, autoMode, inspector content, threat-card hover). `uiManager`+`index.html` владеют layout-контейнерами: `#battle-script-panel.planning-mode` (правая панель с drag-resize), `#tab-party` (состав отряда в planning-режиме через `fillPartyTabForPrep`). Будущие prep-экраны не создают свои overlay-панели, а используют существующие DOM-узлы.
- **Инвариант:** новые prep-layout-контейнеры не создаются в `arenaPrepScreen`/будущих prep-экранах как overlay; они переиспользуют `#battle-script-panel.planning-mode` и `#tab-party` через `uiManager`. Бизнес-логика prep остаётся в overlay-экране.
- **Затронутые системы:** `src/ui/arenaPrepScreen.ts`, `src/ui/uiManager.ts`, `index.html`, `src/core/playerSettings.ts` (новое persist-поле `prepRightPanelWidth`), E2E `arena-battle-prep.spec.ts`.
- **Ссылки:** [arena-prep-layout-v3](../design/reference/arena-prep-layout-v3.md), [arena-prep-shell-v2](../design/reference/arena-prep-shell-v2.md)

## 2026-06-21 — Arena-prep DOM attribute unification (data-prep-char primary)


- **Статус:** accepted
- **Контекст:** после Sprint 39 в `arenaPrepScreen` держались два параллельных атрибута для выбора героя — `data-arena-prep-char` и `data-prep-char`. E2E-селекторы расходились: одни тесты использовали `data-arena-prep-char`, другие `data-prep-char`, что затрудняло унификацию аренa-prep и sandbox-prep в будущем.
- **Решение:** `data-prep-char="<charId>"` — primary; `data-arena-prep-char` остаётся как alias на переходный период (до Sprint 41+). Новые E2E-тесты Sprint 40 (`arena-battle-prep.spec.ts`) используют `data-prep-char`. Новые атрибуты inspector/templates: `data-prep-inspector-mode="manual|auto"`, `data-prep-template="<templateId>"`, `data-prep-threat-mode="compact|scene"`, `data-prep-composition="true"`. Sprint 39 invariant (`data-priority-*`, `data-rule-*`, `data-script-mode`) не меняется.
- **Инвариант:** новые prep-контейнеры в `arenaPrepScreen` / `preparationScreen` / будущий sandbox-prep используют `data-prep-char` как primary; `data-arena-prep-char` можно снять только после миграции всех E2E-селекторов (отдельный tech-debt спринт).
- **Затронутые системы:** `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`, `src/tests/e2e/arena-battle-prep.spec.ts`, `src/tests/e2e/sprint25.spec.ts`, будущий `prep-model-unify`.
- **Ссылки:** [arena-prep-shell-v2](../design/reference/arena-prep-shell-v2.md), [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md)

## 2026-06-21 — Shared script editor DOM contract

- **Статус:** accepted
- **Контекст:** аудит кода нашёл четыре независимые реализации UI приоритетов/правил: arena prep, full preparation editor, node editor и battle flow/read-only view. Это блокирует быстрый dogfooding-polish, потому что любое новое условие, label или `data-*` нужно править в нескольких местах.
- **Решение:** UI строк приоритетов, condition/action controls, labels и стабильные DOM hooks редактора принадлежат shared UI-слою `src/ui/scriptEditorControls.ts` или его внутренним модулям. Экраны могут отличаться layout-ом, но не должны заново собирать grammar controls.
- **Инвариант:** новые priority/rule controls не добавляются локально в `arenaPrepScreen`, `preparationScreen`, `nodeEditor`, `flowRenderer` или `uiManager`; они проходят через shared editor UI contract и проверяются E2E/contract tests.
- **Затронутые системы:** `src/core/scriptEngine.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/preparationScreen.ts`, `src/ui/nodeEditor.ts`, `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts`, Playwright editor specs.
- **Ссылки:** [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md), [codebase inventory 2026-06-21](../audits/codebase-inventory/2026-06-21.md)

## 2026-06-21 — Architect gate before development

- **Статус:** accepted
- **Контекст:** PM-скоупи и dev-реализации начали расходиться по архитектуре: text registry был сделан в старой ветке, но не попал в текущую линию; script editor UI получил несколько независимых реализаций.
- **Решение:** системные задачи получают статус `needs-architecture` до архитектурного плана. PM после формирования скоупа вызывает архитектора; tech-lead не запускает dev, пока gate не пройден.
- **Инвариант:** `ready` означает не только продуктовую готовность, но и архитектурный план для shared systems.
- **Затронутые системы:** `docs/agents/pm.md`, `docs/agents/architect.md`, `docs/agents/tech-lead.md`, `docs/agent-workflow.md`.
- **Ссылки:** [docs/agents/architect.md](../agents/architect.md)

## 2026-06-21 — Worktree reconciliation before new sprint work

- **Статус:** accepted
- **Контекст:** активные worktree содержат разные версии закрытых спринтов; `feat/sprints-33-34` содержит text registry, которого нет в текущей линии, а `main` содержит другой sprint 34.
- **Решение:** перед следующей разработкой нужно смержить или явно закрыть все активные worktree, сверив потерянные `done`-коммиты и design-docs.
- **Инвариант:** нельзя запускать новый tech-lead/dev спринт, пока есть активный worktree с `done`-работой, не принятой и не помеченной `abandoned`.
- **Затронутые системы:** git/worktree workflow, `docs/active-sprint.md`, `docs/completed-phases.md`, `docs/design/reference/`.
- **Ссылки:** [docs/active-sprint.md](../active-sprint.md)
