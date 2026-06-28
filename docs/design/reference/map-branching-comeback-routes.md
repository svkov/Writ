---
priority: P2
epic: core-loop-2
tags: [gameplay, progression, ui]
size: XL
status: done
---

# map-branching-comeback-routes — разветвление карты без обязательного гринда

## Проблема

Сигналы [F-38](../../feedback-log.md), [F-53](../../feedback-log.md),
[F-54](../../feedback-log.md), [F-84](../../feedback-log.md) и user PM review
2026-06-28: после Главы 1 игра должна стать менее линейной и давать понятные
варианты "куда пойти, чем заняться, как усилиться". Но обязательный повтор
одного и того же уровня пять раз — плохой паттерн. Если игрок упёрся в сложный
момент, здоровая петля — пойти в другое место, получить новый инструмент, вернуться.

## Гипотеза и success-метрика

Верим, что карта с боковыми маршрутами и подсказками возврата увеличит
ощущение выбора и сохранит честность прогрессии без обязательного фарма. Для
MVP выбран смешанный вариант: маршрут учит конкретной боевой проблеме, а
награда превращает это понимание в инструмент героя или ветки.

Проверим:

- на карте после core hook есть минимум одно осмысленное ответвление, а не
  только линейный следующий узел;
- при поражении/стене игрок понимает 1-2 альтернативных маршрута усиления;
- повтор одного уровня не является mandatory requirement for main path;
- награда бокового маршрута меняет следующий скрипт, билд или боевое решение,
  а не только увеличивает число XP;
- карта ясно показывает основной путь, optional route and comeback target.

## Решение

### 1. Main spine + optional side routes

Сохранить читаемый main path, но добавить боковые узлы:

- main story nodes continue chapter/tutorial progression;
- боковые узлы учат или награждают конкретным инструментом билда;
- боковые узлы могут быть проще или просто другими, а не "тем же фармом с
  меньшим числом";
- completed side route visibly connects back to blocked main node.

### 2. Comeback hints after loss

При поражении или сложной стене post-battle/map hint предлагает:

- "Можно усилиться в Мастерской";
- "Можно пройти боковой узел X";
- "Можно вернуться к этому бою позже".

Hint не блокирует повтор и не заставляет идти только по боковому маршруту.

### 3. Reward identity over grind

Выбранная модель награды: **механика на карте -> инструмент в билде**.

Боковой маршрут должен иметь тему:

- enemy lesson: игрок видит проблему, например щит, лечение, контроль, ожог,
  саммон или риск низкого HP;
- tactical constraint: бой заставляет попробовать другой приоритет, защиту,
  добивание, очищение или удержание фронта;
- comeback purpose: после прохождения игрок понимает, почему этот инструмент
  поможет вернуться к сложному main node.

Награда должна переводить урок в build-инструмент:

- предмет под роль/класс, который решает похожую проблему;
- материал или очко для конкретной ветки героя;
- ★-unlock / новый action/condition, если progression catalog already defines it;
- recruit context только если маршрут действительно раскрывает роль нового героя;
- небольшие XP/Essence как поддержка, а не единственная причина идти в route.

Антипример: боковой узел "просто бой полегче" и награда `+20 XP`. Это снова
читается как фарм, а не как выбор пути.

### 4. First mixed-route candidate

MVP candidate для Главы 2:

```text
Main wall: враги с лечением/затяжной дракой.
Side route: учит быстро выключать лекаря или перебивать sustain.
Reward: предмет/материал для ветки focus-fire / anti-heal / burst window.
Comeback hint: "Если бой затягивается, сходи к <side node>: там можно получить
инструмент против лечения".
Acceptance: после side route игрок меняет приоритет цели или прокачивает ветку,
и это заметно помогает на main wall.
```

### 5. Scope boundary

This is not Expeditions. It is map branching for handcrafted campaign nodes and
near-term Chapter 2/3 structure.

## Feel Contract

**Intended feel.** Игрок не идёт по рельсам, но и не теряется. Если он упёрся,
карта подсказывает честные альтернативы: "пойду туда, стану сильнее/умнее,
вернусь".

**Anti-goals.**

- Не требовать повтор одного и того же уровня N times for progress.
- Не превращать карту в grind checklist.
- Не скрывать main path under optional clutter.
- Не давать side routes that reward only invisible stats.
- Не разрывать тему маршрута и награду: если маршрут учит counter-play против
  лечения, награда не должна быть случайной бронёй без связи с задачей.
- Не ломать Chapter 1 linear hook invariant.

**Tuning surface.**

- Number and placement of side routes.
- Unlock conditions and recommended power hints.
- Тип связи route lesson -> hero/branch reward.
- Сила награды and whether it is item, branch material, ★-unlock or recruit context.
- Loss/comeback copy and map marker intensity.
- Whether branch appears in Chapter 2 or after external hook validation.

