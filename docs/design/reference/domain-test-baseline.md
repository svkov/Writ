---
priority: P1
tags: [architecture, testing, migration]
size: M
status: done
---

# domain-test-baseline — Characterization перед доменной миграцией

## Контекст

Перед переносом owner facts в домены нужно защитить текущее поведение. Матрица
[`domain-migration-test-matrix`](../../architecture/domain-migration-test-matrix.md)
показывает, что unit/E2E покрытие широкое, но несколько будущих slices пока не
имеют контрактных fixtures: hotkey copy, enemy view-model, combat trace,
graphics catalog и storage registry.

## Цель

Добавить первый safety net без изменения поведения игры:

- scanner/report для новых hardcoded hotkey/action strings;
- read-only storage registry report;
- informational import-boundary report для `core -> ui`;
- первые golden fixtures, которые нужны перед Text/Input и Content slices.

## Архитектурный план

1. Добавить минимальные scripts/guardrails без enforcement там, где текущий код
   ещё заведомо нарушает будущую границу.
2. Для Text/Input сразу включить enforcement на новые production literals,
   потому что hotkey registry уже существует.
3. Для storage/import boundaries начать с отчёта и allowlist: задача sprint-а —
   увидеть карту, а не переписать систему.
4. Golden fixtures держать рядом с существующими unit-тестами, не создавая
   новые runtime contracts раньше design-doc соответствующего slice.
5. Обновить `docs/active-sprint.md` и roadmap, если scanner найдёт новый класс
   риска.

## Что НЕ делаем

- Не переносим production code между доменами.
- Не меняем localStorage keys или save schema.
- Не запускаем полный i18n/text registry.
- Не включаем import-boundary enforcement до shell-adapter slice.

## Проверка

- [x] `npm test`.
- [x] `npm run lint:process`.
- [x] Новый scanner ловит заведомо добавленный forbidden hotkey literal в
      production-файле и пропускает allowlist.
- [x] Storage report перечисляет все известные ключи из domain map.
- [x] Import-boundary report показывает текущие `core -> ui` исключения без
      падения build-а.

## Исход:

Сработало: Sprint D1 добавил baseline guardrails и enemy-card golden fixtures без
runtime-миграций. Scanner включён в `lint:process`, storage/import reports
оставлены read-only/informational для следующих slices.
