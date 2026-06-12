---
priority: P3
epic: network
tags: [backend, gameplay]
size: XL
status: draft
---

# multiplayer — асинхронный мультиплеер

## Концепция

Мультиплеер асинхронный: игроки не должны быть онлайн одновременно. Каждый выставляет свою защитную команду, другие атакуют её в удобное время. Результаты рассчитываются на сервере.

---

## Async PvP

### Как работает

1. Игрок настраивает **защитную команду** — снапшот персонажей + их скриптов
2. Снапшот сохраняется на сервере (`pvp_defense`)
3. Другой игрок видит список соперников → выбирает цель → атакует
4. Сервер запускает симуляцию боя (shared `battleSystem` + `scriptEngine`)
5. Результат записывается, очки рейтинга пересчитываются
6. Атакованный при следующем входе видит: «На тебя напали X раз, вот результаты»

### Ключевой момент

Симуляция боя — тот же TypeScript-код что на клиенте (`packages/shared`). Клиент не может подделать результат — он его не отправляет. Сервер симулирует сам.

### Схема БД

```sql
pvp_defense (
  user_id       TEXT PRIMARY KEY REFERENCES users,
  team_snapshot TEXT,    -- JSON: CharacterState[]
  scripts_snapshot TEXT, -- JSON: Map<charId, Rule[]>
  rating        INTEGER DEFAULT 1000,
  updated_at    INTEGER
)

pvp_results (
  id            TEXT PRIMARY KEY,
  attacker_id   TEXT REFERENCES users,
  defender_id   TEXT REFERENCES users,
  winner_id     TEXT REFERENCES users,
  battle_log    TEXT,  -- JSON: лог боя для просмотра replay
  rating_delta  INTEGER,
  created_at    INTEGER
)
```

### Лимиты

- Максимум **3 атаки в день** на одного игрока (защита от фарма)
- Нельзя атаковать игрока который значительно слабее (±200 рейтинга)
- Один и тот же игрок не может атаковать тебя дважды за 24 часа

### API

```
GET  /pvp/opponents          -- список ~10 соперников близкого рейтинга
POST /pvp/attack/:defenderId -- запустить симуляцию, вернуть результат
GET  /pvp/history            -- история атак (на меня / от меня)
GET  /pvp/leaderboard        -- топ по рейтингу
PUT  /pvp/defense            -- обновить защитную команду
```

---

## Гильдии

### Возможности

- Создать / вступить / покинуть гильдию
- Гильдейский чат (лог сообщений, не real-time)
- Рейтинг гильдий (сумма рейтингов участников)
- Набеги на гильдейского босса (каждый участник атакует раз в день, общий HP босса)

### Набег на босса

```
guild_raids (
  id            TEXT PRIMARY KEY,
  guild_id      TEXT REFERENCES guilds,
  boss_id       TEXT,         -- тип босса
  boss_hp_max   INTEGER,
  boss_hp_current INTEGER,
  status        TEXT,         -- 'active' | 'completed' | 'failed'
  started_at    INTEGER,
  ends_at       INTEGER       -- дедлайн (например 48 часов)
)

raid_attacks (
  id            TEXT PRIMARY KEY,
  raid_id       TEXT REFERENCES guild_raids,
  user_id       TEXT REFERENCES users,
  damage_dealt  INTEGER,
  battle_log    TEXT,
  created_at    INTEGER
)
```

Босс — специальный уровень с фиксированным составом врагов. Симуляция та же что для PvP. Каждый удар уменьшает общий HP босса. Если добили до дедлайна — все участники получают награду.

### Схема БД

```sql
guilds (
  id          TEXT PRIMARY KEY,
  name        TEXT UNIQUE,
  description TEXT,
  owner_id    TEXT REFERENCES users,
  rating      INTEGER DEFAULT 0,
  created_at  INTEGER
)

guild_members (
  guild_id    TEXT REFERENCES guilds,
  user_id     TEXT REFERENCES users,
  role        TEXT,  -- 'owner' | 'officer' | 'member'
  joined_at   INTEGER,
  PRIMARY KEY (guild_id, user_id)
)

guild_messages (
  id          TEXT PRIMARY KEY,
  guild_id    TEXT REFERENCES guilds,
  user_id     TEXT REFERENCES users,
  text        TEXT,
  created_at  INTEGER
)
```

### API

```
POST /guilds                    -- создать гильдию
GET  /guilds/search?q=name      -- поиск гильдий
POST /guilds/:id/join           -- вступить
POST /guilds/:id/leave          -- покинуть
GET  /guilds/:id/members        -- список участников
GET  /guilds/:id/chat           -- последние 50 сообщений
POST /guilds/:id/chat           -- отправить сообщение
GET  /guilds/:id/raid/current   -- текущий набег
POST /guilds/:id/raid/attack    -- атаковать босса
```

---

## Порядок реализации

1. **Сначала бэкенд-основа** (auth + save/load) — без этого мультиплеер невозможен
2. **Async PvP** — самая популярная фича, простая симуляция
3. **Гильдии (базовые)** — создать/вступить/чат
4. **Набеги на босса** — после того как гильдии работают

---

## Что меняется в коде

- `packages/server/src/routes/pvp.ts` — PvP эндпоинты
- `packages/server/src/routes/guilds.ts` — гильдейские эндпоинты
- `packages/server/src/services/battleSimulator.ts` — запускает `battleSystem` из shared
- `packages/client/src/ui/pvpScreen.ts` — список соперников, история атак
- `packages/client/src/ui/guildScreen.ts` — гильдейский экран