**Feel regression scenarios.**

- Player loses to a hard node and sees a clear alternative route without being
  forced.
- Player completes side route, receives a tool connected to the route lesson,
  and map shows return path.
- После бокового маршрута игрок меняет скрипт, ветку или экипировку и понимает,
  почему это поможет в main wall.
- Main path remains understandable if player ignores optional route.
- Replaying same node repeatedly is never required by availability rules.
- Chapter 1 remains linear enough for first hook validation.

**Playtest brief.**

When the player loses or sees two map routes, ask "where would you go next and
why?" Healthy answer names a path/tool, not "I guess I farm this same fight".

## Реализация

- `src/core/levelManager.ts` / level catalog — branching node graph and
  availability.
- World map view-model/UI — main/side/comeback visual states.
- `src/core/postBattleRewards.ts` / next-step policy — hints after loss or side
  reward.
- Progression/Profile save — completed side nodes and unlock state using
  existing world-map persistence.
- Content catalog for side-route lessons and hero/branch-linked rewards.
- E2E map progression and no-mandatory-repeat regressions.

## Архитектурный план

- **Статус gate:** `ready` для Sprint 73/74 при узкой резке: Sprint 73 делает
  graph/catalog split and one optional branch vertical slice; Sprint 74
  расширяет side-route content, comeback hints and no-grind regression only
  after Sprint 73 boundary is merged. Если dev хочет добавлять новую валюту,
  branch material, ★-unlock or skill-tree reward, scope возвращается в
  `blocked` до progression catalog gate.
- **Затронутые системы:** Content Catalog / map graph facts currently embedded
  in `src/core/worldMap.ts`; World Map state and persistence
  (`automate_rpg_worldmap_v1`, `WorldMapManager` node states); level/session
  orchestration in `src/core/levelManager.ts` (`currentNodeId`,
  `loadLevel`, victory/defeat flow, `BattleSummary` adapter);
  Rewards/Post-Battle next-step view-model (`src/core/postBattleRewards.ts`
  consumes flow metadata, reward math remains there); Progression/Profile
  read-only signals (`roster.getConsecutiveLosses`, workshop actionable state,
  owned items/equipment APIs); Text/Copy registry; `src/ui/worldMapScreen.ts`
  as presentation only; `src/tests/worldMap.test.ts`,
  `src/tests/levelManager.test.ts`, targeted map E2E.
- **Границы:** graph topology, node ids, node types, unlock conditions,
  main/side/comeback relations and route lesson metadata are Content Catalog
  facts. `WorldMapManager` owns only node state transitions and persistence:
  `locked | available | completed | failed`, plus derived availability from
  catalog facts. `levelManager` may start a selected node and build result
  flow from catalog/profile snapshots, but must not become a second owner of
  map availability. `worldMapScreen` renders a map/view-model and stable
  `data-world-map-*` hooks; it must not infer availability, comeback target or
  route lesson from DOM labels, colors or row/column layout. Rewards/Post-Battle
  owns reward facts and `RewardSummaryViewModel`; comeback copy/route target is
  flow metadata supplied to it, not duplicated reward math. Progression/Profile
  owns character/tree/item state; map route metadata may reference existing
  `itemId`, `charId`, `branchId` or future `nodeId`, but cannot mutate or
  invent progression unlock semantics locally.
- **Новые/общие модули:** extract a pure graph/catalog layer before adding broad
  branch content. Preferred shape: `src/core/worldMapCatalog.ts` (or a similarly
  named pure neighbor) exports `WorldNode` catalog, lookup helpers and
  route/comeback metadata; existing `src/core/worldMap.ts` stays the public
  stateful manager facade and persistence owner. Do not create `mapEngine`,
  `routeEngine`, a second `levelManager`, a new router, or a separate save key
  unless the existing `automate_rpg_worldmap_v1` cannot represent the new
  state. If a new source file is introduced, dev must update
  `docs/ARCHITECTURE.md`.
- **Side route content ownership:** every optional branch used for comeback must
  have catalog metadata that ties together `lessonTag` (what combat problem it
  teaches), optional `comebackTargetNodeIds`, and `rewardLink`
  (`itemId`, `charId`, `branchId`, `skillTreeNodeId` or text token). The route
  metadata explains why the route matters; actual rewards remain in their
  existing owners: level reward definitions, equipment catalog, roster/skillTree
  and reward application APIs. Until `hero-progression-depth` has a complete
  catalog, Sprint 73 vertical slice should use an existing equipment/essence or
  copy-level reward link, not a new progression branch currency.
