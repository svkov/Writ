# Telemetry Playtest Report: owner post Sprint 75-77 telemetry run

Дата: 2026-06-30
Контекст: owner-прохождение локальной сборки `feat/sprints-67-76` после запуска
локального receiver на `127.0.0.1:4001`; цель — проверить, что
`battle_completed` пишется и что новый report loop даёт полезный сигнал.
Персона: разработчик/owner, опытный.
Тип: telemetry-session.
Статус: сырой telemetry-report для PM-разбора; продуктовые исправления в этом
отчёте не делались.

## Источник данных

- Worktree/build: `/Users/svkov42/Documents/html_prototypes/automate_rpg_sprints_67_76`
- Branch: `feat/sprints-67-76`
- Telemetry file: `server/data/events.ndjson`
- Session id: `session-18e103bf-773c-4aa8-9b34-22665385dbab`
- Received window: `2026-06-30T09:04:54Z` → `2026-06-30T09:19:18Z`
  (`12:04` → `12:19` Europe/Moscow)
- Commands:

```bash
node server/battle-report.mjs --chapter 1 --json
node server/battle-report.mjs --chapter 2 --json
node server/funnel.mjs
```

## Сводка сессии

- Events by type: `session_start=1`, `session_end=1`,
  `battle_completed=14`, `chapter1_complete=1`.
- Funnel result: editor reached, first auto-win reached, Chapter 1 completed.
- Coverage: story L1-L10, Chapter 2 side route `side3`, endless defeat.
- Data-quality notes: exact duplicate `battle_completed` for L4 `s4`; L10 `s8`
  appears twice as separate victories; all report rows remain `low_sample`.

## Battle Timeline

| Run | Level | Node | Outcome | Duration | Party HP | Control | Party |
|-----|-------|------|---------|----------|----------|---------|-------|
| story | L1 | `s1` | victory | 8s | 64% | manual | `archer` |
| story | L2 | `s2` | victory | 13s | 90% | manual | `archer+healer` |
| story | L3 | `s3` | victory | 25s | 51% | manual | `archer+healer` |
| story | L4 | `s4` | victory | 26s | 66% | manual | `archer+healer+paladin` |
| story | L4 | `s4` | victory | 26s | 66% | manual | `archer+healer+paladin` |
| story | L5 | `s4b` | victory | 5s | 95% | auto | `archer+healer+paladin` |
| story | L6 | `boss1` | victory | 3s | 86% | manual | `archer+healer+paladin+zara` |
| story | L7 | `s5` | victory | 3s | 91% | auto | `archer+healer+paladin+zara` |
| story | L8 | `s6` | victory | 3s | 85% | auto | `archer+healer+paladin+zara` |
| story | L9 | `s7` | victory | 3s | 91% | auto | `archer+healer+paladin+zara` |
| story | L10 | `s8` | victory | 5s | 62% | auto | `archer+healer+paladin+zara` |
| story | L10 | `s8` | victory | 5s | 100% | auto | `archer+healer+paladin+zara` |
| story | L9 | `side3` | victory | 2s | 100% | auto | `archer+healer+paladin+zara` |
| endless | L999 | `endless1` | defeat | 386s | 0% | auto | `archer+healer+paladin+zara` |

## Report Rows

### Chapter 1

| Level | Node | Attempts | Win | Median Sec | Median HP | Manual | Auto-win | Notes |
|-------|------|----------|-----|------------|-----------|--------|----------|-------|
| L1 | `s1` | 1 | 100% | 8s | 64% | 100% | 0% | `low_sample` |
| L2 | `s2` | 1 | 100% | 13s | 90% | 100% | 0% | `low_sample` |
| L3 | `s3` | 1 | 100% | 25s | 51% | 100% | 0% | `low_sample` |
| L4 | `s4` | 2 | 100% | 26s | 66% | 100% | 0% | `low_sample` |
| L5 | `s4b` | 1 | 100% | 5s | 95% | 0% | 100% | `low_sample` |
| L6 | `boss1` | 1 | 100% | 3s | 86% | 100% | 0% | `low_sample` |

### Chapter 2

| Level | Node | Attempts | Win | Median Sec | Median HP | Manual | Auto-win | Notes |
|-------|------|----------|-----|------------|-----------|--------|----------|-------|
| L7 | `s5` | 1 | 100% | 3s | 91% | 0% | 100% | `low_sample` |
| L8 | `s6` | 1 | 100% | 3s | 85% | 0% | 100% | `low_sample` |
| L9 | `s7` | 1 | 100% | 3s | 91% | 0% | 100% | `low_sample` |
| L9 | `side3` | 1 | 100% | 2s | 100% | 0% | 100% | `low_sample` |
| L10 | `s8` | 2 | 100% | 5s | 81% | 0% | 100% | `low_sample` |

## Интерпретация

- **Сигнал:** Chapter 2 likely too easy for this session: all recorded Chapter 2
  story/side fights were auto-wins in `2-5s`, with median remaining HP at or
  above `81%`.
- **Ограничение:** this is one owner session and all rows are `low_sample`.
  Treat as a strong dogfood signal, not statistical proof.
- **Owner:** level composition / enemy stats first; maybe progression pacing if
  more sessions confirm that a 4-hero roster trivializes Chapter 2.
- **Рекомендация:** route to targeted Chapter 2 balance follow-up, not broad
  combat formula changes.
- **Regression anchor:** add a telemetry-backed acceptance threshold for Chapter
  2 dogfood plus deterministic balance anchor if/when a tuning sprint starts.
- **Ручная проверка:** replay Chapter 2 with the same four-hero roster and ask
  whether the player notices enemy roles before the fight ends.

## PM Routing

- Feedback-log link/id: F-84 repeat candidate, now with telemetry support.
- Backlog/design-doc: `docs/design/backlog/balance-pass.md` or a targeted
  Chapter 2 balance follow-up.
- Data-quality follow-up: investigate duplicate L4 `battle_completed` emission.
- Next data collection: one clean Chapter 2 run with starter-ish roster and one
  full-roster run, both with receiver running from session start.

