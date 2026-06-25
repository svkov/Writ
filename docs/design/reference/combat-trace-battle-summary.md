---
priority: P1
tags: [architecture, combat, testing]
size: L
status: done
---

# combat-trace-battle-summary — D5a DamageCalculationTrace

## Контекст

`battleSystem` владеет runtime-боем, но damage/heal/status modifiers сейчас
нужно проверять через чтение кода или ручной калькулятор. При будущих эффектах,
экипировке и ачивках это станет скрытым источником багов.

## Цель

Сделать первый полезный срез combat calculations объяснимым через
`DamageCalculationTrace` без изменения чисел, tick timing, target selection,
script semantics, rewards или result flow.

Исход: D5a сработал как contract extraction. `DamageCalculationTrace` добавлен
для damage/heal calculation events, все D5a calculation paths покрыты trace
или существующими behavior regression tests; `BattleSummary` не вводился.

Полный `BattleSummary` остаётся follow-up D5b после trace: он должен опираться
на готовые calculation traces и отдельно пройти architecture gate, потому что
затронет `levelManager`, rewards, replay, analytics и result UI.

## Архитектурный план

- **Затронутые системы:** Combat Runtime (`src/core/battleSystem.ts`,
  `src/core/combatStats.ts` только если dev докажет необходимость stats hook-а),
  Replay только как существующий consumer `hp_change`/`attack` events без смены
  payload-а, tests/guardrails (`src/tests/battleSystem.test.ts`, новый
  `src/tests/combatTrace.test.ts` или эквивалентный unit contract). Rewards,
  Progression, Automation, Planning/Prep and Presentation UI не входят в D5a.
- **Owner/contract:** Combat Runtime — единственный owner финального урона,
  лечения и trace steps. Новый public contract D5a:
  `DamageCalculationTrace`, который объясняет один calculation event через
  typed steps и итоговые numbers. Минимальная shape должна покрыть:
  `sourceEntityId`, `targetEntityId`, `kind: 'damage' | 'heal'`,
  `source: 'basic_attack' | 'skill' | 'active_skill' | 'status_tick' |
  'equipment' | 'counterattack'`, optional `skillId/statusType`, исходное
  значение, defense step, modifier steps, incoming cap step, shield absorb step,
  final amount, applied amount and prevented amount. Trace не становится UI
  text contract: в нём ids/reasons/numbers, а не пользовательские строки.
- **Границы:** D5a объясняет уже существующие расчёты, но не меняет
  execution order, cooldowns, RNG, target acquisition, guard redirect, death
  handling, stats counters, replay event schema, script action arbitration или
  reward calculation. UI может не читать trace в этом slice; если trace нужен
  для debug output, он должен быть read-only projection of Combat Runtime, not
  a second calculator.
- **Новые/общие модули:** предпочтительно добавить один pure helper module
  `src/core/combatTrace.ts` для typed trace builders/calculators и держать
  `battleSystem.ts` как orchestrator применения HP/cooldowns/events. Допустимо
  оставить helper внутри `battleSystem.ts` только если dev не добавляет новый
  public contract; при новом `src/`-файле обязательно обновить
  `docs/ARCHITECTURE.md`. Не создавать `combatCalculator`, `damageEngine` или
  второй боевой runtime.
- **Exact calculation paths:** D5a должен покрыть или явно зафиксировать как
  out-of-scope все текущие пути, где меняется HP через combat calculation:
  `processBasicAttack` basic attack, включая пассивку Лиры
  `damageMultiplier` before defense; `useSkill` для `SkillComponent`
  `type: 'attack'`; `activateSkill` active skills `precise_shot`, `volley`,
  `shrapnel`, `firestorm`, `blood_cleave`; `tryPaladinCounterAttack`;
  periodic `processActions` status ticks for `burn`, `poison` and
  `regeneration`; `useSkill` heal path for `type: 'heal'`; internal
  `healEntity` callers from Kaios character effects, skill-use equipment relics
  and kill-heal equipment. Damage paths must preserve current order:
  base formula/skill multiplier -> `applyDamageModifiers` ->
  `applyDamageCap` -> `applyShieldAbsorb` -> HP mutation -> stats/replay/events.
