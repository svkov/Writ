---
priority: P1
epic: core-loop-2
tags: [editor, dx, process, tech-debt]
size: M
status: draft
---

# script-flow-contract-and-worktree-guard — Flow contract и process guardrails

## Контекст

После Sprint 39 editable editor UI должен получить общий слой. Следующая точка расхождения — read-only flow/highlight: `uiManager.ts` и `nodeEditor.ts` отдельно сбрасывают и подсвечивают `.flow-rule`, `.flow-cond`, `.flow-act`, `.flow-priority`. Одновременно текущий спринт заблокирован ручным worktree reconciliation: процесс знает правило, но машина его не проверяет.

## Цель

Ускорить следующие editor/dogfooding итерации двумя маленькими guardrail-ами:

- единый helper/contract для flow rows и highlight selectors;
- процессная проверка, которая заранее подсвечивает незакрытые worktree с принятой или фантомной `done`-работой.

## Решение

1. Вынести flow/highlight contract в `src/ui/scriptFlowContract.ts` или в публичный фасад `scriptEditorControls`.
2. Заменить локальные reset/highlight loops в `uiManager` и `nodeEditor` на общий helper.
3. Добавить быстрый тест на selectors/classes/data attributes для priority/rule rows.
4. Расширить `npm run lint:process` или добавить `npm run lint:worktrees`, который:
   - читает `git worktree list --porcelain`;
   - допускает main/current sprint worktree;
   - требует явного allowlist/decision-log для старых worktree с branch names вроде `feat/sprints-*`;
   - не блокирует read-only аудит, но блокирует sprint dev start.

## Что НЕ делаем

- Не меняем визуальный дизайн flow view.
- Не внедряем screenshot-diff.
- Не удаляем worktree автоматически.
- Не делаем guard зависящим от сети или удалённых веток.

## Тест-кейсы

- [ ] Battle flow highlight и node editor flow highlight используют один helper и одинаковые selectors.
- [ ] E2E `battle flow highlights rules when auto script runs` остаётся зелёным.
- [ ] `npm run lint:process` или `npm run lint:worktrees` явно сообщает о старых worktree и даёт ссылку на decision-log/active sprint.
- [ ] Guard имеет documented escape hatch для принятого параллельного worktree.
