# Нетехнический бэклог — рост и go-to-market

Маркетинг, дистрибуция, комьюнити, контент, аналитика, локализация, бизнес. Технические фичи и дизайн-доки — в [backlog.md](backlog.md). Стратегия запуска и метод валидации — [launch-plan.md](launch-plan.md).

**Название проекта: Writ.**

## Как устроено (зеркало техсистемы)

- Карточки — по одной на инициативу в [`docs/growth/backlog/`](growth/backlog/) с frontmatter.
- Доска: **`npm run board`** → `docs/board.html`, вкладка **«Рост»** (общий UI с техбэклогом; канбан P1/P2/P3/in-progress, фильтр по тегу).
- Завершённое уезжает в [`docs/growth/done/`](growth/done/) — на доске прячется в колонке **✓ Done** (по умолчанию скрыта, раскрывается галочкой «Готовые»). Аналог `design/reference/` у техбэклога.

```yaml
---
priority: P1            # P1 сейчас | P2 скоро | P3 позже
tags: [distribution]    # validation | distribution | marketing | community | content | analytics | localization | business
size: S                 # S | M | L
status: ready           # draft | ready | in-progress | done
---
```

> Фокус сейчас — карточки тега `validation` и P1. Остальное берётся **после** того, как хук подтверждён на ~20 RU-игроках (критерии успеха/стопа — в launch-plan).

---

## 🎯 Сейчас (P1)

- **[Вертикальный срез (30 мин)](growth/backlog/vertical-slice.md)** `validation` — гейтит всё остальное
- **[Плейтест на 20 RU-игроках](growth/backlog/playtest-20.md)** `validation` — живые сессии + критерии
- **[Хостинг: itch / домен+HTTPS](growth/backlog/hosting.md)** `distribution` — уйти с голого IP
- **[Кнопка «Фидбек»](growth/backlog/feedback-button.md)** `community` — канал качественного фидбека
- **[Аналитика и воронка](growth/backlog/analytics-funnel.md)** `analytics` — измеримая половина критериев

## 🔜 Скоро (P2)

- **[itch-страница](growth/backlog/itch-page.md)** `distribution`
- **[Девлог-пост на DTF](growth/backlog/devlog-dtf.md)** `marketing` — первый RU-канал
- **[GIF победной авто-петли](growth/backlog/victory-gif.md)** `content` — главный вирусный актив
- **[Шаринг стратегий как канал роста](growth/backlog/strategy-sharing-growth.md)** `content` — вытащить `#s=` из Горизонта
- **[Канал комьюнити (TG→Discord)](growth/backlog/community-channel.md)** `community`
- **[Пресс-кит](growth/backlog/press-kit.md)** `business`

## 🕓 Позже (P3)

- **[Экспорт GIF боя из игры](growth/backlog/gif-export.md)** `content`
- **[EN-локализация UI](growth/backlog/en-localization.md)** `localization` — после RU-валидации
- **[EN-запуск: Show HN / Reddit / Discord](growth/backlog/en-launch-channels.md)** `marketing`
- **[Регулярный девлог](growth/backlog/devlog-cadence.md)** `marketing`
- **[Steam-страница + вишлисты](growth/backlog/steam-page.md)** `distribution`
- **[Решение по монетизации](growth/backlog/monetization.md)** `business`
