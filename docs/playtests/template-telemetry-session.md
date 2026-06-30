# Telemetry Playtest Report: <who> <short context>

Дата: YYYY-MM-DD
Контекст: <что проверяли и на какой ветке/сборке>
Персона: <целевая ниша/случайный, новичок/опытный/owner>
Тип: telemetry-session
Статус: сырой telemetry-report для PM-разбора; продуктовые исправления в этом
отчёте не делались.

## Источник данных

- Worktree/build: `<path or branch>`
- Telemetry file: `server/data/events.ndjson`
- Session id: `<session-id or time window>`
- Received window: `<UTC/local time range>`
- Commands:

```bash
node server/battle-report.mjs --chapter 1 --json
node server/battle-report.mjs --chapter 2 --json
node server/funnel.mjs
```

## Сводка сессии

- Events by type: `<session_start, battle_completed, chapter1_complete, ...>`
- Funnel result: `<opened/editor/first-auto-win/chapter1-complete>`
- Coverage: `<levels/chapter/routes/endless>`
- Data-quality notes: `<duplicates, missing session_end, skipped noise, old buffer>`

## Battle Timeline

| Run | Level | Node | Outcome | Duration | Party HP | Control | Party |
|-----|-------|------|---------|----------|----------|---------|-------|
| story | L1 | `s1` | victory | 8s | 64% | manual | `archer` |

## Report Rows

### Chapter 1

| Level | Node | Attempts | Win | Median Sec | Median HP | Manual | Auto-win | Notes |
|-------|------|----------|-----|------------|-----------|--------|----------|-------|

### Chapter 2

| Level | Node | Attempts | Win | Median Sec | Median HP | Manual | Auto-win | Notes |
|-------|------|----------|-----|------------|-----------|--------|----------|-------|

## Интерпретация

- **Сигнал:** <что видно из агрегатов>
- **Ограничение:** <low_sample / one player / duplicate / cohort mismatch>
- **Owner:** <level composition / enemy stats / rewards / progression pacing / script unlock / UI-readability / data quality>
- **Рекомендация:** <куда маршрутизировать; не менять числа прямо из отчёта>
- **Regression anchor:** <какой тест/метрика должен защищать future fix>
- **Ручная проверка:** <что спросить/посмотреть глазами>

## PM Routing

- Feedback-log link/id: `<existing F-id or new candidate>`
- Backlog/design-doc: `<balance-pass or targeted chapter doc>`
- Next data collection: `<какую сессию собрать дальше>`

