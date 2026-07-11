# Architecture Decision Log

Короткий журнал архитектурных решений и инвариантов. Design-doc объясняет фичу; этот файл отвечает на вопрос: «какое системное правило теперь действует и где его проверять».

Новые записи добавляются сверху. Статусы:

- `accepted` — решение действует в текущей принятой линии.
- `superseded` — решение заменено новым.
- `abandoned` — решение было спланировано или сделано в ветке/worktree, но не принято в текущую линию.

## 2026-07-11 — Campaign, battle session and strategy world are separate owners

- **Статус:** accepted
- **Контекст:** новый цикл соединяет authored Главы 1–4, повторяемую осаду и
  persistent procedural world. Текущий `levelManager` смешивает content и mode
  lifecycle, а campaign `WorldState` описывает линейный граф; расширение этих
  объектов создало бы конкурирующие значения карты и сохранения.
- **Решение:** authored facts выделяются в pure Campaign/Encounter catalog;
  discriminated `BattleSession` владеет mode policies; campaign map state и
  procedural `DomainWorldState` остаются разными persisted models. Переход
  происходит только через idempotent castle-capture command в versioned
  StrategySave.
- **Инвариант:** catalog не владеет mutable state; mode policy не живёт в
  `main`/UI/BattleSystem; campaign `WorldMapManager` не получает territories,
  castle economy или generated-world fields; old saves мигрируют явно и
  capture bootstrap выполняется ровно один раз.
- **Затронутые системы:** future campaign catalog, `src/core/levelManager.ts`,
  `src/main.ts`, `src/core/worldMap.ts`, BattleSession adapters, StrategySave,
  persistence migration and contract/E2E tests.
- **Ссылки:** [campaign-to-castle-sandbox](../design/active/campaign-to-castle-sandbox.md), [castle-domain-sandbox](../design/active/castle-domain-sandbox.md), [strategy-cycle audit](../audits/codebase-inventory/2026-07-11-strategy-cycle.md)

## 2026-07-11 — Siege composes the single combat runtime through typed objectives

- **Статус:** accepted
- **Контекст:** осада должна повторяться для нескольких замков и переносить
  последствия между фазами. Реализация как большой story level или новый ECS
  закрепила бы id-specific branches и вторую боевую семантику.
- **Решение:** Siege domain владеет data-driven definition, pure phase reducer
  and outcome. BattleSession adapter последовательно запускает encounters в
  существующих ECS/BattleSystem/ScriptEngine и принимает typed objective/event
  snapshots. Castle domain принимает только successful capture outcome.
- **Инвариант:** в проекте остаются один ECS, один BattleSystem и один
  ScriptEngine evaluator; `siegeId` не ветвит их и UI; вторая fixture
  `SiegeDefinition` обязана проходить тот же pipeline; capture идемпотентен.
- **Затронутые системы:** BattleSession, future Siege domain, objectives,
  BattleSummary/telemetry, application shell, Castle capture port, unit/E2E.
- **Ссылки:** [siege-mode](../design/active/siege-mode.md), [campaign-to-castle-sandbox](../design/active/campaign-to-castle-sandbox.md)

## 2026-07-11 — Castle strategy uses canonical hero assets and causal event facts

- **Статус:** accepted
- **Контекст:** groups, recruitment, crafting, operations and world reactions
  touch existing roster/equipment/scripts while adding long-lived economy and
  world state. Copies inside squads or Workshop mutations would create split
  ownership and unexplained random reactions.
- **Решение:** StrategySave composes Castle/Economy, Operations and World
  state. Squad definitions reference canonical hero/script identities;
  recruit/craft commands go through Progression/Profile ports. World reactions
  are append-only domain events carrying source command/action ids; UI consumes
  projections. Generator is pure over seed + version + template with fixed
  reachable anchors.
- **Инвариант:** Castle/World do not copy roster, inventory or scripts;
  Workshop is a leaf UI, not aggregate owner; heroes cannot be assigned to two
  concurrent operations; resources mutate atomically; every displayed causal
  reaction references its source; existing saves pin generator version.
- **Затронутые системы:** future StrategySave, Castle/Economy, Squad/Operations,
  World generator/state/event ledger, `src/core/roster.ts`, equipment,
  Workshop/application projections, persistence/property tests.
- **Ссылки:** [castle-domain-sandbox](../design/active/castle-domain-sandbox.md), [strategy-cycle audit](../audits/codebase-inventory/2026-07-11-strategy-cycle.md)

## 2026-07-02 — First-auto-win follows first-order onboarding, not L4-only gate

- **Статус:** accepted
- **Контекст:** Sprint 78 moves automation into L1: the player performs one
  manual-lite action, confirms the first real order, and the same battle can
  continue through `ScriptEngine`. The old Sprint 43 invariant celebrated only
  on `levelId=4`, which no longer matches the unlock moment and would hide the
  first clean script win after the new guided path.
- **Решение:** `shouldCelebrateFirstAutoWin` remains the single owner of
  first-auto-win eligibility, but it no longer checks `levelId ===
  AUTOMATION_UNLOCK_LEVEL_ID`. It requires story mode, automation unlocked,
  script running, no skip, unseen celebration and `wonWithoutInput`. L1 is still
  excluded because the first-order run includes manual input.
- **Инвариант:** the first-order L1 run cannot be a pure auto-win celebration.
  The first later story script win without manual input may celebrate exactly
  once. Do not reintroduce caller-side level gates; update
  `src/core/firstAutoWin.ts` and `src/tests/firstAutoWin.test.ts` together if the
  onboarding flow changes again.
- **Затронутые системы:** `src/core/firstAutoWin.ts`,
  `src/core/levelManager.ts`, `src/core/roster.ts`, `src/main.ts`,
  `src/tests/firstAutoWin.test.ts`, Sprint 78 E2E.
- **Ссылки:** [automation-first-onboarding-pivot](../design/reference/automation-first-onboarding-pivot.md), [manual-control-role-after-automation](../design/reference/manual-control-role-after-automation.md)

## 2026-06-29 — First automation onboarding uses canonical script ownership

