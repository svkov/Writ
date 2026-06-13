# Технический бэклог — продукт и фичи

Идеи, фичи и дизайн-доки вне активного спринта. Не трогать без явного решения. Нетехническое (маркетинг, дистрибуция, комьюнити, рост) — в [growth-backlog.md](growth-backlog.md).

Активный спринт — [docs/active-sprint.md](active-sprint.md) · Визуальная доска — `npm run board`

Доставленные фичи живут в [docs/design/reference/](design/reference/) и [docs/completed-phases.md](completed-phases.md), на доске их нет.

---

## Роадмап после спринта 22 — «Одиночная глубина» → 10 часов

Направление: доводим одиночную игру до глубины, прежде чем уходить в сеть. Сетевой эпик отложен в «Горизонт».

**Цель — играбельные ~10 часов.** Контентом линейно их не набрать (нужно было бы ~14–16 глав). Решение: **3 рукотворные главы как обучающая спина (~2.5ч) + слой Экспедиций как стратегический мета-драйвер (~5ч) + Натиск как хвост.** Экспедиции **заменяют главы 4–6** — дальше мир растёт регионами/событиями, а не линейными уровнями.

| Спринт | Тема | Тег | Док |
|--------|------|-----|-----|
| 23 | Глубина редактора — приоритетные фазы скрипта (swim lanes) | editor | [editor-priority-groups](design/backlog/editor-priority-groups.md) |
| 24 | Глава 3 — уровни 9–12, комбинированные механики (финал обучающей спины) | gameplay | [chapter-3](design/backlog/chapter-3.md) |
| 25–26 | **Экспедиции** — освобождение мира, roguelike-забеги, скрипт-как-билд (XL, 1–2 спринта) | gameplay, progression | [expeditions](design/backlog/expeditions.md) |
| позже | Прогрессия в глубину — полные деревья Гл.2 + «Возвышение» (build-разнообразие для забегов) | progression | [hero-progression-depth](design/backlog/hero-progression-depth.md) |
| позже | Сквозной баланс Глав 1–3 + экспедиций | gameplay, dx | [balance-pass](design/backlog/balance-pass.md) |

---

## Редактор скриптов

- **Приоритетные группы (фазы)** — правила в три фазы (Экстренная / Основная / Завершающая); swim lanes во Flow View, drag & drop между ними. Группировка приоритета, семантика «первое истинное» сохраняется  
  → [design/backlog/editor-priority-groups.md](design/backlog/editor-priority-groups.md)

---

## Геймплей и контент

- **Экспедиции** ⭐ мета-драйвер 10ч — освобождение мира, roguelike-забеги из узлов, скрипт-как-билд, реликвии забега, soft-fail с переносом прогрессии. Заменяет линейные главы 4–6  
  → [design/backlog/expeditions.md](design/backlog/expeditions.md)
- **Глава 3** — уровни 9–12, связки механик врагов (поджигатель+лекарь, расщепляющийся, зеркальный страж, двухфазный архонт); финал обучающей спины  
  → [design/backlog/chapter-3.md](design/backlog/chapter-3.md)
- **Бесконечный режим «Натиск»** — волны без остановки, эскалация сложности, таблица рекордов  
  → [design/backlog/endless-mode.md](design/backlog/endless-mode.md)
- **Повтор боя** — перемотка записанного боя; шкала с отметками смертей и скиллов  
  → [design/backlog/battle-replay.md](design/backlog/battle-replay.md)

---

## Прогрессия

- **Снаряжение и инвентарь** — 3 слота (оружие/броня/реликвия), дропы после боёв, экран «Трофей», статусы от шмота в редакторе  
  → [design/backlog/equipment.md](design/backlog/equipment.md)
- **Глава 2** — уровни 5–8, новые механики врагов, герои (Зара/Кайос/Грим), валюта «Эссенция» и покупка героев  
  → [design/backlog/chapter-2.md](design/backlog/chapter-2.md)
- **Полные деревья и докачка героев** — достроить усечённые деревья Гл.2 до паритета с Гл.1 + «Возвышение» как сток Эссенции  
  → [design/backlog/hero-progression-depth.md](design/backlog/hero-progression-depth.md)
- **★-узлы и древесные скиллы (Глава 1)** — ★-узлы открывают условия/действия редактора и активные скиллы *(в работе — спринт 19)*  
  → [design/backlog/skill-unlocks.md](design/backlog/skill-unlocks.md)
- Костюмы персонажей · Мобильный адаптив · Респек дерева (сброс очков)

