---
priority: P3
epic: network
tags: [backend]
size: XL
status: draft
---

# backend — сервер, база данных, аутентификация

## Стек

- **Фреймворк:** Hono (TypeScript, работает на Node/Bun, лёгкий)
- **База данных:** SQLite + Drizzle ORM (type-safe схема, автогенерация типов, простые миграции)
- **Аутентификация:** JWT (access token в localStorage, refresh token в httpOnly cookie)
- **Масштабирование:** SQLite достаточно до ~10k пользователей; переход на PostgreSQL — замена одной строки конфига Drizzle

---

## Структура монорепо

```
automate-rpg/
  packages/
    shared/    ← scriptEngine.ts, battleSystem.ts, ECS, типы
    client/    ← текущий Vite-проект (импортирует shared)
    server/    ← Hono + Drizzle + SQLite (импортирует shared)
  pnpm-workspace.yaml
```

Ключевое преимущество: симуляция боя для async PvP на сервере — тот же код что на клиенте. Никакого дублирования.

---

## Аутентификация: гость + опциональная регистрация

### Гостевой режим
- При первом запуске игры генерируется `guest_id` (UUID) и сохраняется в localStorage
- Прогресс хранится локально (IndexedDB)
- Игрок может играть без регистрации сколько угодно

### Регистрация
- Форма: username + email + password
- При регистрации: локальный прогресс из IndexedDB отправляется на сервер и становится облачным
- После — прогресс синхронизируется при каждом входе

### Мёрж прогресса при первой регистрации
```
локальный прогресс (IndexedDB) → POST /auth/register { progress: ... }
сервер сохраняет прогресс, возвращает JWT
клиент удаляет IndexedDB, дальше работает только с сервером
```

Конфликтов нет — прогресс только один (локальный), он просто переезжает в облако.

---

## Схема базы данных

```sql
-- Пользователи
users (
  id          TEXT PRIMARY KEY,  -- UUID
  username    TEXT UNIQUE,
  email       TEXT UNIQUE,
  password_hash TEXT,
  created_at  INTEGER
)

-- Прогресс игрока
player_progress (
  user_id       TEXT PRIMARY KEY REFERENCES users,
  world_state   TEXT,  -- JSON: пройденные узлы карты
  current_chapter INTEGER,
  updated_at    INTEGER
)

-- Персонажи игрока
player_characters (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users,
  char_id     TEXT,   -- 'lira' | 'freya' | 'eytan' | ...
  level       INTEGER,
  xp          INTEGER,
  bonuses     TEXT    -- JSON: выбранные бонусы при level up
)

-- Скрипты автоматизации
player_scripts (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users,
  char_id     TEXT,
  rules       TEXT    -- JSON: Rule[]
)
```

---

## API эндпоинты

```
POST /auth/register       -- регистрация + мёрж локального прогресса
POST /auth/login          -- вход, возвращает JWT
POST /auth/refresh        -- обновить access token

GET  /player/progress     -- загрузить прогресс
PUT  /player/progress     -- сохранить прогресс
GET  /player/characters   -- список персонажей с уровнями
PUT  /player/characters   -- обновить персонажей
GET  /player/scripts      -- скрипты всех персонажей
PUT  /player/scripts/:charId -- обновить скрипт персонажа
```

---

## Сохранение прогресса

Автосохранение срабатывает при:
- Завершении уровня (победа/поражение)
- Повышении уровня персонажа
- Изменении скриптов

Для гостя — IndexedDB. Для зарегистрированного — API + IndexedDB как кэш (работает офлайн).

---

## Деплой

- **Сервер:** Hetzner CX21 (~5€/мес) или DigitalOcean $6 Droplet
- **Процесс:** PM2 или systemd
- **Reverse proxy:** Nginx (HTTPS через Let's Encrypt)
- **SQLite файл:** `/data/game.db` с ежедневным бэкапом (cron + копия в S3/R2)

```nginx
location /api/ {
  proxy_pass http://localhost:3000/;
}
location / {
  root /var/www/automate-rpg;
  try_files $uri /index.html;
}
```

---

## Что меняется в коде

- Новый `packages/server/` — Hono-приложение
- Новый `packages/shared/` — перенос `scriptEngine.ts`, `battleSystem.ts`, типов ECS
- `packages/client/src/core/saveManager.ts` — абстракция над IndexedDB и API (одинаковый интерфейс для гостя и зарегистрированного)
- `index.html` + `src/ui/authScreen.ts` — форма регистрации/входа (необязательная, появляется по кнопке)