- **Статус:** accepted
- **Контекст:** PM pivot for `automation-first-onboarding-pivot` moves the hook from two mostly manual levels to `manual-lite -> first order/script` inside L1. The architectural risk is creating a tutorial-only script path, a second automation unlock flag, or manual input accounting that makes the first-auto-win celebration untrustworthy.
- **Решение:** the first order is a real `CharacterScript` created from canonical starter templates and persisted through `scriptLibrary`. Manual-lite is only a short phase over the existing manual input/combat contract. Onboarding UI may guide and confirm the first order, but ScriptEngine remains the execution owner and FirstAutoWin remains the owner of pure auto-win eligibility.
- **Инвариант:** first automation onboarding must not introduce a second script representation, second script storage, second unlock truth or separate combat mode. Durable writes go through `ruleTemplates` / `scriptLibrary`; automation availability comes from Progression/Profile tutorial state; any manual combat input in the L1 run keeps `manualInputUsed` true, so the first-auto-win celebration can only fire on a later qualifying story run without manual input.
- **Затронутые системы:** `src/core/roster.ts`, `src/core/ruleTemplates.ts`, `src/core/scriptLibrary.ts`, `src/core/scriptEngine.ts`, `src/core/battleSystem.ts`, `src/core/levelManager.ts`, `src/core/firstAutoWin.ts` if present, `src/core/inputSystem.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/uiManager.ts`, tutorial overlay, Text/Copy registry, fresh-profile E2E.
- **Ссылки:** [automation-first-onboarding-pivot](../design/reference/automation-first-onboarding-pivot.md), [manual-first-onboarding](../design/reference/manual-first-onboarding.md), [editor-first-rule-tutorial](../design/reference/editor-first-rule-tutorial.md), [manual-control-role-after-automation](../design/reference/manual-control-role-after-automation.md), [first-auto-win-correctness](../design/reference/first-auto-win-correctness.md), [editor-surface-contract](../design/reference/editor-surface-contract.md)

## 2026-06-29 — Enemy taunt and silence extend shared status/action legality contracts

- **Статус:** accepted
- **Контекст:** `enemy-taunt-and-silence` adds enemy-side provocation and `silenced` as late-fight mechanics that disrupt automation. The risk is hiding target overrides in battle code, treating silence as stun, or letting render/analyzer/UI decide mechanics locally.
- **Решение:** enemy taunt and silence extend existing shared combat/status/script contracts. BattleSystem owns status application, expiry and final action legality. ScriptEngine owns target-priority evaluation, rejection/fallthrough reasons and debug facts. Status visuals and flow UI are read-only projections, and Content Catalog owns which enemies use the mechanics.
- **Инвариант:** enemy taunt may override offensive enemy-target actions only through the shared target/action pipeline with a visible debug reason and without permanently mutating canonical priority target state. Healing/self-buffs are not redirected. `silenced` blocks active `use_skill` candidates, not basic attack, targeting, manual input or the entire actor turn; scripts must be able to fall through to attack/wait. Player-facing copy uses Russian display names/reasons, not raw status ids.
- **Затронутые системы:** `src/core/battleSystem.ts`, `src/core/components.ts`, `src/core/scriptEngine.ts`, `src/core/scriptRuleAnalyzer.ts`, `src/render/statusVisuals.ts`, `src/render/renderSystem.ts`, `src/content/texts.ts`, `src/core/levelManager.ts` or level catalog owner, enemy AI cards, flow/debug UI, unit and E2E tests.
- **Ссылки:** [enemy-taunt-and-silence](../design/backlog/enemy-taunt-and-silence.md), [party-formation-aggro](../design/reference/party-formation-aggro.md), [status-visualization](../design/reference/status-visualization.md), [target-priority-and-actions](../design/reference/target-priority-and-actions.md), [combat-target-feedback-and-priority-regression](../design/reference/combat-target-feedback-and-priority-regression.md), [battle-flow-readability-followup](../design/reference/battle-flow-readability-followup.md)

## 2026-06-28 — Balance telemetry consumes owner snapshots, not live runtime singletons

- **Статус:** accepted
- **Контекст:** the next validation package needs agent-readable battle/progression telemetry so balance questions can be checked against real sessions. The risk is creating a second analytics-side combat model, direct reads from `battleSystem`/`combatStats` outside the established result boundary, or a backend/auth project before the private analytics loop proves useful.
- **Решение:** balance telemetry is an append-only analytics ledger. Completed-battle facts come from the immutable `BattleSummary` result snapshot. Progression and Automation context comes from compact read-only owner adapters. Server-side reports query persisted telemetry only; they do not rerun combat, mutate saves or become a second source of balance truth.
- **Инвариант:** Analytics may serialize and report `battle_completed` / `progression_changed` facts, but it does not own combat outcome, progression schema, script unlocks or reward math. If a report suggests a balance change, the implementation still happens through the relevant content/progression/combat owner and must add regression anchors. Missing telemetry never blocks battle completion or reward flow.
- **Затронутые системы:** `src/core/battleSummary.ts`, `src/core/levelManager.ts`, `src/core/roster.ts`, `src/core/skillTree.ts`, `src/core/scriptLibrary.ts`, `src/analytics/track.ts`, `src/analytics/battleTelemetry.ts`, `server/receiver.mjs`, `server/analyticsValidation.mjs`, `server/battle-report.mjs`, `docs/agent-workflow.md`, `docs/design/reference/battle-telemetry-ledger.md`, `docs/design/reference/agent-balance-review-loop.md`.
- **Ссылки:** [battle-telemetry-ledger](../design/reference/battle-telemetry-ledger.md), [agent-balance-review-loop](../design/reference/agent-balance-review-loop.md), [battle-summary-contract](../design/reference/battle-summary-contract.md), [feedback-server](../design/reference/feedback-server.md), [balance-pass](../design/backlog/balance-pass.md)

## 2026-06-28 — Map side-route follow-ups cannot mint local progression rewards

- **Статус:** accepted
- **Контекст:** Sprint 73 delivered map graph/catalog ownership and one optional Chapter 2 branch. Sprint 74 is a narrow follow-up for side-route content, comeback hints and no-grind regression. The architectural risk is letting map content create a local progression currency, skill-tree reward runtime or unlock table before the broader progression catalog/runtime gate is merged.
- **Решение:** side-route reward identity must reference existing owners: equipment/reward facts, existing Essence/XP support, profile facts or copy-level future build relevance. Map catalog may keep `rewardLink` metadata, but it does not apply new progression semantics. New branch materials, skill-tree node grants, currencies or unlock mutations require the progression runtime gate and a separate ready design-doc.
- **Инвариант:** map side routes teach and point to tools; they do not own progression rewards. `worldMapCatalog.ts` can link a route lesson to an existing reward/profile fact, while `postBattleRewards.ts`, `roster.ts` and `skillTree.ts` remain the only owners of reward application and progression state. Until the progression gate lands, Sprint 74 map work cannot introduce a new currency, skill-tree reward runtime, hidden branch material or map-local unlock table.
- **Затронутые системы:** `src/core/worldMapCatalog.ts`, `src/core/worldMap.ts`, `src/core/levelManager.ts`, `src/core/postBattleRewards.ts`, `src/core/roster.ts`, `src/core/skillTree.ts`, map unit tests, map E2E, `docs/ARCHITECTURE.md`.
- **Ссылки:** [map-side-route-content-comeback-regression](../design/reference/map-side-route-content-comeback-regression.md), [map-branching-comeback-routes](../design/reference/map-branching-comeback-routes.md), [hero-progression-depth](../design/reference/hero-progression-depth.md)

