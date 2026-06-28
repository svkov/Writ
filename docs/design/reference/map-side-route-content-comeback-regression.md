---
priority: P2
epic: core-loop-2
tags: [map, gameplay, progression]
size: M
status: done
---

# map-side-route-content-comeback-regression — Sprint 74 side-route follow-up

> Исход: закрыто в Sprint 74. Добавлен второй Chapter 2 side route `side3`
> ("Кузня разлома") with shield-window comeback metadata, linked result hints
> and no-grind regressions on the existing Sprint 73 map catalog boundary.

## Проблема

Sprint 73 delivered `map-branching-comeback-routes`: graph/catalog split,
`worldMapCatalog.ts`, one Chapter 2 optional side route, comeback hint flow and
no-mandatory-repeat tests. Active roadmap now needs a narrow Sprint 74 follow-up:
add/tune side-route content, make comeback hints clearer, and protect the
no-grind contract after the architecture landed.

Риск Sprint 74 — случайно расширить задачу в новую progression economy,
skill-tree reward runtime или вторую map/reward system. Это должно остаться
content/regression slice over the accepted Sprint 73 boundary.

## Гипотеза и success-метрика

Верим, что ещё один узкий pass по side routes and comeback copy усилит ощущение
выбора после Главы 1 без обязательного фарма.

Проверим:

- после Chapter 2 branch unlock игрок видит минимум один optional route с
  понятной боевой темой and comeback purpose;
- поражение на linked main wall даёт конкретную подсказку альтернативы, но
  retry остаётся доступен;
- completion side route points back to the linked main node;
- story main path remains reachable without completing side routes or repeating
  the same node for availability;
- reward link uses existing reward/progression owners and does not add new
  progression currency, skill-tree reward runtime or local unlock table.

## Решение

### 1. Side-route content pass on existing catalog boundary

Sprint 74 may add or tune handcrafted Chapter 2 side-route facts in the existing
`worldMapCatalog.ts` contract:

- node title, route type and map placement;
- `lessonTag` that names the combat problem;
- `comebackTargetNodeIds` that link route to a main wall;
- `rewardLink` that references an existing item/reward/profile fact or copy
  token.

This slice is content over the current graph/catalog system. It is not
Expeditions, procedural generation, a new router or a broad map redesign.

### 2. Comeback hint clarity

Defeat and post-side-route next-step copy should answer:

- what went wrong or what problem the side route teaches;
- which optional route can help;
- why returning to the main wall makes sense after that route.

The hint can recommend Workshop and/or one side route. It must not block retry,
hide the main path or imply that repeating the same fight is required.

### 3. No-grind regression as primary guardrail

The main Sprint 74 guardrail is not raw content volume. It is preserving the
contract that optional routes are alternatives and learning/payoff paths, not
mandatory availability gates.

Required regression coverage:

- Chapter 1 remains linear for first hook validation;
- Chapter 2 story spine stays reachable without side routes;
- no availability rule requires completing the same node multiple times;
- comeback links point to existing nodes and never create a dead-end;
- old world-map saves remain compatible.

### 4. Reward policy before progression runtime gate

Until the broader progression catalog/runtime gate is merged, Sprint 74 reward
links may only use existing reward/profile owners:

- existing equipment or already-supported reward facts;
- Essence/XP only as supporting payoff, not as the only route identity;
- text-level `rewardLink` that explains future build relevance without mutating
  new progression state.

Sprint 74 must not introduce a new progression currency, new skill-tree reward
runtime, hidden branch material, local unlock table or map-owned progression
mutation.

## Feel Contract

**Intended feel.** If the player hits a wall, the map says: "there is another
useful route, it teaches a relevant problem, and you can come back stronger or
smarter." It should feel like choosing a route, not farming a checklist.

**Anti-goals.**

- No mandatory repeat farming for story availability.
- No new progression currency or skill-tree reward runtime in this slice.
- No side route whose only identity is invisible XP/stat gain.
- No UI-only route logic or comeback inference from labels/colors/layout.
- No Chapter 1 route clutter before the first hook validation.
- No broad `levelManager`, reward pipeline or map architecture rewrite.

**Tuning surface.**

- Number of side routes in this pass: target one additional or retuned Chapter 2
  route, not a full chapter expansion.
- Route `lessonTag`, linked comeback target, recommended power/copy, and marker
  intensity.
- Reward copy and existing reward link strength.
- Defeat hint threshold/copy and post-side-route next-step copy.

**Feel regression scenarios.**

- Player loses to the linked main wall, sees a named optional route, and can
  still retry immediately.
- Player completes the side route and the result flow points back to the linked
  main node.
- Player can explain why the route helps with the wall.
- Player can ignore the side route and continue the story spine if they are
  strong enough.
- Existing Sprint 73 `side2` behavior remains valid after adding/tuning content.

**Playtest brief.**

After a loss on the linked main wall, ask: "where would you go next and why?"
Healthy answer names a side route or Workshop reason. Unhealthy answer is "I
guess I repeat this same fight until numbers go up."

## Реализация

- `src/core/worldMapCatalog.ts` — content facts only: node metadata,
  `lessonTag`, `comebackTargetNodeIds`, existing `rewardLink`.
