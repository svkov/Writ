---
priority: P1
epic: campaign
tags: [gameplay, progression]
size: L
status: done
---

# chapter2-balance-progression-pass — плавная сложность Главы 2

## Проблема

Сигналы [F-1](../../feedback-log.md), [F-53](../../feedback-log.md), [F-84](../../feedback-log.md) и [PT 2026-06-27 lorwok](../../playtests/2026-06-27-lorwok.md) #1/#5: хук начал работать, игроку уже интересно, но Глава 2 не поддерживает рост mastery. После Гл.1 она резко становится простой, вместо того чтобы постепенно усложнять задачи и заставлять применять билд/скрипты.

Это обратный перекос к ранним "стенам сложности": теперь игрок хочет больше контента и сложности, но получает провал напряжения.

## Гипотеза и success-метрика

Верим, что новая кривая Главы 2 с постепенным ростом механик и проверок билда даст игроку устойчивое "хочу ещё", не превращая главу в unfair wall.

Проверим:

- story path Главы 2 проходится без гринда при осознанных апгрейдах и корректных приоритетах;
- каждый новый уровень требует хотя бы одного понятного решения: цель, скрипт, состав, предмет или прокачка;
- нет уровня, который проходится авто-атакой без внимания после Гл.1;
- поражение объясняет, где усилиться или что поменять;
- допустимо изменить состав и количество уровней, если кривая становится плавнее.

## Решение

### Кривая, а не просто числовой бафф

Глава 2 должна стать вторым учебным плато:

1. ранний уровень повторяет освоенные модели Гл.1, но с новым врагом;
2. середина требует приоритетов и реакции на статус/бафф;
3. поздний уровень проверяет состав или экипировку;
4. финал требует связки прокачка + скрипт + правильная цель.

Числа HP/ATK важны, но не должны быть единственным инструментом. Если уровень становится интереснее через новый состав врагов или перестановку узлов — это предпочтительнее.

### Допустимое изменение состава уровней

PM разрешает:

- менять состав врагов уровней Главы 2;
- менять количество story/side уровней в Главе 2;
- переставлять порядок новых механик;
- менять reward pacing, если это нужно для проходимости;
- добавлять подсказки "что усилить" после поражения.

Нельзя:

- ломать Гл.1 onboarding path;
- требовать скрытого гринда без объяснения;
- балансировать вокруг идеального скрипта, который игрок ещё не мог освоить;
- заводить Chapter 3/Expeditions как часть этого slice.

### Ручной и автоматический контроль

Нужны два слоя проверки:

- ручной dogfooding story path: понятно ли, зачем менять билд/скрипт;
- детерминированные balance anchors на нескольких уровнях Главы 2, чтобы будущие правки не сделали главу снова пустой или непроходимой.

## Реализация

- `src/core/levelManager.ts` / level catalog owner — составы уровней, enemy stats, rewards.
- `src/core/worldMap.ts` — если меняется количество/порядок узлов.
- `src/core/roster.ts`, `src/core/skillTree.ts`, `src/core/equipment.ts` — только если reward/progression pacing требует минимальных числовых правок.
- `src/tests/levelManager.test.ts` / balance regression fixtures — story anchors для Главы 2.
- E2E smoke для перехода Гл.1 -> Гл.2 -> хотя бы один ключевой узел.

## Архитектурный план

- **Затронутые системы:** Content Catalog currently embedded in
  `src/core/levelManager.ts` (`LEVELS` 5-8 enemy composition, stats,
  mechanics, rewards, hints), `src/core/worldMap.ts` if node count/order or
  story/side links change, Progression/Profile read-only balance inputs
  (`src/core/roster.ts`, `src/core/skillTree.ts`, `src/core/equipment.ts` only
  if reward pacing requires explicit small data changes), Rewards/Post-Battle
  only as consumer of existing reward definitions, target priority tests,
  Chapter 2 story E2E/smoke. Future `level-session-orchestration-split` is
  context, not part of this slice.
- **Границы:** this is a Chapter 2 content/balance pass, not a
  `levelManager` architecture split. It may change Chapter 2 level stats,
  encounter composition, ordering, hints, objective text/rewards and world-map
  links as one content contract. It must not change ScriptEngine semantics,
  combat formulas, save keys/schema, reward pipeline shape, workshop UI,
  Chapter 1 onboarding path, first-auto-win flow, or introduce Chapter 3 /
  Expeditions. If a new Chapter 2 node is added, the world-map node,
  level definition, rewards, unlock conditions and tests must be updated in the
  same dev slice.