## 2026-06-28 — Depth-5 hero progression catalog is a versioned Progression/Profile contract

- **Статус:** accepted
- **Контекст:** Sprint 68 закрывает no-code catalog gate для `hero-progression-depth`: деревья всех существующих героев расширяются до depth 5, появляются новые ★-unlocks, active skill ids, branch capstones and future branch ascension. Риск — начать broad data entry или Workshop-only unlocks до schema/migration slice, потеряв старые `unlockedNodes` из saves or создав вторую таблицу доступности.
- **Решение:** depth-5 progression is a versioned Progression/Profile catalog contract. Stable node ids, branch ids, costs, prerequisites, grants, copy and migration rules фиксируются в design catalog до dev. Existing node ids remain canonical unless an explicit migration maps/refunds them. Sprint 69 must implement schema/migration + one hero vertical slice before Chapter 2/Chapter 1 broad data rollout.
- **Инвариант:** `src/core/skillTree.ts` or its catalog facade owns node ids, branch ids, costs/prerequisites, unlock grants and migration normalization for `CharacterState.unlockedNodes`. Automation, Combat and UI only consume unlocked profile state through shared contracts; they do not keep local unlock/action catalogs. Unknown old node ids are not silently dropped: they are either preserved as orphaned migration data or refunded by documented tests. Branch ascension is post-capstone Progression/Profile data and cannot become a hidden Chapter 2 grind gate.
- **Затронутые системы:** `src/core/skillTree.ts`, future `src/core/skillTreeCatalog.ts` or migration facade, `src/core/roster.ts` save payload `automate_rpg_roster_v1`, `src/core/scriptEngine.ts`, `src/core/scriptRuleAnalyzer.ts`, `src/core/battleSystem.ts`, `src/core/levelManager.ts`, `src/core/heroActionViewModel.ts`, `src/ui/workshopScreen.ts`, Text/Copy registry, `skillTree`/migration/script/battle/Workshop tests.
- **Ссылки:** [hero-progression-depth](../design/reference/hero-progression-depth.md), [skill-unlocks](../design/reference/skill-unlocks.md), [skill-tree](../design/reference/skill-tree.md), [workshop-build-hub-followup](../design/reference/workshop-build-hub-followup.md), [domain-map](domain-map.md)

## 2026-06-28 — Map graph facts are catalog-owned, map state stays in WorldMapManager

- **Статус:** accepted
- **Контекст:** Product package vNext adds Chapter 2 optional branches and comeback hints after a loss. Existing `src/core/worldMap.ts` combines node catalog, availability helpers and persisted node state, while `src/core/levelManager.ts` owns battle/session result flow. Without a boundary, map branching could turn into a second level manager, UI-only route logic or a hidden progression gate.
- **Решение:** map graph/catalog facts are owned by Content Catalog: node ids, node types, unlock conditions, main/side/comeback relations, route lesson tags and route reward links. `WorldMapManager` remains the state/persistence facade for node states and derived availability. `levelManager` consumes selected node/catalog/profile facts to start battles and pass post-battle next-step metadata; it does not own map availability. `worldMapScreen` renders facts and stable `data-world-map-*` hooks only. Rewards/Post-Battle keeps reward math and summary view-model ownership; comeback route copy/target is flow metadata, not a reward pipeline fork.
- **Инвариант:** optional side routes are never mandatory availability gates for the story main path unless a future design-doc explicitly changes that invariant. Comeback hints may recommend Workshop or a side route, but retry remains available and route completion state stays in `automate_rpg_worldmap_v1`. UI must not infer route availability/comeback target from labels, colors, row/column layout or local memory. If graph/catalog extraction creates a new module, it is pure catalog/helpers; state and persistence stay behind `WorldMapManager`.
- **Затронутые системы:** `src/core/worldMap.ts`, future `src/core/worldMapCatalog.ts` or equivalent pure catalog neighbor, `src/core/levelManager.ts`, `src/core/postBattleRewards.ts`, `src/ui/worldMapScreen.ts`, `src/tests/worldMap.test.ts`, map E2E, Text/Copy registry, `docs/ARCHITECTURE.md`.
- **Ссылки:** [map-branching-comeback-routes](../design/reference/map-branching-comeback-routes.md), [world-map](../design/reference/world-map.md), [world-map-persistence](../design/reference/world-map-persistence.md), [chapter1-linear-progression-gate](../design/reference/chapter1-linear-progression-gate.md), [domain-map](domain-map.md)

## 2026-06-28 — Editable script surfaces use one host contract

- **Статус:** accepted
- **Контекст:** post-sprints 58-60 playtest снова показал рассинхрон Workshop/prep: вкладка `Скрипт` в Мастерской раскрывает редактор до automation unlock, а Workshop script editor и prep bottom editor могут расходиться по save/unlock/analyzer behavior. Уже принятый shared script editor DOM contract защищает строки правил и приоритетов, но не фиксирует surface-level contract: когда editor доступен, какой state получает host, куда сохраняет и как locked/read-only states совпадают между surfaces.
- **Решение:** Workshop, prep and future editable script surfaces are host adapters over one explicit editor surface contract. The contract owns normalized `CharacterScript` input/output, immediate commit semantics to the active script path, read-only/locked state, analyzer/quick-fix rendering through shared controls and stable editor DOM hooks. Hosts own only shell/layout/tab routing/return route and locked-state CTA placement. Automation availability is passed from Progression/Profile unlock state (`roster.isAutomationUnlocked()` plus existing tutorial lock adapter); hosts do not derive their own unlock truth.
- **Инвариант:** editable condition/action/priority controls, analyzer warnings, quick-fixes, script version migration and active script persistence do not live locally in `workshopScreen`, `arenaPrepScreen`, future prep/workshop surfaces or deprecated `preparationScreen`. Durable script writes go through the canonical `scriptLibrary` / `automate_rpg_script_library_v1` active preset path; host-local maps are temporary session buffers only. Pre-unlock Workshop must not expose an editable IF/THEN editor or mutate scripts.
- **Затронутые системы:** `src/ui/scriptEditorControls.ts`, `src/ui/nodeEditor.ts`, future `src/ui/scriptEditorSurface.ts` or equivalent facade, `src/ui/workshopScreen.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/uiManager.ts`, `src/main.ts`, `src/core/scriptLibrary.ts`, `src/core/roster.ts`, `src/core/scriptRuleAnalyzer.ts`, Text/Copy registry, Workshop/prep E2E and process guardrails.
- **Ссылки:** [editor-surface-contract](../design/reference/editor-surface-contract.md), [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md), [workshop-build-hub-followup](../design/reference/workshop-build-hub-followup.md), [prep-view-model](../design/reference/prep-view-model.md), [domain-map](domain-map.md)

