---
priority: P2
tags: [architecture, persistence, testing]
size: M
status: needs-architecture
---

# persistence-registry — Owner/version/reset для localStorage keys

## Контекст

Сейчас каждый модуль сам объявляет storage key, а E2E specs часто seed-ят строки
напрямую. Reset, debug dump/import и будущие migrations могут пропустить ключ
или сохранить устаревший формат.

## Цель

У каждого localStorage key есть owner domain, version, reset policy, migration
policy и test helper. Первый шаг должен быть report-only, без смены payloads.

## Архитектурный план

1. Добавить registry с известными ключами: roster, worldmap, script library,
   player settings, endless records, analytics anon/buffer/no-track, tooltip
   state.
2. Подключить completeness test/report: все `automate_rpg_*`, `tip_seen_*`,
   `__noTrack` имеют owner.
3. Перевести E2E helpers на constants/registry там, где это не раздувает diff.
4. После стабилизации registry подключить reset/debug dump через него.

## Что НЕ делаем

- Не меняем key names.
- Не меняем save schema.
- Не пишем полноценный import/export UI.

## Проверка

- [ ] Storage registry completeness test.
- [ ] Existing save/load tests зелёные.
- [ ] New Game reset + reload smoke проходит.
- [ ] E2E direct key seeds либо используют helper, либо явно allowlisted.
