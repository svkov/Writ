---
priority: P1
tags: [architecture, combat, testing]
size: L
status: needs-architecture
---

# combat-trace-battle-summary — Объяснимые расчёты боя

## Контекст

`battleSystem` владеет runtime-боем, но damage/heal/status modifiers сейчас
нужно проверять через чтение кода или ручной калькулятор. При будущих эффектах,
экипировке и ачивках это станет скрытым источником багов.

## Цель

Сделать combat calculations объяснимыми через trace и подготовить единый
`BattleSummary` payload для downstream-доменов.

## Архитектурный план

1. Начать с `DamageCalculationTrace`: defense, modifiers, caps, shield absorb,
   final damage.
2. Подключить trace к основным damage/heal/status paths без изменения чисел.
3. Добавить unit golden на несколько типовых случаев, включая shield/cap.
4. После trace ввести `BattleSummary` как downstream payload для rewards,
   replay, analytics and UI result consumers.
5. Не переносить reward math в Combat Runtime: Combat объясняет бой, Rewards
   рассчитывает награды.

## Что НЕ делаем

- Не ребалансируем бой.
- Не меняем tick timing, target selection or script execution semantics.
- Не создаём второй combat engine.

## Проверка

- [ ] Golden trace: defense -> modifier -> cap -> shield -> final damage.
- [ ] Existing `battleSystem.test.ts` остаётся зелёным без изменения expected
      combat outcomes.
- [ ] Replay/combatStats tests зелёные, если затронуты events.
- [ ] Manual QA: один story battle и post-battle result без видимых изменений.