## 2026-06-27 — Hero actions and skill-tree unlocks share one Progression/Automation contract

- **Статус:** accepted
- **Контекст:** Lorwok follow-up требует, чтобы Мастерская стала build hub: вкладка `Герой` показывает авто-атаку и все действия героя, вкладка `Скрипт` редактирует тот же скрипт, что prep, а будущая глубина деревьев до 5 добавляет новые ★-условия/действия. Риск — создать workshop-local список навыков, второй editor path или отдельную таблицу unlock-ов, которая разойдётся с подготовкой и боем.
- **Решение:** список действий героя строится из общего Progression/Automation контракта: base auto-attack, base skill, active skills, tree-granted skills and passive attribute effects берутся из `roster`/`skillTree`/dynamic ScriptEngine skill definitions через shared display/action view-model. Workshop, prep, script editor and battle UI consume this contract; none of them owns a private action catalog.
- **Инвариант:** visible hero action lists, script editor options and battle skill materialization must agree on the same unlocked profile state. ★-nodes and stable skill-tree node ids are Progression/Profile-owned; Automation exposes unlocked conditions/actions/skills from that state; Combat executes materialized skills; UI renders view-models and never keeps a separate unlock/action list. Existing save keys stay stable, and node-id changes require explicit migration tests.
- **Затронутые системы:** `src/core/skillTree.ts`, `src/core/roster.ts`, `src/core/scriptEngine.ts`, `src/core/scriptRuleAnalyzer.ts`, `src/core/battleSystem.ts`, `src/core/levelManager.ts`, `src/ui/workshopScreen.ts`, `src/ui/scriptEditorControls.ts`, future shared hero action display helper, Workshop/prep/script E2E.
- **Ссылки:** [workshop-build-hub-followup](../design/reference/workshop-build-hub-followup.md), [hero-progression-depth](../design/reference/hero-progression-depth.md), [skill-unlocks](../design/reference/skill-unlocks.md), [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md), [domain-map](domain-map.md)

## 2026-06-27 — Player-facing copy lives in Text/Copy domain registry

- **Статус:** accepted
- **Контекст:** `text-input-domain` закрыл только hotkey/action copy, но перед внешним RU-показом пользовательские строки всё ещё разбросаны по `index.html`, `src/main.ts`, `src/core/*` и `src/ui/*`. Старый backlog-док `text-registry-and-plain-language` описывает продуктовую потребность, но не даёт безопасного sequencing для полного переноса.
- **Решение:** вводим полноценный Text/Copy domain registry как единственный owner player-facing copy, которая повторяется, переводится, редактируется PM-ом или зависит от терминологии игры. Миграция идёт волнами: foundation/report, static/content dictionaries, editor/battle copy, prep/result/workshop copy, затем enforce scanner.
- **Инвариант:** новые production player-facing строки не добавляются локально в UI/core как частная правда экрана, если строка может повторяться, переводиться, тестироваться по id или зависеть от игрового термина. Technical runtime ids (`charId`, `skillId`, status/enum ids) не используются как visible fallback text: они допустимы в `data-*`, saves, routing, tests and debug, но player-facing labels идут через Text/Content display adapter. Physical input routing остаётся во `src/core/inputSystem.ts`; Text/Copy domain владеет формулировкой, но не боевой логикой, rewards, unlock rules или DOM layout.
- **Затронутые системы:** `src/content/texts.ts`, `src/core/hotkeys.ts`, `src/core/*` view-model/copy helpers, `src/ui/*` presentation surfaces, `scripts/domain-text-copy-report.mjs`, `scripts/domain-text-copy-scan.mjs`, E2E selectors, `docs/design/reference/text-copy-domain-registry.md`.
- **Ссылки:** [text-copy-domain-registry](../design/reference/text-copy-domain-registry.md), [text-registry-and-plain-language](../design/backlog/text-registry-and-plain-language.md), [domain-map](domain-map.md)

## 2026-06-25 — Condition-matched target overrides action target without second default resolution

- **Статус:** accepted
- **Контекст:** Sprint 50 / F-41 требует, чтобы `attack`/enemy-target `use_skill` могли наследовать target из condition match (например `any_enemy has_class mage exists → attack` направляет атаку в mage), а не всегда брать canonical target из `TargetComponent`. Риск — сломать Sprint 49 arbitration contract (parallel-default-rule-semantics), создав вторую систему target resolution.
- **Решение:** `resolvePriorityTarget` остаётся единственным механизмом выбора default enemy target; он пишет canonical target в `TargetComponent.targetId` и `ScriptEvaluationDebug.selectedTargetId`. F-41 добавляет condition-matched target как **override только для исполняемого action конкретного rule**, не как новый default для entity. `checkConditionDetailed` для `any_enemy` с `has_class`/`has_skill_tag`/`applies_status`/`has_status`/`has_attack_type`/`hp_below` возвращает matched entity; `createActionCandidate` использует её как `targetId` для этого action (priority: conditionTargetId > TargetComponent.targetId > null). `ScriptAction` несёт optional `targetId`; `battleSystem.executeScriptAction` использует его, если present. `TargetComponent.targetId` НЕ мутируется condition match.
- **Инвариант:** condition-matched target — override для target исполняемого action, не второй default target resolution. `resolvePriorityTarget` остаётся canonical; `TargetComponent.targetId` не мутируется condition match. Arbitration budget (one-action-per-tick), resolver rank и `same_rank_tie_by_rule_order` (Sprint 49) не меняются. Параллельные rules видят canonical priority target, не condition-matched target друг друга.
- **Затронутые системы:** `src/core/scriptEngine.ts` (`checkConditionDetailed`/`createActionCandidate`/`evaluateActionRules`), `src/core/battleSystem.ts` (`executeScriptAction` target plumbing), `src/tests/scriptEngine.test.ts` (regression на Sprint 49 arbitration + F-41 contract), `docs/ARCHITECTURE.md` ScriptEngine section.
- **Ссылки:** [editor-automation-trust](../design/active/editor-automation-trust.md) (F-41), [parallel-default-rule-semantics](../design/reference/parallel-default-rule-semantics.md)

