# Codebase Inventory Audits

Жёсткий реестр запусков [`docs/agents/codebase-auditor.md`](../../agents/codebase-auditor.md). PM и tech-lead читают этот файл перед планированием крупного цикла, чтобы не держать cadence в памяти агента.

- **Last run:** 2026-07-11
- **Last report:** [docs/audits/codebase-inventory/2026-07-11.md](docs/audits/codebase-inventory/2026-07-11.md)
- **Next due:** после первого vertical slice `Chapter 4 -> siege -> castle`, либо через 3-5 продуктовых спринтов
- **Cadence:** раз в 3-5 спринтов, а также перед крупным рефакторингом или сменой архитектурного boundary

## Run History

| Date | Report | Scope | Follow-up status |
|------|--------|-------|------------------|
| 2026-07-11 | [docs/audits/codebase-inventory/2026-07-11-strategy-cycle.md](docs/audits/codebase-inventory/2026-07-11-strategy-cycle.md) | Pre-cycle boundaries for Chapters 3-4, reusable siege and procedural castle strategy | Findings routed to PM/architect scope; no product-code refactor started |
| 2026-07-11 | [docs/audits/codebase-inventory/2026-07-11.md](docs/audits/codebase-inventory/2026-07-11.md) | Post-merge architecture and playability audit after Sprint 67-79 | Immediate onboarding fixes routed to playability hardening; large extractions sequenced separately |
| 2026-06-27 | [docs/audits/codebase-inventory/2026-06-27.md](docs/audits/codebase-inventory/2026-06-27.md) | Read-only audit after Sprint 54-57 text/domain migration wave | Findings routed to PM closeout / architect refresh / text scanner scope; no product-code refactor started |
| 2026-06-24 | [docs/audits/codebase-inventory/2026-06-24.md](docs/audits/codebase-inventory/2026-06-24.md) | Full codebase inventory after Sprint 49 and before domain migration planning | Findings routed to architecture/test-matrix/roadmap planning; no product-code refactor started |
| 2026-06-22 | [docs/audits/codebase-inventory/2026-06-22.md](docs/audits/codebase-inventory/2026-06-22.md) | Full codebase inventory after Sprint 43 and before Sprint 44 cadence gate | Cadence gate closed; old worktree blocker cleared; findings routed to PM / architect / tech-lead / dev without starting Sprint 44 |
| 2026-06-21 | [docs/audits/codebase-inventory/2026-06-21.md](docs/audits/codebase-inventory/2026-06-21.md) | Full codebase inventory before sprint 39 shared script editor UI | Findings routed to PM / architect / tech-lead / dev; sprint remains blocked on worktree reconciliation and architecture gate |

## Update Rule

Каждый запуск codebase-auditor обязан:

1. создать отчёт `docs/audits/codebase-inventory/YYYY-MM-DD.md`;
2. обновить `Last run`, `Last report` и `Next due` в этом файле;
3. добавить новую строку в `Run History`;
4. оставить findings как findings, а не как готовые sprint tasks.
