# Бэклог

Идеи и фичи вне активного спринта. Не трогать без явного решения.

Активный спринт — [docs/active-sprint.md](active-sprint.md)

---

## Редактор скриптов

- **Именованные правила** — опциональный `label` на правило; в Flow View узлы показывают имя вместо «Правило N»  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Составные условия (AND)** — массив `conditions[]` в Rule; правило срабатывает если все истинны; макс. 2 в MVP  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Шаблоны правил** — пресеты: «Ротация скиллов», «Фокус слабейшего», «Антихилер»; применяются одной кнопкой  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Приоритетные группы** — скрипт разбит на фазы (Экстренная / Основная / Завершающая); swim lanes во Flow View  
  → [design/active/automation-depth.md](design/active/automation-depth.md)
- **Библиотека скриптов** — несколько именованных пресетов на персонажа, быстрое переключение  
  → [design/backlog/script-library.md](design/backlog/script-library.md)
- **Тест-стенд** — песочница для проверки скриптов без потери прогресса; авто-рестарт и максимальная скорость  
  → [design/backlog/sandbox.md](design/backlog/sandbox.md)

---

## Геймплей

- **Лог событий боя** — компактная панель с историей атак/скиллов/смертей; свёрнут по умолчанию  
  → [design/backlog/combat-log.md](design/backlog/combat-log.md)
- **Статистика боя** — урон/лечение/срабатывания скрипта/«молчания» после каждого боя  
  → [design/backlog/battle-stats.md](design/backlog/battle-stats.md)
- **Повтор боя** — перемотка записанного боя; шкала с отметками смертей и скиллов  
  → [design/backlog/battle-replay.md](design/backlog/battle-replay.md)
- **Задачи на уровне** — необязательные цели (без потерь, фокус цели, время) с дополнительными наградами  
  → [design/backlog/level-objectives.md](design/backlog/level-objectives.md)
- **Карточки ИИ врагов** — видимая тактика боссов и элиток в экране подготовки; написание контр-скрипта как пазл  
  → [design/backlog/enemy-ai-cards.md](design/backlog/enemy-ai-cards.md)
- **Шаринг стратегий** — ссылка с hash `#s=<lz-string>`; импорт/экспорт; фундамент для async PvP  
  → [design/backlog/strategy-sharing.md](design/backlog/strategy-sharing.md)
- **Бесконечный режим «Натиск»** — волны без остановки, эскалация сложности  
  → [design/backlog/endless-mode.md](design/backlog/endless-mode.md)

---

## Прогрессия

- **Ветки скиллов** — деревья Лиры (4 ветки), Фреи (3), Эйтана (5); узлы ★ разблокируют условия в редакторе  
  → [design/backlog/skill-tree.md](design/backlog/skill-tree.md)
- **Снаряжение и инвентарь** — 3 слота (оружие/броня/реликвия), дропы после боёв, экран «Трофей»  
  → [design/backlog/equipment.md](design/backlog/equipment.md)
- **Мастерская** — постоянный экран с карты мира: ростер, скилл-деревья, снаряжение, скрипты в одном месте  
  → [design/backlog/workshop.md](design/backlog/workshop.md)
- Покупка персонажей за валюту
- Глава 2 (уровни 5+, новые персонажи: Зара, Кайос, Грим)
- Костюмы персонажей
- Мобильный адаптив

---

## Графика

- **Экипировка в визуале** — overlay-слои на CharacterRenderer (оружие/броня/шлем)  
  → [design/reference/graphics.md](design/reference/graphics.md)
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
