# Architecture Decision Log

Короткий журнал архитектурных решений и инвариантов. Design-doc объясняет фичу; этот файл отвечает на вопрос: «какое системное правило теперь действует и где его проверять».

Новые записи добавляются сверху. Статусы:

- `accepted` — решение действует в текущей принятой линии.
- `superseded` — решение заменено новым.
- `abandoned` — решение было спланировано или сделано в ветке/worktree, но не принято в текущую линию.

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
