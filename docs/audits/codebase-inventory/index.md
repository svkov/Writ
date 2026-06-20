# Codebase Inventory Audits

Жёсткий реестр запусков [`docs/agents/codebase-auditor.md`](../../agents/codebase-auditor.md). PM и tech-lead читают этот файл перед планированием крупного цикла, чтобы не держать cadence в памяти агента.

- **Last run:** never
- **Last report:** none
- **Next due:** перед следующим крупным циклом или не позднее чем через 3-5 спринтов после первого запуска
- **Cadence:** раз в 3-5 спринтов, а также перед крупным рефакторингом или сменой архитектурного boundary

## Run History

| Date | Report | Scope | Follow-up status |
|------|--------|-------|------------------|
| — | — | Аудит ещё не запускался | PM должен запланировать первый запуск перед следующим крупным циклом |

## Update Rule

Каждый запуск codebase-auditor обязан:

1. создать отчёт `docs/audits/codebase-inventory/YYYY-MM-DD.md`;
2. обновить `Last run`, `Last report` и `Next due` в этом файле;
3. добавить новую строку в `Run History`;
4. оставить findings как findings, а не как готовые sprint tasks.