- **Последовательность:** сначала добавить pure trace builder + unit golden
  without wiring. Затем заменить repeated inline damage calculations in
  `battleSystem` one path at a time, comparing final HP/current cooldown/stats
  expectations with existing tests after each group: basic attack, active
  single-target skills, AoE active skills, `SkillComponent` attack,
  counterattack, status ticks/heals. В конце expose only the minimal read API
  required by tests, e.g. last traces/consume traces, без UI integration и без
  BattleSummary.
- **Параллелить можно:** с Graphics catalog/gallery only if that work does not
  touch `src/core/battleSystem.ts`, `src/core/components.ts`,
  `src/core/combatStats.ts`, replay events or combat tests. Не параллелить с
  BattleSummary, Rewards/Post-Battle, Automation semantics, Persistence registry
  or any task changing `levelManager` result flow.
- **Нельзя делать:** не менять combat numbers, damage/heal formulas,
  `Math.floor`/rounding points, tick rate `0.1`, cooldown semantics, target
  selection, guard redirect policy, status durations/power, status application
  conditions, script v1/v2/v3 evaluation, one-action-per-tick arbitration,
  `manualInputUsed`/`wonWithoutInput`, replay schema or rewards. Не переносить
  reward math into Combat Runtime. Не чинить failing tests by changing expected
  balance unless there is a separate product decision.
- **Deletion criteria:** после D5a в активных damage paths не должно остаться
  новой локальной "calculate damage and explain it" логики вне единого trace
  helper/contract. Existing private helpers `applyDamageModifiers`,
  `applyDamageCap`, `applyShieldAbsorb` may remain only as implementation
  details if they emit/return trace steps through the shared path. Для каждого
  path из `Exact calculation paths` либо есть trace coverage, либо documented
  follow-up reason in this design-doc before closing.
- **Документация:** обновить `docs/ARCHITECTURE.md`, если появляется
  `src/core/combatTrace.ts` или меняется public BattleSystem trace API.
  `docs/architecture/domain-map.md` не менять: Combat Runtime уже владеет
  `DamageCalculationTrace`. `docs/architecture/decision-log.md` не требуется:
  действует accepted decision 2026-06-24 про domain map and cross-system fact
  boundaries. После реализации перенести этот doc в `reference/` и добавить
  `Исход:`.
- **Архитектурные тесты/guardrails:** unit golden должен проверить exact order
  defense -> modifiers -> cap -> shield -> final/applied amount and name each
  modifier reason (`marked`, `rallied`, attacker `weakened`, target
  `weakened`, `damageAffinity`, equipment bonus). Existing
  `battleSystem.test.ts` remains behavioral regression for formulas, cooldowns,
  shield absorb, equipment cap, status effects, boss phase affinity and
  `wonWithoutInput`. Add a regression that final HP and emitted damage amount
  equal pre-trace behavior for at least one shield/cap/modifier stack.

## Что НЕ делаем

- Не ребалансируем бой.
- Не меняем tick timing, target selection, cooldowns, status semantics or script
  execution semantics.
- Не создаём второй combat engine.
- Не вводим `BattleSummary` в этом slice.
- Не трогаем rewards, level progression, loot, XP, essence, unlocks, analytics
  or post-battle UI payloads.

## Проверка

- [x] Golden trace: defense -> modifier -> cap -> shield -> final damage.
- [x] Existing `battleSystem.test.ts` остаётся зелёным без изменения expected
      combat outcomes.
- [x] Unit coverage for exact calculation paths or explicit documented
      follow-up for any skipped path before closing.
- [x] `combatTrace.test.ts`/equivalent covers modifier reasons, cap, shield
      absorb, heal clamp and DoT/regeneration ticks.
- [x] Replay/combatStats tests зелёные, если затронуты events; replay event
      schema не меняется в D5a.
- [x] Targeted E2E/manual smoke: один story battle, one active skill use,
      post-battle result opens with unchanged rewards/CTA.
- [x] `npm test`, `npm run lint:process`, `npm run lint:docs` зелёные после
      doc/code changes.

## Follow-up D5b: BattleSummary

BattleSummary не готов к dev в этом документе. Для D5b нужен отдельный gate,
который зафиксирует owner/contract for battle result payload, touched
`levelManager`/replay/rewards/UI files, deletion criteria for scattered result
facts and E2E/manual QA around post-battle, replay and rewards. D5b must keep
reward math in Rewards/Post-Battle and consume Combat output as immutable
summary input.
