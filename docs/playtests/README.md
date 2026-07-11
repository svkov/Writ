# Плейтесты

Сырые отчёты плейтестов (свои сессии и тестеры), лослесс. Обработанные находки со статусом — в [../feedback-log.md](../feedback-log.md). Процесс — в [../agent-workflow.md](../agent-workflow.md#обработка-фидбека-игроков).

**Имя файла:** `YYYY-MM-DD-<кто>.md` — дата сессии + кто тестировал (`self`, ник/имя тестера). Несколько отчётов за день — `YYYY-MM-DD-<кто>-2.md`.
Telemetry-only отчёты получают суффикс `-telemetry.md` и используют
[template-telemetry-session.md](template-telemetry-session.md).

В шапке отчёта указывать **персону** тестера: целевая ниша / случайный, новичок / опытный. Это вес сигнала при валидации (боль новичка из ниши на хук-пути важнее вкусовщины опытного).

Здесь — **сырьё как есть**: не редактировать задним числом. Структурирование и приоритизация происходят в `feedback-log.md`, не тут.

## Telemetry-session reports

Telemetry-playtest — это отдельный вид сырого плейтеста: вместо цитат игрока он
сохраняет агрегаты одной игровой сессии из локального/private receiver. Он
нужен для вопросов баланса и pacing, где важно связать ручной сигнал с фактами:
уровень, исход, длительность, остаток HP, manual input, auto-win and party
shape.

Правила:

1. Не вставлять полный raw `events.ndjson`; сохранять session id/time window,
   команды отчёта and aggregate rows.
2. Не копировать `ipHash`, raw feedback text or anything identity-like.
3. Всегда отмечать data-quality: `low_sample`, дубли, skipped/no-track,
   неполная сессия, старый buffered payload.
4. Интерпретация не должна сама менять баланс. Маршрут — `feedback-log`,
   targeted design-doc or `balance-pass`.
5. Если есть качественные реплики игрока, сохранить их в обычном playtest
   report или отдельном разделе, но не смешивать с машинными агрегатами без
   пометки.

## Медиа из Telegram

Если плейтест приходит кусками из Telegram (текст, скриншоты, видео/кружочки), обрабатывать его как один лосслесс-отчёт:

1. Сначала сохранить текстовые реплики как цитаты игрока и owner-комментарии.
2. Для скриншотов записать контекст: что на экране и на какую деталь указывает игрок. Не переписывать скриншот как вывод без привязки к сырому сигналу.
3. Для видео не полагаться на один thumbnail. Нужно извлечь аудио и storyboard кадров:

```bash
ffprobe -v error -show_entries stream=index,codec_type,codec_name,width,height,duration -show_entries format=duration,size -of json <video.mp4>
ffmpeg -y -i <video.mp4> -vn -ac 1 -ar 16000 /tmp/playtest-audio.wav
ffmpeg -y -i <video.mp4> -vf fps=1/3,scale=800:800 /tmp/playtest-frames/frame_%03d.jpg
ffmpeg -y -pattern_type glob -i '/tmp/playtest-frames/frame_*.jpg' -frames:v 1 -vf tile=5x4:padding=8:margin=8:color=white /tmp/playtest-frames/contact.jpg
whisper-cli -m <ggml-model.bin> -f /tmp/playtest-audio.wav -l ru -otxt -osrt -of /tmp/playtest-transcript
```

4. В сырой отчёт вставлять расшифровку ключевых реплик из видео и краткий контекст кадров. Если автоматическая расшифровка неточная, сохранять смысл осторожно и помечать как расшифровку видео.
5. После этого извлекать наблюдения: один пункт = один player-facing сигнал. Если игрок ошибся в настройке, но UI не помог заметить ошибку, это UX-сигнал, а не обязательно engine bug.

## Отчёты

| Дата | Кто | Персона | Контекст | Находки |
|------|-----|---------|----------|---------|
| [2026-07-02](2026-07-02-owner-onboarding-art-followup.md) | owner | разработчик/owner, опытный | PM-интейк следующего планирования: более наглядный guided onboarding, polish Кайоса, summon-заглушки | F-95…F-97 |
| [2026-06-29](2026-06-29-owner-pm-followup.md) | owner | разработчик/owner, опытный | PM-интейк проблем: трофей/rarity highlight, plain-Russian copy, manual-control pivot, enemy taunt/silence, tutorial overlay | повторы F-3/F-4/F-51/F-79 + новый F-94 + backlog mechanics note |
| [2026-06-30](2026-06-30-owner-telemetry.md) | owner | разработчик/owner, опытный | telemetry-session после Sprint 75-77: L1-L10 + side3 + endless | Chapter 2 likely too easy, duplicate L4 telemetry |
| [2026-06-28](2026-06-28-owner-post-product-package.md) | owner | разработчик/owner, опытный | проверка после merge product package sprint batch в main | повторы F-18/F-84/F-92 |
| [2026-06-28](2026-06-28-owner-post-sprints58-60.md) | owner | разработчик/owner, опытный | ручная проверка после интеграции Sprint 58-60 + lorwok follow-up P1 | F-89…F-93 + повторы F-3/F-84 |
| [2026-06-27](2026-06-27-lorwok.md) | lorwok | целевая ниша/опытный | внешний/дружественный follow-up после Core loop 2.0 итераций | F-84…F-88 + повторы F-3/F-7/F-18/F-43 |
| [2026-06-24](2026-06-24-owner-sprint49-followup.md) | owner | разработчик/owner, опытный | ручная проверка после Sprint 48/49: UI cleanup + parallel rules | F-78…F-83 + positive signal |
| [2026-06-24](2026-06-24-owner-sprint47-followup.md) | owner | разработчик/owner, опытный | ручная проверка после Sprint 47 unblock fixes | F-67…F-77 + повтор F-66 |
| [2026-06-24](2026-06-24-owner-sprints43-46.md) | owner | разработчик/owner, опытный | ручная проверка пачки Sprint 43-46 после закрытия Sprint 46 | F-60…F-66 |
| [2026-06-22](2026-06-22-lorwok.md) | lorwok | целевая ниша/опытный | внешний/дружественный плейтест вертикального среза из Telegram | F-53…F-59 + повторы F-11/F-18/F-27/F-28/F-32/F-46/F-47 |
| [2026-06-17](2026-06-17-aknika.md) | aknika | случайный игрок/новичок | внешний/дружественный плейтест вертикального среза | F-27…F-39 + повторы F-3/F-4/F-5/F-7/F-11/F-16/F-18/F-20 |
| [2026-06-14](2026-06-14-sprint25.md) | self | разработчик (не целевая) | после спринта 25 | F-1…F-7 |
| [2026-06-14](2026-06-14-sprint30.md) | self | разработчик (не целевая) | после спринта 30 | F-8…F-20 |
| [2026-06-15](2026-06-15-sprint31.md) | self | разработчик (не целевая) | после спринта 31 | F-3, F-5, F-12, F-21…F-26 |