## 2026-06-25 — Consecutive loss-streak is Progression/Profile domain state

- **Статус:** accepted
- **Контекст:** Sprint 52 / F-54 требует менять `primaryLabel` на «В мастерскую» при 2+ проигрышах на одном уровне, даже если `getNextWorkshopActionable()` возвращает null. Сейчас нет отслеживания consecutive losses — нужно новое persist-поле.
- **Решение:** `consecutiveLossesByLevel: Record<number, number>` (или эквивалент) — Progression/Profile domain state. Инкрементируется при проигрыше на уровне, сбрасывается при победе на нём. Persistится в `automate_rpg_roster_v1` (owner: Progression/Profile). `levelManager` читает его при построении post-battle flow и меняет `primaryLabel`/`nextStep` при 2+ loss-streak. `postBattleRewards.ts` (Rewards domain) и `postBattleOverlay.ts` (Presentation) НЕ владеют этим состоянием — только потребляют.
- **Инвариант:** loss-streak — Progression/Profile domain state, persistится в `automate_rpg_roster_v1`, не в Rewards/Presentation/Persistence-отдельно. Не вводит mandatory grind gate (decision-log 2026-06-22 «Chapter 1 main path is linear» остаётся в силе): меняет CTA hint, не блокирует main path.
- **Затронутые системы:** `src/core/roster.ts` или `src/core/levelManager.ts` (state owner), `src/core/levelManager.ts` (flow consumer), `src/core/postBattleRewards.ts` (view-model consumer, не owner), `docs/ARCHITECTURE.md` «Ростер персонажей», `docs/architecture/domain-map.md` Persistence/Progression sections.
- **Ссылки:** [balance-progression-gate](../design/active/balance-progression-gate.md) (F-54)

## 2026-06-24 — Domain map owns cross-system fact boundaries

- **Статус:** accepted
- **Контекст:** UI и gameplay уже несколько раз упирались в дублирование фактов: script editor controls, prep enemy cards, hotkey copy, reward summaries и будущая графика/локализация требуют единого owner-а. Без явной карты доменов новые механики будут продолжать прятать расчёты и тексты в экранах, где их сложно проверить до конкретного бага.
- **Решение:** `docs/architecture/domain-map.md` становится опорной картой доменов: Combat Runtime, Automation, Progression/Profile, Content Catalog, Graphics/Visual Assets, Text/Copy/Input Language, Planning/Preparation, Rewards/Post-Battle, Persistence и Presentation/View Models. Новые системные задачи сверяют owner fact и контракт до реализации.
- **Инвариант:** один игровой/визуальный/текстовый факт имеет одного владельца. UI не пересчитывает combat/progression/reward facts, не хранит hotkey literals как пользовательскую правду и не собирает повторяющиеся cards/controls локально, если есть или нужен shared contract.
- **Затронутые системы:** `docs/architecture/domain-map.md`, `docs/ARCHITECTURE.md`, future domain contracts/tests, UI/shared builders, localStorage registry, graphics gallery, text registry.
- **Ссылки:** [domain-map](domain-map.md), [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md), [graphics](../design/reference/graphics.md)

## 2026-06-24 — UI onboarding uses shared hotkey text and one prep editing surface

- **Статус:** accepted
- **Контекст:** Sprint 47 перенёс manual battle hotkeys на `Digit1…Digit5` для выбора героев и `KeyQ…KeyT` для skill slots, но follow-up плейтест нашёл stale player-facing copy (`Z/X`, `Q/W/E` tabs), неочевидный первый вход в script tab и продолжающееся дублирование right panel vs bottom editor.
- **Решение:** физический ввод остаётся во `src/core/inputSystem.ts`, а пользовательские подписи хоткеев и hint-copy берутся из общего hotkey text registry/helper. Prep `#battle-script-panel.planning-mode` перестаёт быть hero tactics/script preview surface: в нём остаются только prep actions и optional objectives; редактирование script/priority/rules живёт в bottom `#tab-script` через shared `scriptEditorControls`. First automation guided overlay использует существующий `roster.skillAutomationLessonSeen` как единственный durable completion flag.
- **Инвариант:** новые player-facing строки про хоткеи не хардкодят физические клавиши локально в `index.html`, `uiManager`, `arenaPrepScreen`, `nodeEditor` или E2E fixtures; они получают display labels из shared contract. Новые priority/rule controls и skill-ready/use-skill suggestions не реализуются в right panel or local UI; only shared editor/analyzer path. Не добавлять второй persistence flag/store для первого automation lesson.
- **Затронутые системы:** `src/core/inputSystem.ts`, future hotkey text helper, `src/ui/uiManager.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/nodeEditor.ts`, `src/ui/scriptEditorControls.ts`, `src/core/scriptRuleAnalyzer.ts`, `src/core/roster.ts`, `src/ui/combatLogPanel.ts`, E2E onboarding/layout tests.
- **Ссылки:** [post-sprint47-ui-onboarding-cleanup](../design/reference/post-sprint47-ui-onboarding-cleanup.md), [PT 2026-06-24 owner follow-up](../playtests/2026-06-24-owner-sprint47-followup.md)

## 2026-06-24 — Default script rules evaluate independently with one-action arbitration

- **Статус:** accepted
- **Контекст:** owner-плейтест 2026-06-24 подтвердил, что Sprint 46 UI-only framing недостаточен: игрок ожидает, что каждое `если -> то` проверяется независимо, а нижние карточки не становятся unreachable из-за верхней true-карточки. При этом боевой runtime уже построен вокруг одного действия героя за тик.
- **Решение:** новые scripts создаются как `version: 3`: все enabled action rules оцениваются каждый тик независимо, matched rules собираются в candidates, затем `scriptEngine` выбирает максимум один fired action по documented resolver rank и пишет arbitration/debug reasons. `version: 1` и `version: 2` остаются compat modes без silent behavior change; migration в v3 только через явный preview/action в редакторе.
- **Инвариант:** independent rules means "all conditions are evaluated and debugged", not "one hero executes multiple active actions per tick". `battleSystem` не получает action queue и не исполняет несколько `attack`/`use_skill` за тик одного героя. UI обязан показывать multiple matched candidates, selected target, fired action и rejected candidates/reasons.
- **Затронутые системы:** `src/core/scriptEngine.ts`, `src/core/scriptRuleAnalyzer.ts`, `src/core/ruleTemplates.ts`, `src/core/scriptLibrary.ts`, `src/core/replayRecorder.ts`, `src/core/replayPlayer.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/flowRenderer.ts`, `src/ui/nodeEditor.ts`, `src/ui/uiManager.ts`, script engine/analyzer/E2E tests.
- **Ссылки:** [parallel-default-rule-semantics](../design/reference/parallel-default-rule-semantics.md), [PT 2026-06-24 owner](../playtests/2026-06-24-owner-sprints43-46.md)