---

## Баланс и шлифовка

- **Сквозной баланс Глав 1–3** — sandbox как инструмент метрик, проход по кривой, регресс-якоря на seed, мелкий UX-полиш + **debug-API `window.__gameDebug` для агентной проверки решаемости/достижимости** (раздел E)  
  → [design/backlog/balance-pass.md](design/backlog/balance-pass.md)
- **Регресс-сеть прохода Главы 1 (e2e)** `P2` `dx` — расширить e2e от навигации до сквозного прохода Гл.1 с фиксацией момента «ага»; без скриншот-диффов. Дёшево, ловит поломки кор-петли  
  → [design/backlog/e2e-smoke-chapter1.md](design/backlog/e2e-smoke-chapter1.md)

---

## Графика и визуал

Отдельный трек, чередуется с контентом. Tier 1 — функциональная читаемость (влияет на понятность кор-петли); Tier 2 — идентичность и payoff меты. Рекомендуемый порядок — сверху вниз; `status-visualization` желательно рядом со спринтом 20 (шмот даёт статусы, которые надо видеть).

- **Визуализация статусов** ⭐ Tier 1 — ауры/иконки над персонажами для marked/shield/burn/rallied/regen/stun. Визуальный отладчик скрипта; нужен всем статус-механикам роадмапа  
  → [design/backlog/status-visualization.md](design/backlog/status-visualization.md)
- **Боевой джус** — Tier 1 — телеграфы атак врага, импакт (hit-stop/shake), снаряды, VFX скиллов по архетипу  
  → [design/backlog/combat-juice.md](design/backlog/combat-juice.md)
- **Лицо меты: карта мира + карта экспедиции** — Tier 2 — регионы захвачен→освобождён, граф узлов забега; payoff глобальной цели  
  → [design/backlog/meta-map-visuals.md](design/backlog/meta-map-visuals.md)
- **Арт-дирекция и идентичность** — Tier 2 — титульный экран, единая палитра (`theme.ts`), цельный стиль UI, переходы, логотип  
  → [design/backlog/art-direction.md](design/backlog/art-direction.md)
- **Экипировка в визуале** — Tier 3 — overlay-слои на CharacterRenderer (оружие/броня/шлем); тестируется заодно со снаряжением (спринт 20)  
  → [design/reference/graphics.md](design/reference/graphics.md)
- Спеки новых героев/врагов Гл.2–3 (через skill `design_character`) · Фоны новых биомов · Web Worker для логики боя

---

## Дистрибуция и упаковка

- **Electron-обёртка для Steam** `P3` — нативная оболочка вокруг существующего web-билда для релиза в Steam. Тот же код, что и в браузере (демо на itch), без форка кодовой базы. **Electron, не Tauri**: бандлит свой Chromium → WebGL/Pixi рендерится одинаково на всех машинах; системный webview Tauri рискует «глючит у каждого десятого». `electron-builder` собирает Win/macOS/Linux. Интеграция Steam (ачивки, облачные сейвы, плейтайм) через `steamworks.js`. Подводные камни: подпись кода (macOS обязательна, Apple Developer $99/год; Windows опц., иначе SmartScreen), Steam Direct $100/игра. Делать только после решения по монетизации  
  → модель и обоснование: [growth/backlog/monetization.md](growth/backlog/monetization.md)

---

## Горизонт — эпик «Сообщество и сеть» (отложен)

Большая архитектурная ставка после «одиночной глубины». Строгий порядок ввода — каждый шаг переиспользует предыдущий:

1. **Шаринг стратегий** — клиентский, lz-string-ссылка `#s=…` + код; фундамент сериализации для PvP  
   → [design/backlog/strategy-sharing.md](design/backlog/strategy-sharing.md)
2. **Монорепо** — вынести shared-логику (`scriptEngine`/`battleSystem`/ECS) в `packages/shared`; пререквизит серверной симуляции  
   → [design/backlog/backend.md](design/backlog/backend.md)
3. **Сервер** — Hono + Drizzle + SQLite; гость + опц. регистрация; облачный save/load  
   → [design/backlog/backend.md](design/backlog/backend.md)
4. **Async PvP** — защитная команда-снапшот = `SharedStrategy`, симуляция на сервере shared-кодом, рейтинг  
   → [design/backlog/multiplayer.md](design/backlog/multiplayer.md)
5. **Гильдии** — создать/вступить/чат/рейтинг/набеги на босса  
   → [design/backlog/multiplayer.md](design/backlog/multiplayer.md)
