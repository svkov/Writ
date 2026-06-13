# Выполненные фазы

Архив завершённых фаз. Используй как контекст при работе с кодом — здесь зафиксировано что и почему было сделано именно так.

---

## Фазы 1–5 — Ядро (ECS, бой, UI)

- ECS, формула урона `DMG = ATK * 100 / (100 + DEF)`, авто-атака, HP-бары
- Переключение целей: Tab, клик мышью, авто-цель при смерти врага
- Пауза и управление скоростью (0/1x/2x)
- Баланс, визуальная отдача: числа урона, мигание, подсветка цели → [reference/visual-feedback.md](design/reference/visual-feedback.md)
- Активные скиллы Лиры: 1 — Точный выстрел, 2 — Залп → [reference/skills.md](design/reference/skills.md)
- Уровни 1–4: сценарии, победа/поражение, переходы → [reference/levels.md](design/reference/levels.md)
- Нодовый редактор MVP: правила ЕСЛИ→ТО, подсветка активной ноды → [reference/node-editor.md](design/reference/node-editor.md)
- Ростер: XP, level-up, экран выбора бонуса, разблокировка → [reference/roster-and-progression.md](design/reference/roster-and-progression.md)

---

## Фаза 6 — Управление отрядом и скрипты на персонажа

- Клик на союзника переключает нижнюю панель и редактор на этого персонажа
- Рефакторинг scriptEngine: один глобальный скрипт → `Map<entityId, Rule[]>`
- Экран подготовки: выбор пачки + настройка скриптов до боя
- Новые условия: `союзник HP < X%`, `союзник под атакой`; действия: `heal_ally`, `taunt`
- → [reference/preparation-screen.md](design/reference/preparation-screen.md)

---

## Фаза 7 — Именованные герои и классы

- Лира / Фрея / Эйтан с уникальными пассивками и репликами
- Компонент `characterClass: warrior | archer | mage | support` в ECS
- Условия в редакторе: `has_class` для врагов и союзников
- → [reference/characters.md](design/reference/characters.md), [reference/script-conditions.md](design/reference/script-conditions.md)

---

## Фаза 8 — Карта мира и нарратив

- Карта мира: узлы (story / side / boss / farm), условия разблокировки
- Нарративная система: `NarrativeEvent` + `DialogueBox`; брифинг и дебрифинг уровней
- → [reference/world-map.md](design/reference/world-map.md), [reference/story.md](design/reference/story.md)

---

## Фаза 9 — UX Overhaul + Онбординг

- Ручной режим: базовая атака только по Space/клику, герои пассивны
- Единая нижняя панель Q/W/E: `position: fixed`, ресайз мышью
- Редактор в бою read-only: активное правило подсвечено
- Script Flow View: SVG-стрелки ДА/НЕТ, подсветка активного пути, предупреждения о недостижимых правилах
- TooltipSystem: 7 контекстных одноразовых подсказок
- **Незакрытое**: Drag & drop приоритетов в экране подготовки → перенесено в Фазу 12
- → [active/ui-overhaul.md](design/active/ui-overhaul.md), [reference/onboarding.md](design/reference/onboarding.md)

---

## Фаза 10 — Глубина автоматизации

- Блочная грамматика: `[Субъект] [Предикат] [Параметр] → [Действие]`; новая модель `Rule { ConditionBlock, ActionBlock }`
- Теги скиллов: предикат `has_skill_tag`; `tags: ['heal']` на всех лекарях
- Статус-эффекты: `stun / shield / burn / poison`; предикат `has_status`; уровни 3–4 с врагами-накладывателями
- Тип атаки: `melee | ranged | magic`; предикат `has_attack_type`
- → [reference/block-grammar.md](design/reference/block-grammar.md), [reference/script-conditions.md](design/reference/script-conditions.md)

---

## Фаза 11 — Графика и анимации