## 2026-06-22 — First-auto-win follows Sprint 43 manual-first L4 unlock flow

- **Статус:** superseded
- **Контекст:** Sprint 43 переносит automation unlock с L2 на ручную победу в L4. На карте Главы 1 есть два последовательных story-узла с `levelId=4` (`Крепость` и `Командир крепости`), поэтому первая авто-победа после unlock-а может произойти на том же `levelId=4`, а не на `AUTOMATION_UNLOCK_LEVEL_ID + 1`.
- **Решение:** `AUTOMATION_UNLOCK_LEVEL_ID = 4`; `shouldCelebrateFirstAutoWin` проверяет `levelId === AUTOMATION_UNLOCK_LEVEL_ID` плюс уже существующие условия `automationUnlocked`, `scriptRunning`, `wonWithoutInput`, `!skipped`, story mode и `!firstAutoWinShown`. Ручная победа на узле unlock-а не празднуется, потому что `scriptRunning === false`.
- **Инвариант:** first-auto-win celebration остаётся привязанной к unlock-flow, а не к "первой случайной поздней авто-победе". При изменении world-map level ids или момента unlock-а нужно обновлять `src/core/firstAutoWin.ts`, `src/core/levelManager.ts` и тесты вместе.
- **Затронутые системы:** `src/core/firstAutoWin.ts`, `src/core/levelManager.ts`, `src/core/roster.ts`, `src/tests/firstAutoWin.test.ts`, `src/tests/e2e/sprint27.spec.ts`, Chapter 1 smoke.
- **Ссылки:** [team-manual-control](../design/reference/team-manual-control.md)

## 2026-06-22 — Script rules stay one-action-per-tick; parallel is novice UI framing

- **Статус:** superseded
- **Контекст:** lorwok playtest показал, что игроки читают правила как независимые поведения и ловят ошибки, когда UI выглядит как последовательная программа. При этом текущий `scriptEngine` v2 уже имеет рабочую модель `targetPriorities -> first matching action rule`; новый движок multi-action-per-tick перед валидацией хука слишком рискованен.
- **Решение:** в Sprint 46 "параллельные правила" означают UI/mental model: action cards выглядят как независимые поведения, но execution semantics остаётся прежней — одно действие героя за тик, target priority выбирает цель, action-rule arbitration выбирает одно действие. Последовательные/legacy команды остаются advanced affordance и compatibility path, не основной путь новичка.
- **Инвариант:** не создавать второй script engine и не вводить multi-action-per-tick без отдельной future decision-log записи. UI обязан объяснять arbitration, если несколько action cards применимы одновременно.
- **Затронутые системы:** `src/core/scriptEngine.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/flowRenderer.ts`, `src/ui/arenaPrepScreen.ts`, script migration/tests.
- **Ссылки:** [guided-target-priorities-parallel-rules](../design/active/guided-target-priorities-parallel-rules.md), [target-priority-and-actions](../design/reference/target-priority-and-actions.md)

## 2026-06-22 — Editor diagnostics and autocomplete are a shared analyzer contract

- **Статус:** accepted
- **Контекст:** lorwok playtest показал, что неверно собранное правило воспринимается как баг навыка. В коде есть runtime fail reasons в `scriptEngine`, но нет pre-battle диагностики; если добавить проверки локально в `arenaPrepScreen`/`scriptEditorControls`, снова появятся дубли grammar logic.
- **Решение:** diagnostics/autocomplete принадлежат общему core/editor analyzer (`scriptRuleAnalyzer` или эквивалент). Analyzer использует script data и metadata skills/enemies, не зависит от DOM и не вызывает live ECS evaluation. UI-экраны только отображают `suggestions`/`warnings` и применяют выбранные suggestions через shared editor controls.
- **Инвариант:** новые rule diagnostics/autocomplete не реализуются локально в `arenaPrepScreen`, `preparationScreen`, `nodeEditor`, `flowRenderer` или `uiManager`; они проходят через shared analyzer + `scriptEditorControls`.
- **Затронутые системы:** будущий `src/core/scriptRuleAnalyzer.ts`, `src/core/scriptEngine.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/flowRenderer.ts`, analyzer unit tests.
- **Ссылки:** [guided-skill-automation](../design/reference/guided-skill-automation.md), [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md)

## 2026-06-22 — Chapter 1 main path is linear; arena is not a mandatory progression gate

- **Статус:** accepted
- **Контекст:** lorwok застрял на Крепости и воспринял арену как сайд-квест, а не intended progression. Для первых 10-15 минут валидации хука скрытый ранний гринд ломает ощущение честной линейной петли.
- **Решение:** до конца Главы 1 main path должен быть проходим без обязательного захода на арену. Арена до Главы 2 может существовать только как явно optional side quest. Крепость балансируется как main-path check после обязательных боёв/апгрейдов, а не как проверка скрытого гринда.
- **Инвариант:** новые gates Главы 1 не требуют арены/повторяемого гринда. `recommendedNextAction` может советовать side content, но не должен делать optional arena скрытым requirement.
- **Затронутые системы:** `src/core/levelManager.ts`, world-map availability, `src/ui/postBattleOverlay`, `src/ui/workshopScreen.ts`, Chapter 1 E2E.
- **Ссылки:** [chapter1-linear-progression-gate](../design/active/chapter1-linear-progression-gate.md), [PT 2026-06-22 lorwok](../playtests/2026-06-22-lorwok.md)

## 2026-06-22 — Skill tree recommendation is a hint; canUnlock is source of truth

- **Статус:** accepted
- **Контекст:** lorwok увидел ветки навыков как выбор билда, но не смог выбрать ветку "Природа" вместо recommended "Свет". Архитектурный риск — лечить это новой save schema, хотя core `canUnlock` должен оставаться источником доступности.
- **Решение:** skill tree UI может подсвечивать recommended node, но не блокирует другие доступные узлы. Кликабельность определяется `canUnlock`/skill-tree progression logic, а не recommended/actionable UI.
- **Инвариант:** recommended node — только hint. Если `canUnlock` возвращает доступность узла, UI обязан позволить вложить очко независимо от ветки. Не заводить второй источник правды для unlockability.
- **Затронутые системы:** `src/core/skillTree.ts`, `src/ui/workshopScreen.ts`, skill tree UI tests/E2E.
- **Ссылки:** [chapter1-linear-progression-gate](../design/active/chapter1-linear-progression-gate.md), [skill-tree](../design/reference/skill-tree.md)