- `src/core/worldMap.ts` — state/persistence facade; only use existing
  availability/comeback helpers.
- `src/core/levelManager.ts` — consumes selected node and passes comeback
  metadata into result flow; does not own map availability.
- `src/core/postBattleRewards.ts` — reward summary/next-step view-model only;
  no reward math fork.
- `src/ui/worldMapScreen.ts` — render route/comeback state and stable
  `data-world-map-*` hooks.
- Tests: unit regressions for map catalog/availability/comeback links and
  targeted E2E for loss hint, side completion and no-grind main path.

## Архитектурный план

- **Затронутые системы:** Content Catalog map facts in
  `src/core/worldMapCatalog.ts`; `WorldMapManager` state/persistence facade in
  `src/core/worldMap.ts`; level/session result flow in
  `src/core/levelManager.ts`; Rewards/Post-Battle view-model in
  `src/core/postBattleRewards.ts`; World Map presentation in
  `src/ui/worldMapScreen.ts`; Text/Copy registry; map unit tests and targeted
  E2E.
- **Границы:** Sprint 73 boundary remains authoritative. Graph topology,
  node ids, side/main/comeback relations, `lessonTag` and `rewardLink` are
  catalog facts. `WorldMapManager` owns node state and persistence only.
  `levelManager` consumes map/profile facts and passes next-step metadata; it
  does not own availability. `postBattleRewards.ts` owns reward math and summary
  view-model; comeback hints are flow metadata. UI renders view-model facts and
  stable hooks only.
- **Новые/общие модули:** none expected. Use the existing
  `worldMapCatalog.ts` + `worldMap.ts` split. Creating `mapEngine`,
  `routeEngine`, a second `levelManager`, a new save key or local reward/unlock
  table is out of scope. If dev must add a `src/` file despite this plan,
  update `docs/ARCHITECTURE.md` and justify the owner boundary.
- **Последовательность:** first characterize current Sprint 73 behavior
  (`side2`, comeback hint, no-grind story spine, save compatibility). Then add
  or retune one narrow Chapter 2 side-route content slice in the catalog. Then
  wire explicit defeat/post-side-route copy through existing next-step metadata.
  Then add regression tests and targeted E2E. Do not start reward/progression
  runtime changes in the same worktree.
- **Параллелить можно:** PM/content can draft route lesson/copy and reward
  wording while dev adds catalog tests. UI marker/copy polish can proceed after
  selectors/view-model fields are stable. Hero progression catalog/runtime work
  must stay in its own progression worktree and cannot be a dependency for this
  Sprint 74 map slice.
- **Нельзя делать:** no Expeditions/procedural map, no mandatory side-route
  gate for story availability, no repeated-node requirement, no new progression
  currency, no skill-tree reward runtime, no map-owned unlock mutation, no
  UI-only availability/comeback inference, no reward math fork, no broad
  `levelManager` rewrite.
- **Tuning/feel guardrails:** optional route is an alternative learning/payoff
  route. The player may choose it after a wall, but the main path remains
  legible and retry remains available. Reward identity must be tied to route
  lesson using existing owners; if only XP/Essence is available, copy must make
  clear why the route matters and the reward cannot become a hidden grind gate.
- **Документация:** after delivery, move this doc to
  `docs/design/reference/` with `Исход:` and Sprint 74 checks. Update
  `docs/ARCHITECTURE.md` only if public map/reward contracts or source files
  change. Decision-log invariant: map side-route follow-ups cannot mint local
  progression reward systems before the progression runtime gate.
- **Архитектурные тесты/guardrails:** unit tests must cover unique node ids,
  existing unlock parents, existing comeback targets, Chapter 1 linear path,
  Chapter 2 story spine without side routes, no repeated-node requirement, and
  old save compatibility. Result-flow tests must cover defeat hint without
  blocking retry and side-route victory returning to linked main node. E2E must
  cover map branch visibility, loss hint, side completion, comeback marker or
  next-step, and no-grind main path regression.

## Тест-кейсы

- [ ] Current Sprint 73 side route still exposes valid `lessonTag`,
      `comebackTargetNodeIds` and `rewardLink`.
- [ ] New or retuned side-route content links to an existing main wall and has a
      combat lesson.
- [ ] Defeat on linked main wall suggests side route or Workshop without
      blocking retry.
- [ ] Side-route victory points back to linked main node.
- [ ] Chapter 1 remains linear and uncluttered.
- [ ] Chapter 2 story spine remains reachable without completing side routes or
      repeating the same node.
- [ ] Reward link uses existing reward/profile owners; no new currency,
      skill-tree reward runtime or map-local unlock table is added.
- [ ] Old `automate_rpg_worldmap_v1` saves load without migration breakage.

## Открытые вопросы

- Which exact Chapter 2 wall/side-route pair gets the Sprint 74 content pass is
  a PM/content choice, but it must fit the metadata and reward boundaries above.
- Rich progression rewards for side routes are blocked until the progression
  catalog/runtime gate is merged; this Sprint can only reference future build
  relevance through copy or existing reward owners.