- CharacterRenderer: иерархия Pixi Containers (тело, голова, руки, оружие)
- `setState('idle' | 'attack' | 'spell')`: idle — дыхание, attack — замах + рывок, spell — вспышка + частицы
- Интеграция с battleSystem: `pendingAnimations[]`, триггер при ударе и скилле
- **Бэклог**: Экипировка в визуале (overlay-слои) → [reference/character-art.md](design/reference/character-art.md)

---

## Спринт 18 — Багфикс и полиш

- Тактика выбора цели: селекторы `enemy_name / applies_status / attack_type / status_effect` и зеркальный предикат `applies_status` для скриптов
  → [reference/targeting-tactics.md](design/reference/targeting-tactics.md)
- Земля привязана к боевой зоне: контактные тени, поднятый горизонт и многослойный фон с деталями биомов
  → [reference/battle-scene-grounding.md](design/reference/battle-scene-grounding.md)
- Страж получил меч во вторую руку и отдельную анимацию атаки, где щит держит блок
  → [reference/guard-redesign.md](design/reference/guard-redesign.md)

---

## Спринт 19 — Контент Главы 1

- ★-узлы начали менять тактику: редактор и шаблоны правил читают динамический список скиллов, locked-статусы сереют с подсказками, `use_skill`/`is_ready` больше не завязаны на статический реестр
  → [reference/skill-unlocks.md](design/reference/skill-unlocks.md)
- Древесные скиллы `mark / shrapnel / faith_shield / cover_ally` материализованы в бою, а `marked / shield / rallied / regeneration` проходят через `battleSystem` и сценарии Главы 1
  → [reference/skill-unlocks.md](design/reference/skill-unlocks.md)

---

## Спринт 20 — Снаряжение и трофеи

- Появилось MVP-снаряжение: 3 слота (`weapon / armor / relic`), ограничения по классам, занятость предмета только одним героем и сохранение инвентаря/экипировки в общем roster-прогрессе
  → [reference/equipment.md](design/reference/equipment.md)
- Боевые статы и эффекты предметов материализуются в `levelManager`/`battleSystem`: бонусы к ATK/DEF/HP/кулдаунам, стартовые статусы, on-hit эффекты и синергии со статусами
  → [reference/equipment.md](design/reference/equipment.md)
- После победы с дропом показывается экран «Трофей» с выбором или пропуском предмета, а в бою видны минимальные визуальные оверлеи оружия/брони без поломки силуэтов
  → [reference/equipment.md](design/reference/equipment.md)

---

## Спринт 21 — Глава 2

- Карта мира продолжена до узлов `s5–s8`: болота, пещеры и вулкан открываются по цепочке после `boss1`, а новые элиты/босс получили `aiCard`
  → [reference/chapter-2.md](design/reference/chapter-2.md)
- `battleSystem` и `levelManager` получили механики `rallied`-баффера, `summon`, вражеский `shield`, фазового босса и новую уязвимость по `attackType`
  → [reference/chapter-2.md](design/reference/chapter-2.md)
- В ростер добавлены Зара, Кайос и Грим с MVP-деревьями, Эссенцией за победы/цели и секцией найма в Мастерской; авто-анлок Главы 1 сохранён
  → [reference/chapter-2.md](design/reference/chapter-2.md)

---

## Спринт 22 — Реиграбельность

- После `s8` история больше не сбрасывает ростер/карту, а открывает repeatable-узел `Натиск` с бесконечными волнами, ростом сложности, HUD серии и локальными рекордами без мутации прогрессии
  → [reference/endless-mode.md](design/reference/endless-mode.md)
- Последний завершённый бой теперь записывается в память как событийный replay и открывается из result screen обычных боёв и Натиска
  → [reference/battle-replay.md](design/reference/battle-replay.md)
- MVP replay восстанавливает таймлайн, HP/смерти и подсветку правил скрипта без полной реконструкции Pixi-сцены; это осознанное ограничение первой версии
  → [reference/battle-replay.md](design/reference/battle-replay.md)