## 2026-06-22 — Manual combat has one active battle entity selected by e.code-safe inputs

- **Статус:** accepted
- **Контекст:** lorwok смог выбрать неосновного героя, но ручные действия выглядели неполными: часть действий была доступна только главному герою. Игре нужно доказать, что ручной режим команды честно работает, прежде чем автоматизация станет желанным облегчением.
- **Решение:** в бою существует одна active manual entity. `InputSystem` владеет выбором active battle entity; `BattleSystem` только исполняет действие выбранной entity; `uiManager` отображает active hero и его слоты. Prep focus (`focusedCharId`) не является боевым selection. Быстрые переключатели героев используют `e.code` и не зависят от раскладки: `Digit1`…`Digit5` выбирают героев, `KeyQ`…`KeyT` запускают skill slots active hero.
- **Инвариант:** ручная атака и manual skill activation маршрутизируются через active battle entity для любого героя с поддержанным manual-slot contract. Новые хоткеи используют `e.code`, игнорируют `input/select/textarea`, не срабатывают с `Ctrl/Meta`, и не конфликтуют с `Space`/`Tab`. Интерфейсные `Q/W/E` hotkeys отключены, пока `KeyQ`…`KeyT` принадлежат manual skill slots.
- **Затронутые системы:** `src/core/inputSystem.ts`, `src/core/battleSystem.ts`, `src/ui/uiManager.ts`, `src/core/levelManager.ts`, `src/core/roster.ts`, E2E manual-control tests.
- **Ссылки:** [team-manual-control](../design/reference/team-manual-control.md), [PT 2026-06-22 lorwok](../playtests/2026-06-22-lorwok.md)

## 2026-06-22 — First-auto-win level gate superseded by unlock-flow dependent gate

- **Статус:** superseded
- **Контекст:** запись 2026-06-21 зафиксировала first-auto-win strictly on `AUTOMATION_UNLOCK_LEVEL_ID + 1` (на тот момент L3). Новые спринты 43-45 расширяют ручной режим на несколько уровней и могут перенести первый automation unlock позже.
- **Решение:** числовой invariant "L3" больше не является продуктовым законом для будущего скоупа. Сохраняется системное правило: first-auto-win celebration показывается только на первом story level, где автоматизация уже разблокирована и игрок может выиграть без ручного input. При переносе unlock dev обязан обновить `shouldCelebrateFirstAutoWin` и тесты под новый unlock-flow, а старый L3-only тест заменить.
- **Инвариант:** first-auto-win celebration привязана к unlock-flow, а не к случайному позднему auto-win. Нельзя чинить caller-патчем; правило остаётся в `src/core/firstAutoWin.ts` и покрывается unit tests.
- **Затронутые системы:** `src/core/firstAutoWin.ts`, `src/core/levelManager.ts`, `src/tests/firstAutoWin.test.ts`, manual-first/automation unlock flow.
- **Ссылки:** [team-manual-control](../design/reference/team-manual-control.md), [guided-skill-automation](../design/reference/guided-skill-automation.md)

## 2026-06-21 — First-auto-win celebration level gate invariant

- **Статус:** superseded
- **Контекст:** баг «плашка ты автоматизировал бой» показывалась на L6 (Глава 2) если геймер не видел её раньше на L3. Ломается 3-й раз: патч-level-fix в caller-е (levelManager) возвращал баг при последующих правках. Корень: `shouldCelebrateFirstAutoWin` (`src/core/firstAutoWin.ts`) не проверял `levelId` — условие `automationUnlocked && wonWithoutInput && scriptRunning && !firstAutoWinShown` срабатывало на первом авто-выигрыше ANY уровня.
- **Решение:** `shouldCelebrateFirstAutoWin` принимает `levelId` в context и явно проверяет `levelId === AUTOMATION_UNLOCK_LEVEL_ID + 1` (L3). Это уровень, на котором впервые возможна авто-победа: автоматизация разблокируется ручной победой на L2 (`AUTOMATION_UNLOCK_LEVEL_ID = 2`, на L2 старт без скрипта → авто-победы нет); на L3 старт скрипта уже разрешён. `levelManager.handleVictory` пробрасывает `levelId` в context. Документ: «L3 = AUTOMATION_UNLOCK_LEVEL_ID» — допустимо как собирательное имя, но численно `AUTOMATION_UNLOCK_LEVEL_ID = 2`, а `L3 = AUTOMATION_UNLOCK_LEVEL_ID + 1`. Не путать.
- **Инвариант:** плашка first-auto-win показывается ТОЛЬКО при `levelId === AUTOMATION_UNLOCK_LEVEL_ID + 1` (L3 story), никогда после (L4+) и никогда на L2 или ниже. `levelId` обязателен в `FirstAutoWinContext`. Юнит-тест `src/tests/firstAutoWin.test.ts` (L3 + !firstAutoWinShown → true; L6 → false) защищает инвариант. Не «чинить» патчем в caller-е — только правкой `shouldCelebrateFirstAutoWin`.
- **Затронутые системы:** `src/core/firstAutoWin.ts`, `src/core/levelManager.ts` (проброс `levelId`), `src/tests/firstAutoWin.test.ts`.
- **Ссылки:** [arena-prep-fixes-v4](../design/active/arena-prep-fixes-v4.md)

## 2026-06-21 — Text registry branch abandoned before Sprint 39

- **Статус:** abandoned
- **Контекст:** ветка/worktree `feat/sprints-33-34` содержала ранний text registry (`src/content/texts.ts`, `scripts/check-hardcoded-texts.mjs`, `lint:texts`) и альтернативное закрытие sprint 34. Текущая принятая линия уже прошла через `feat/sprints-33-37`, sprint 38 и architecture/process gate; прямое восстановление старой ветки откатывает новые editor/process изменения и конфликтует с принятыми Sprint 35-38.
- **Решение:** не мержить `feat/sprints-33-34` в текущую линию. Text registry/plain-language остаётся будущей задачей из roadmap/backlog и должен быть реализован заново поверх актуального UI/editor состояния.
- **Инвариант:** старые `done`-коммиты из непрошедшей интеграцию ветки не считаются принятыми; если их идея нужна продукту, она возвращается через новый design-doc/спринт, а не cherry-pick поверх разошедшейся архитектуры.
- **Затронутые системы:** git/worktree workflow, `docs/active-sprint.md`, `docs/backlog.md`, future text registry sprint.
- **Ссылки:** [docs/active-sprint.md](../active-sprint.md), [text-registry-and-plain-language](../design/backlog/text-registry-and-plain-language.md)

