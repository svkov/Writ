# Architecture Decision Log

Короткий журнал архитектурных решений и инвариантов. Design-doc объясняет фичу; этот файл отвечает на вопрос: «какое системное правило теперь действует и где его проверять».

Новые записи добавляются сверху. Статусы:

- `accepted` — решение действует в текущей принятой линии.
- `superseded` — решение заменено новым.
- `abandoned` — решение было спланировано или сделано в ветке/worktree, но не принято в текущую линию.

## 2026-06-21 — Shared script editor DOM contract

- **Статус:** accepted
- **Контекст:** аудит кода нашёл четыре независимые реализации UI приоритетов/правил: arena prep, full preparation editor, node editor и battle flow/read-only view. Это блокирует быстрый dogfooding-polish, потому что любое новое условие, label или `data-*` нужно править в нескольких местах.
- **Решение:** UI строк приоритетов, condition/action controls, labels и стабильные DOM hooks редактора принадлежат shared UI-слою `src/ui/scriptEditorControls.ts` или его внутренним модулям. Экраны могут отличаться layout-ом, но не должны заново собирать grammar controls.
- **Инвариант:** новые priority/rule controls не добавляются локально в `arenaPrepScreen`, `preparationScreen`, `nodeEditor`, `flowRenderer` или `uiManager`; они проходят через shared editor UI contract и проверяются E2E/contract tests.
- **Затронутые системы:** `src/core/scriptEngine.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/preparationScreen.ts`, `src/ui/nodeEditor.ts`, `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts`, Playwright editor specs.
- **Ссылки:** [script-editor-shared-ui](../design/active/script-editor-shared-ui.md), [codebase inventory 2026-06-21](../audits/codebase-inventory/2026-06-21.md)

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