- **Comeback hint data flow:** on defeat, Combat Runtime produces
  `BattleSummary`; `levelManager.handleDefeat` records the existing
  Progression/Profile loss-streak and asks the map catalog/manager for available
  comeback candidates linked to the failed `currentNodeId`; it then passes
  explicit next-step metadata into `buildRewardSummaryViewModel`. The hint can
  name Workshop and/or one side route, but retry remains available and no route
  is marked mandatory. On the map, comeback markers are derived from persisted
  node state (`failed`/`completed`) plus catalog `comebackTargetNodeIds`, not
  from UI-local memory. On side-route victory, `WorldMapManager.markCompleted`
  persists the side node and the post-battle next-step points back to the
  linked main node if it is available/failed.
- **Последовательность:** first add characterization tests for the current graph:
  Chapter 1 linear path, Chapter 2 main path, optional `side2`, persistence and
  no mandatory side/farm repeat. Then extract graph/catalog facts with no
  behavior change and keep existing tests green. Then add one Chapter 2 branch
  vertical slice: catalog route metadata, explicit reward link using existing
  reward/progression owners, defeat hint, map comeback marker and post-side
  return next-step. Then add/adjust targeted E2E. Sprint 74 may add more
  side-route content and copy only after this contract is stable.
- **Параллелить можно:** PM/game-design can draft side-route lesson/reward
  content and map copy while dev extracts graph/catalog, provided they use the
  fixed metadata shape above. Visual/copy polish in `worldMapScreen` can run
  after catalog selectors are stable. Hero progression catalog work can continue
  in parallel as docs/data design, but runtime code cannot depend on new
  progression rewards until the progression gate is merged.
- **Нельзя делать:** no Expeditions/procedural map system, no mandatory repeat
  count, no hidden side/farm gate for Chapter 1 or Chapter 2 main path, no new
  save key for simple route completion/comeback markers, no random invisible
  stat reward as the only side-route payoff, no UI-only route availability or
  comeback inference, no ScriptEngine/combat formula changes, no
  `postBattleRewards.ts` reward-math fork, no broad `levelManager` rewrite
  mixed with content expansion.
- **Tuning/feel guardrails:** tunable data is the number/placement of side
  routes, `lessonTag`, linked comeback target, copy intensity, node type,
  reward strength and marker visibility. The invariant is fixed: optional route
  is an alternative learning/payoff path, not an availability prerequisite for
  the main path. Chapter 1 linear hook invariant stays unchanged.
- **Документация:** this gate adds a decision-log invariant for map graph/catalog
  ownership. Dev must update `docs/ARCHITECTURE.md` when extracting a new
  catalog module or changing public map contracts, and must move this doc to
  `docs/design/reference/` with `Исход:` after delivery. Future Expeditions or
  procedural map generation need a separate backlog/active design-doc.
- **Архитектурные тесты/guardrails:** unit tests in `worldMap.test.ts` must
  validate unique node ids, existing unlock parents, story main path reachability
  without side/farm nodes, no rule that requires completing the same node
  multiple times, comeback links pointing to existing nodes, and persistence
  compatibility for existing saves. `levelManager`/reward tests must prove:
  defeat on a linked main wall can surface a side-route hint without blocking
  retry; side-route victory marks the route complete and returns the player to
  the linked main node; reward facts still come from `PostBattleRewardPlan`.
  E2E must cover Chapter 1 unchanged, Chapter 2 map with one optional branch,
  loss hint, side completion and comeback marker/next-step. Existing
  world-map persistence, post-battle summary, Chapter 1 smoke and Chapter 2
  balance anchors must stay green.

## Тест-кейсы

- [ ] Map shows main path plus at least one optional branch after selected gate.
- [ ] Loss on a hard node suggests Workshop or side route without blocking retry.
- [ ] Side route completion grants a qualitative reward tied to the route lesson
      and marks return path.
- [ ] После side route игрок может назвать, какой скрипт, ветка or item now
      helps with the blocked main node.
- [ ] Main path remains visible if optional branch is ignored.
- [ ] Availability rules never require completing the same level multiple times.
- [ ] Chapter 1 linear flow remains unchanged unless explicitly re-scoped.

## Открытые вопросы

- MVP branching starts in Chapter 2. Chapter 1 linear hook invariant stays
  unchanged unless user explicitly re-scopes it.
- Chosen reward model: mixed route. Боковой маршрут учит боевую проблему, а
  награда связана с героем/веткой/предметом, который помогает решить похожую
  проблему на main path.

## Исход

Сработало для Sprint 73 code slice: graph/catalog facts вынесены в
`worldMapCatalog.ts`, `WorldMapManager` остался владельцем state/persistence,
`side2` получил `lessonTag`/`comebackTargetNodeIds`/`rewardLink`, defeat flow
может предложить боковой маршрут без блокировки retry, а victory на side route
указывает обратно на связанный main node. Broad side-route content, tuning and
ручная feel-проверка выбора маршрута остаются для Sprint 74.