## 2026-06-21 — Arena-prep layout ownership split (business logic vs layout containers)

- **Статус:** accepted
- **Контекст:** после Sprint 40 `arenaPrepScreen` владел и бизнес-логикой prep (selectedIds, focusedCharId, inspector content), и layout-overlay (своя правая панель 390px + composition-grid). Это дублировало существующие DOM-узлы `index.html` (`#battle-script-panel` 220px, `#tab-party`), создавало визуальные наложения и блокировало resize. Sprint 41 разделил ответственность.
- **Решение:** `arenaPrepScreen` владеет бизнес-логикой prep (как у Pandemodel: selectedIds, focusedCharId, autoMode, inspector content, threat-card hover). `uiManager`+`index.html` владеют layout-контейнерами: `#battle-script-panel.planning-mode` (правая панель с drag-resize), `#tab-party` (состав отряда в planning-режиме через `fillPartyTabForPrep`). Будущие prep-экраны не создают свои overlay-панели, а используют существующие DOM-узлы.
- **Инвариант:** новые prep-layout-контейнеры не создаются в `arenaPrepScreen`/будущих prep-экранах как overlay; они переиспользуют `#battle-script-panel.planning-mode` и `#tab-party` через `uiManager`. Бизнес-логика prep остаётся в overlay-экране.
- **Затронутые системы:** `src/ui/arenaPrepScreen.ts`, `src/ui/uiManager.ts`, `index.html`, `src/core/playerSettings.ts` (новое persist-поле `prepRightPanelWidth`), E2E `arena-battle-prep.spec.ts`.
- **Ссылки:** [arena-prep-layout-v3](../design/reference/arena-prep-layout-v3.md), [arena-prep-shell-v2](../design/reference/arena-prep-shell-v2.md)

## 2026-06-21 — Arena-prep DOM attribute unification (data-prep-char primary)

- **Статус:** accepted
- **Контекст:** после Sprint 39 в `arenaPrepScreen` держались два параллельных атрибута для выбора героя — `data-arena-prep-char` и `data-prep-char`. E2E-селекторы расходились: одни тесты использовали `data-arena-prep-char`, другие `data-prep-char`, что затрудняло унификацию аренa-prep и sandbox-prep в будущем.
- **Решение:** `data-prep-char="<charId>"` — primary; `data-arena-prep-char` остаётся как alias на переходный период (до Sprint 41+). Новые E2E-тесты Sprint 40 (`arena-battle-prep.spec.ts`) используют `data-prep-char`. Новые атрибуты inspector/templates: `data-prep-inspector-mode="manual|auto"`, `data-prep-template="<templateId>"`, `data-prep-threat-mode="compact|scene"`, `data-prep-composition="true"`. Sprint 39 invariant (`data-priority-*`, `data-rule-*`, `data-script-mode`) не меняется.
- **Инвариант:** новые prep-контейнеры в `arenaPrepScreen` / `preparationScreen` / будущий sandbox-prep используют `data-prep-char` как primary; `data-arena-prep-char` можно снять только после миграции всех E2E-селекторов (отдельный tech-debt спринт).
- **Затронутые системы:** `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`, `src/tests/e2e/arena-battle-prep.spec.ts`, `src/tests/e2e/sprint25.spec.ts`, будущий `prep-model-unify`.
- **Ссылки:** [arena-prep-shell-v2](../design/reference/arena-prep-shell-v2.md), [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md)

## 2026-06-21 — Shared script editor DOM contract

- **Статус:** accepted
- **Контекст:** аудит кода нашёл четыре независимые реализации UI приоритетов/правил: arena prep, full preparation editor, node editor и battle flow/read-only view. Это блокирует быстрый dogfooding-polish, потому что любое новое условие, label или `data-*` нужно править в нескольких местах.
- **Решение:** UI строк приоритетов, condition/action controls, labels и стабильные DOM hooks редактора принадлежат shared UI-слою `src/ui/scriptEditorControls.ts` или его внутренним модулям. Экраны могут отличаться layout-ом, но не должны заново собирать grammar controls.
- **Инвариант:** новые priority/rule controls не добавляются локально в `arenaPrepScreen`, `preparationScreen`, `nodeEditor`, `flowRenderer` или `uiManager`; они проходят через shared editor UI contract и проверяются E2E/contract tests.
- **Затронутые системы:** `src/core/scriptEngine.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/preparationScreen.ts`, `src/ui/nodeEditor.ts`, `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts`, Playwright editor specs.
- **Ссылки:** [script-editor-shared-ui](../design/reference/script-editor-shared-ui.md), [codebase inventory 2026-06-21](../audits/codebase-inventory/2026-06-21.md)

## 2026-06-21 — Architect gate before development

- **Статус:** accepted
- **Контекст:** PM-скоупи и dev-реализации начали расходиться по архитектуре: text registry был сделан в старой ветке, но не попал в текущую линию; script editor UI получил несколько независимых реализаций.
- **Решение:** системные задачи получают статус `needs-architecture` до архитектурного плана. PM после формирования скоупа вызывает архитектора; tech-lead не запускает dev, пока gate не пройден.
- **Инвариант:** `ready` означает не только продуктовую готовность, но и архитектурный план для shared systems.
- **Затронутые системы:** `docs/agents/pm.md`, `docs/agents/architect.md`, `docs/agents/tech-lead.md`, `docs/agent-workflow.md`.
- **Ссылки:** [docs/agents/architect.md](../agents/architect.md)

## 2026-06-21 — Worktree reconciliation before new sprint work

- **Статус:** accepted
- **Контекст:** активные worktree содержат разные версии закрытых спринтов; `feat/sprints-33-34` содержит text registry, которого нет в текущей линии, а `main` содержит другой sprint 34.
- **Решение:** перед следующей разработкой нужно смержить или явно закрыть все активные worktree, сверив потерянные `done`-коммиты и design-docs.
- **Инвариант:** нельзя запускать новый tech-lead/dev спринт, пока есть активный worktree с `done`-работой, не принятой и не помеченной `abandoned`.
- **Затронутые системы:** git/worktree workflow, `docs/active-sprint.md`, `docs/completed-phases.md`, `docs/design/reference/`.
- **Ссылки:** [docs/active-sprint.md](../active-sprint.md)
