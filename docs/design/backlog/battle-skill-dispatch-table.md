---
priority: P2
epic: game-feel
tags: [combat, architecture, tech-debt]
size: L
status: draft
---

# battle-skill-dispatch-table — Skill effect dispatch table

## Контекст

`src/core/battleSystem.ts` остаётся центральной боевой системой и уже содержит много skill-specific branches внутри `activateSkill`: Стрелок, Паладин, Маг, Берсерк, Некромант, эффекты снаряжения и статусы. Перед новыми героями, Главой 3 или глубиной прогрессии это станет дорогим местом для изменений.

## Цель

Инкрементально перевести исполнение активных навыков на registry/handler table, чтобы новый навык добавлялся через локальный handler и тесты, а не через рост `activateSkill`.

## Решение

1. Сначала описать минимальный `SkillEffectContext`: caster, target, ECS access, damage/heal/status helpers, combatStats/replay hooks.
2. Вынести один низкорисковый skill branch в handler без изменения public API `battleSystem.activateSkill`.
3. Добавить tests на старое и новое поведение одного skill.
4. Только после доказанного первого переноса переводить остальные skill-specific branches.

## Что НЕ делаем

- Не переписываем весь `battleSystem` целиком.
- Не меняем формулу урона, target selection, cooldown semantics или replay format.
- Не добавляем новые навыки в этом refactor-спринте.

## Тест-кейсы

- [ ] Перенесённый skill проходит существующие тесты `battleSystem.test.ts`.
- [ ] Replay/combat stats события не меняются.
- [ ] Manual и script activation используют тот же `activateSkill` public API.
- [ ] Новый handler можно протестировать без DOM/Pixi.
