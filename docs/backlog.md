# Бэклог

Идеи и фичи вне активного спринта. Не трогать без явного решения.

Активный спринт — [docs/active-sprint.md](active-sprint.md)

---

## UX / баги после прогона 18–22

- **Один клик на вход и выход из боя** ⚠️ UX debt — уменьшить количество модалок при старте/завершении уровня, унифицировать закрытие `Space/Enter`, собрать результат боя в один экран  
  → [design/backlog/session-flow-simplification.md](design/backlog/session-flow-simplification.md)
- **Разгрузить экран подготовки** ⚠️ UX debt — оставить перед боем только состав, краткую угрозу и старт; инвентарь/деревья/рекрутов вынести в Мастерскую  
  → [design/backlog/preparation-screen-simplification.md](design/backlog/preparation-screen-simplification.md)
- **Сначала ручной бой, потом автоматизация** — заблокировать скрипты в начале игры и открыть автоматизацию как обучающий unlock  
  → [design/backlog/manual-first-onboarding.md](design/backlog/manual-first-onboarding.md)
- **Читаемость боя, лога и целей** ⚠️ багфикс — лог по умолчанию развёрнут, цели не перекрывают первого героя, slug-и скиллов заменены русскими названиями  
  → [design/backlog/combat-readability.md](design/backlog/combat-readability.md)
- **Раскладка отряда, ряды и агр** ⚠️ багфикс — 4+ персонажа не накладываются, танки стоят в первом ряду, смерть основных героев при живых саммонах считается поражением  
  → [design/backlog/party-formation-aggro.md](design/backlog/party-formation-aggro.md)

---

## Редактор скриптов

- **Тактика выбора цели** ⚠️ багфикс — блок «Сменить цель» расширяется селекторами: по имени, кто накладывает эффект, по типу атаки, под эффектом. Чинит непроходимую скриптом задачу «Убей Стража первым»  
  → [design/active/targeting-tactics.md](design/active/targeting-tactics.md)
- **Именованные правила** — опциональный `label` на правило; в Flow View узлы показывают имя вместо «Правило N»  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Составные условия (AND)** — массив `conditions[]` в Rule; правило срабатывает если все истинны; макс. 2 в MVP  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Шаблоны правил** — пресеты: «Ротация скиллов», «Фокус слабейшего», «Антихилер»; применяются одной кнопкой  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Приоритетные группы** — скрипт разбит на фазы (Экстренная / Основная / Завершающая); swim lanes во Flow View  
  → [design/active/automation-depth.md](design/active/automation-depth.md)

---

## Геймплей

- **Лог событий боя** — компактная панель с историей атак/скиллов/смертей; старый draft, актуальная UX-правка после спринтов 18–22 описана в `combat-readability`  
  → [design/backlog/combat-log.md](design/backlog/combat-log.md), [design/backlog/combat-readability.md](design/backlog/combat-readability.md)
- **Статистика боя** — урон/лечение/срабатывания скрипта/«молчания» после каждого боя  
  → [design/backlog/battle-stats.md](design/backlog/battle-stats.md)
- **Ускорение и пропуск боя** — скорости выше текущего лимита и кнопка `Пропустить бой`, которая сразу симулирует результат  
  → [design/backlog/battle-speed-and-skip.md](design/backlog/battle-speed-and-skip.md)
- **Продвинутая песочница** — отдельный экран выбора врагов, отряда, скриптов и быстрых симуляций без прогресса  
  → [design/backlog/advanced-sandbox.md](design/backlog/advanced-sandbox.md)
- **Шаринг стратегий** — ссылка с hash `#s=<lz-string>`; импорт/экспорт; фундамент для async PvP  
  → [design/backlog/strategy-sharing.md](design/backlog/strategy-sharing.md)
- **Улучшение Натиска** — чекпоинты/автопропуск ранних волн, награды и риск-награда для repeatable-режима  
  → [design/backlog/endless-mode-progression.md](design/backlog/endless-mode-progression.md)

---

## Прогрессия

- **Ветки скиллов** — деревья Лиры (4 ветки), Фреи (3), Эйтана (5); узлы ★ разблокируют условия в редакторе  
  → [design/backlog/skill-tree.md](design/backlog/skill-tree.md)
- **★-узлы и древесные скиллы** — механика: ★-узлы открывают условия/действия редактора и новые активные скиллы (Глава 1)  
  → [design/backlog/skill-unlocks.md](design/backlog/skill-unlocks.md)
- **Приятный инвентарь и экипировка** — карточки предметов, фильтры, иконки, owner badge и сравнение статов  
  → [design/backlog/inventory-ui-redesign.md](design/backlog/inventory-ui-redesign.md)
- **Мастерская 2.0** — персонаж на экране, графичное дерево навыков, окно призывов/гача-рекрутов, глоссарий врагов  
  → [design/backlog/workshop-ux-upgrade.md](design/backlog/workshop-ux-upgrade.md)
- Костюмы персонажей
- Мобильный адаптив

---

## Графика

- **Земля под ногами + фон** ⚠️ багфикс — персонажи парят над линией земли; фон плоский. Привязка земли к боевой зоне, контактные тени, многослойный фон  
  → [design/active/battle-scene-grounding.md](design/active/battle-scene-grounding.md)
- **Переработка Стража** ⚠️ багфикс — меч во вторую руку + своя анимация (щит держит блок, не вращается)  
  → [design/active/guard-redesign.md](design/active/guard-redesign.md)
- **Экипировка в визуале** — overlay-слои на CharacterRenderer (оружие/броня/шлем)  
  → [design/reference/graphics.md](design/reference/graphics.md)
- **Отрисовать всех персонажей и выделить саммонов** — убрать серые заглушки у врагов/рекрутов, сделать костяного стража заметным  
  → [design/backlog/character-art-pass.md](design/backlog/character-art-pass.md)
- Web Worker для логики боя

---

## Бэкенд и мультиплеер

- **Монорепо** — вынести shared-логику в `packages/shared`  
  → [design/backlog/backend.md](design/backlog/backend.md)
- **Сервер** — Hono + Drizzle + SQLite; auth; save/load  
  → [design/backlog/backend.md](design/backlog/backend.md)
- **Async PvP** — защитная команда-снапшот, симуляция на сервере, рейтинг  
  → [design/backlog/multiplayer.md](design/backlog/multiplayer.md)
- **Гильдии** — создать/вступить/чат/набеги на босса  
  → [design/backlog/multiplayer.md](design/backlog/multiplayer.md)
