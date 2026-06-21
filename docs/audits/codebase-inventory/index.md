# Codebase Inventory Audits

Жёсткий реестр запусков [`docs/agents/codebase-auditor.md`](../../agents/codebase-auditor.md). PM и tech-lead читают этот файл перед планированием крупного цикла, чтобы не держать cadence в памяти агента.

- **Last run:** 2026-06-21
- **Last report:** [docs/audits/codebase-inventory/2026-06-21.md](docs/audits/codebase-inventory/2026-06-21.md)
- **Next due:** перед следующим крупным циклом или не позднее спринта 44
- **Cadence:** раз в 3-5 спринтов, а также перед крупным рефакторингом или сменой архитектурного boundary

## Run History

| Date | Report | Scope | Follow-up status |
|------|--------|-------|------------------|
| 2026-06-21 | [docs/audits/codebase-inventory/2026-06-21.md](docs/audits/codebase-inventory/2026-06-21.md) | Full codebase inventory before sprint 39 shared script editor UI | Findings routed to PM / architect / tech-lead / dev; sprint remains blocked on worktree reconciliation and architecture gate |

## Update Rule

Каждый запуск codebase-auditor обязан:

1. создать отчёт `docs/audits/codebase-inventory/YYYY-MM-DD.md`;
2. обновить `Last run`, `Last report` и `Next due` в этом файле;
3. добавить новую строку в `Run History`;
4. оставить findings как findings, а не как готовые sprint tasks.