- **Новые/общие модули:** no new module is required for this pass. Do not start
  `src/core/levelCatalog.ts` extraction here unless the separate Sprint 61
  boundary has already been selected and merged. Balance fixtures may live in
  tests. If dev does add a content catalog module despite this plan, it becomes
  a separate architecture/refactor slice and must update `ARCHITECTURE.md` and
  the level-session split doc before implementation continues.
- **Последовательность:** first capture current Chapter 2 anchor behavior in
  tests/fixtures: early level, middle mechanics, late composition/equipment
  check and boss. Then tune data one level at a time from L5 to final node,
  preserving a deterministic baseline party/script assumption in the tests.
  Then update world-map ordering/rewards/hints if the curve needs a node change.
  Then run targeted story progression E2E from end of Chapter 1 into Chapter 2
  and at least one key Chapter 2 node. Finish with docs closeout and manual
  dogfooding notes for tuning gaps.
- **Параллелить можно:** encounter data tuning and test fixture writing can run
  in parallel only after the baseline party/script assumptions are fixed.
  World-map node changes must be sequential with level definition changes.
  Do not parallelize with `levelManager` extraction, post-battle reward
  pipeline, hero-progression-depth, or ScriptEngine target-priority semantics
  changes.
- **Нельзя делать:** do not balance around a perfect hidden script, mandatory
  grind, arena-only progression or a newly introduced progression system. Do
  not make Chapter 1 harder or change its unlock cadence. Do not change XP
  formula, global skill point formula, equipment ownership rules or save
  migrations. Do not use this pass to add the long-term essence sink from
  `hero-progression-depth`.
- **Документация:** if level ids, node count/order, rewards or mechanics change,
  update `docs/ARCHITECTURE.md` Chapter 2/level notes and move this doc to
  `docs/design/reference/` after delivery. A new decision-log entry is not
  required for the data-first balance pass itself; existing domain-map rules
  already define Content Catalog ownership. Add a decision-log entry only if dev
  introduces a new long-lived progression gate or content catalog boundary.
- **Архитектурные тесты/guardrails:** add deterministic Chapter 2 balance
  anchors in `levelManager`/simulation tests: early level is not auto-attack
  trivial, one level requires target priority, one level exercises
  buff/status/shield/summon response, final level requires combined build/script
  choices under the documented baseline. Tests should assert no hidden mandatory
  side/farm gate by validating story unlock path and expected rewards. E2E must
  smoke Chapter 1 completion -> Chapter 2 availability -> one tuned Chapter 2
  battle/result. Existing Chapter 1 smoke, post-battle next-step and world-map
  persistence tests must stay green.

## Тест-кейсы

- [x] Глава 2 имеет плавный рост сложности: ранний уровень проще финала, но не проходится без внимания.
- [x] Минимум один уровень Главы 2 требует корректного target priority.
- [x] Минимум один уровень Главы 2 требует реакции на статус/бафф/щит/призыв.
- [x] Story path Главы 2 проходим без обязательного гринда, если игрок использует доступные апгрейды.
- [x] После поражения игрок видит понятный следующий шаг: прокачка, предмет, состав или скрипт.
- [x] Balance regression anchors защищают выбранную кривую от будущих числовых регрессий.

## Открытые вопросы

- Дополнительный side-уровень не добавлялся: story path остаётся `boss1 -> s5 -> s6 -> s7 -> s8`, а `side2` остаётся optional.
- Baseline разделён: entry anchors используют героев Главы 1 без обязательного рекрута; late/final anchors допускают одного купленного рекрута (`zara`) как осознанный build choice, но не как hidden grind gate.

## Исход

Сделан data-first balance pass без `levelManager` extraction: L7 сильнее наказывает auto-attack без heal/taunt, L8 даёт призывателю окно, если игрок жжёт frontline вместо target priority, L9 усиливает shield/status pressure, а L10 требует late build + script choices. Добавлены deterministic `levelManager.test` anchors для entry/mid/late/final Chapter 2, story path без обязательного side-grind и E2E smoke `chapter1 boss -> Chapter 2 -> tuned node -> result`.
