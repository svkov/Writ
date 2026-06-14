---
priority: P3
epic: game-feel
tags: [dx, tech-debt]
size: M
status: draft
---

# build-code-splitting — Убрать Vite chunk warning

## Проблема

После спринтов 20–22 production build стабильно предупреждает, что основной chunk больше 500 kB minified. На момент фиксации warning был около `584 kB`.

Это не ломает игру и тесты, но с ростом UI-экранов увеличивает время загрузки и шумит в каждом `npm run build`.

## Цель

Сделать production build без chunk warning и не ухудшить старт игры.

## Идеи решения

- Посмотреть bundle composition: Pixi, редактор, replay, workshop, screens.
- Вынести тяжёлые редко используемые экраны через dynamic import:
  - `replayScreen`
  - `workshopScreen`
  - `equipmentScreen`
  - `endlessResultScreen`
- Настроить `build.rolldownOptions.output` / code splitting в Vite 8.
- Если warning всё ещё оправдан и загрузка нормальная — поднять `chunkSizeWarningLimit` только после замера.

## Тест-кейсы

- [ ] `npm run build` проходит без warning про chunk > 500 kB.
- [ ] Первый запуск игры не стал медленнее.
- [ ] Replay/Мастерская/Натиск по-прежнему открываются после lazy load.
