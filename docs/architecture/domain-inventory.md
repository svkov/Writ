# Domain inventory

Этот документ фиксирует фактическое состояние доменов перед migration roadmap.
Он не назначает dev-задачи напрямую: задача inventory — показать, где сейчас
живут owner facts, какие контракты нужны первыми и где опасно чинить локально в
UI.

## Summary

| Domain | Current owner shape | Main duplication risk | First extraction contract |
|--------|---------------------|-----------------------|---------------------------|
| Combat Runtime | Strong runtime core, but damage/heal/status paths are opaque | Hidden calculations diverge across attack paths | `DamageCalculationTrace` and `BattleSummary` event contract |
| Automation | Stronger after v3 arbitration; shared analyzer exists | UI can still re-display/debug script state through local assumptions | `ScriptViewModel` for editor/debug surfaces |
| Progression / Profile | Roster, skill tree and equipment are mostly pure | `levelManager` still applies/unlocks/rewards near content and UI routing | `PlayerProfileSnapshot` plus explicit reward application command |
| Content Catalog | Level/enemy/objective facts mostly live in `levelManager` | Enemy facts are rendered in prep, map, combat hover and replay paths | `EnemyViewModel` / `EncounterViewModel` builder |
| Graphics / Visual Assets | Procedural renderer owns drawing but not catalog inventory | `charKind` and renderer switch are the catalog by accident | `VisualAssetDefinition` catalog and gallery inventory |
| Text / Copy / Input Language | Hotkey helper exists, but general text registry does not | Hotkey/action copy and old control names can reappear in screens/docs | `textToken` + `actionId` substitution contract |
| Planning / Preparation | Production arena prep improved; deprecated prep remains large | Prep state, enemy cards and script controls can fork between paths | `PrepViewModel` assembled from profile/content/automation contracts |
| Rewards / Post-Battle | Pure reward helpers exist; result payload is still assembled in flow | UI can drift from reward application and level-up/unlock summary | `RewardSummaryViewModel` from `PostBattleRewardPlan` |
| Persistence | Each module owns its own key | Reset/migration/debug flows can miss keys and E2E can seed stale names | Storage registry with owner/version/reset policy |
| Presentation / View Models | UI owns DOM/Pixi composition | Screens assemble repeated cards/facts locally | Shared view-model builders and boundary guardrail report |
| Application Shell / Flow | `main.ts` coordinates screens and transitions | Flow flags can become hidden owners of progression/prep state | Screen adapter interfaces and explicit transition payloads |
| Analytics / Feedback | Tracker is isolated and testable | Future domain events could be confused with analytics events | Domain-event to analytics-event mapping contract |

## Domain details

### Combat Runtime

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/battleSystem.ts`, `src/core/combatStats.ts`, `src/core/components.ts`, `src/core/replayRecorder.ts`, `src/core/replayPlayer.ts` |
| Owner facts | HP, cooldowns, targets, status effects, skill/basic execution, deaths, battle result flags, combat stats |
| Public contracts today | ECS state, battle events, combat stats helpers, replay events |
| Duplicate facts | Damage formula steps are repeated in several paths; battle result data is consumed by rewards/UI without a single explainable summary |
| High-risk callers | `levelManager`, `uiManager`, `postBattleOverlay`, replay/result screens, future rewards domain |
| Proposed first extraction | Add a pure calculation trace for damage/heal/status modifier paths, then expose `BattleSummary` as the single downstream payload |

### Automation

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/scriptEngine.ts`, `src/core/scriptRuleAnalyzer.ts`, `src/core/ruleTemplates.ts`, `src/core/scriptLibrary.ts`, `src/ui/scriptEditorControls.ts`, `src/ui/nodeEditor.ts`, `src/ui/flowRenderer.ts` |
| Owner facts | Script grammar, target priorities, rule matching, v1/v2 compat, v3 arbitration, runtime diagnostics |
| Public contracts today | `CharacterScript`, `ScriptAction`, analyzer warnings/suggestions, `getLastEvaluationDebug` |
| Duplicate facts | Editor/debug display can still infer script state locally; replay and editor render related script views separately |
| High-risk callers | `nodeEditor`, `uiManager`, `arenaPrepScreen`, deprecated `preparationScreen`, replay screen |
| Proposed first extraction | Introduce `ScriptViewModel` for editor/debug/replay display while keeping `scriptEngine` as the only runtime evaluator |

### Progression / Profile

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/roster.ts`, `src/core/skillTree.ts`, `src/core/equipment.ts`, parts of `src/core/levelManager.ts` |
| Owner facts | Hero roster, XP, skill points, unlocked skills, inventory, essence, automation/tutorial flags, reset payload |
| Public contracts today | Roster save/load APIs, skill/equipment helpers, progression helpers in `levelManager` |
| Duplicate facts | Reward application and unlock summaries sit near content and UI routing, so profile changes can leak into result presentation |
| High-risk callers | `levelManager`, workshop/equipment/skill-tree screens, post-battle overlays, E2E seeded saves |
| Proposed first extraction | Make reward application a command against `PlayerProfileSnapshot`, returning explicit `ProgressionEvent` / `UnlockResult` |

### Content Catalog

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/levelManager.ts`, `src/core/worldMap.ts`, content-like reference docs |
| Owner facts | Level definitions, enemy archetypes, encounter setup, objectives, reward tables, world nodes |
| Public contracts today | `getLevelInfo`, `getLevelEnemyCards`, `getEnemyCardForEntity`, world-map node APIs |
| Duplicate facts | Enemy name/role/tactics/weakness/summary are reused by world-map preview, prep cards, hover inspect and future replay surfaces |
| High-risk callers | `worldMapScreen`, `arenaPrepScreen`, `prepSharedControls`, deprecated `preparationScreen`, `nodeEditor`, battle target UI |
| Proposed first extraction | Extract `EnemyViewModel` and `EncounterViewModel` builders from `levelManager`, backed by golden fixtures for L2, L4 duplicates and Chapter 2 boss |

### Graphics / Visual Assets

| Field | Inventory |
|-------|-----------|
| Current files | `src/render/characterRenderer.ts`, `src/render/renderSystem.ts`, `src/render/statusVisuals.ts`, `src/render/characterAnimation.ts`, `src/ui/heroPortraits.ts`, `src/ui/characterPreview.ts` |
| Owner facts | Procedural character recipes, portraits, battle poses, status/VFX mappings, animation states |
| Public contracts today | `charKind`, renderer constructors, portrait presets, animation helpers |
| Duplicate facts | `charKind` in content plus switch cases in renderer are effectively the catalog; art review requires gameplay setup |
| High-risk callers | `levelManager`, title screen, prep preview, battle renderer, future asset viewer |
| Proposed first extraction | Add a `VisualAssetDefinition` catalog consumed by existing renderer, then add gallery smoke coverage before bulk art work |

### Text / Copy / Input Language

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/inputSystem.ts`, `src/core/hotkeys.ts`, many `src/ui/*` screens, parts of `src/core/levelManager.ts`, old reference docs |
| Owner facts | Physical input routing is centralized; player-facing action labels and general copy are not fully centralized |
| Public contracts today | `HERO_SELECT_HOTKEYS`, `SKILL_SLOT_HOTKEYS`, hotkey label helpers |
| Duplicate facts | Stale literals like old skill/manual controls can live in screens or planning docs and survive keybinding changes |
| High-risk callers | `main.ts`, `uiManager`, `arenaPrepScreen`, deprecated `preparationScreen`, title/prep/battle hints, docs used as future input |
| Proposed first extraction | Add hardcoded hotkey/action copy scanner, then route repeatable player-facing strings through `textToken` + `actionId` substitution |

### Planning / Preparation

| Field | Inventory |
|-------|-----------|
| Current files | `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`, `src/ui/uiManager.ts`, deprecated `src/ui/preparationScreen.ts`, parts of `src/main.ts` |
| Owner facts | Prep session state, party selection, focused hero, auto/manual mode, automation lesson state, workshop return context |
| Public contracts today | `ArenaPrepOptions`, `PrepResult`, shared controls and DOM contracts |
| Duplicate facts | Production prep and deprecated prep both know about scripts, enemy cards, objectives, copy and selected/focused state |
| High-risk callers | `main.ts`, `uiManager`, `nodeEditor`, `scriptEditorControls`, world-map to battle transition |
| Proposed first extraction | Build `PrepViewModel` from profile/content/automation snapshots; decide whether deprecated prep is retired or kept as explicit compatibility surface |

### Rewards / Post-Battle

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/postBattleRewards.ts`, parts of `src/core/levelManager.ts`, `src/ui/postBattleOverlay.ts`, `src/ui/lootScreen.ts`, `src/ui/levelUpScreen.ts`, result/replay screens |
| Owner facts | Reward plan, XP/essence/loot choice, auto-grant, objective bonuses, level-up/unlock summary |
| Public contracts today | Post-battle reward helpers and result callbacks from `levelManager` |
| Duplicate facts | Overlay/result screens can display reward facts that are assembled separately from application logic |
| High-risk callers | `levelManager`, post-battle overlay, loot screen, level-up screen, workshop transition |
| Proposed first extraction | Introduce `PostBattleRewardPlan` -> `RewardApplicationResult` -> `RewardSummaryViewModel` as one pipeline |

### Persistence

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/roster.ts`, `src/core/worldMap.ts`, `src/core/scriptLibrary.ts`, `src/core/playerSettings.ts`, `src/core/endlessModeManager.ts`, `src/analytics/track.ts`, `src/ui/tooltipSystem.ts`, E2E seed helpers |
| Owner facts | Storage keys, save payloads, corrupt-save fallback, reset behavior, analytics buffer/no-track flags |
| Public contracts today | Module-local `STORAGE_KEY` constants and owner-specific load/save/reset methods |
| Duplicate facts | E2E specs seed string keys directly; reset and debug flows have no registry to prove completeness |
| High-risk callers | Title reset, E2E helpers/specs, analytics tracker, tooltip reset, future import/export/debug dump |
| Proposed first extraction | Add storage registry report first, then migrate modules to register owner/version/reset/migration metadata without changing payloads |

### Presentation / View Models

| Field | Inventory |
|-------|-----------|
| Current files | `src/ui/*`, `src/render/renderSystem.ts`, parts of `src/main.ts` |
| Owner facts | DOM/Pixi composition, stable selectors, layout state, user callbacks, screen lifecycle |
| Public contracts today | DOM `data-*` selectors, screen functions/classes, shared editor/prep controls |
| Duplicate facts | Cards and panels combine text/content/progression/combat facts locally; E2E can protect layout accident instead of domain contract |
| High-risk callers | All screens, especially `uiManager`, `nodeEditor`, `worldMapScreen`, `arenaPrepScreen`, post-battle overlays |
| Proposed first extraction | Add shared view-model builders per domain slice and an informational import-boundary report before enforcing boundaries |

### Application Shell / Flow

| Field | Inventory |
|-------|-----------|
| Current files | `src/main.ts`, parts of `src/ui/uiManager.ts`, title/world/prep/workshop/replay screen callbacks |
| Owner facts | Screen transitions, pending battle/prep/workshop state, dev/test loaders, analytics flow hooks |
| Public contracts today | Callback wiring between screens, global test helpers, route-like in-app transitions |
| Duplicate facts | Transition flags can become hidden state owners for prep/progression if contracts stay implicit |
| High-risk callers | Every screen transition and E2E direct loader |
| Proposed first extraction | Defer broad shell extraction; first add explicit transition payload types while other slices reduce `levelManager`/UI coupling |

### Analytics / Feedback

| Field | Inventory |
|-------|-----------|
| Current files | `src/analytics/track.ts`, `src/analytics/funnelHooks.ts`, `src/ui/feedbackButton.ts`, E2E no-track helpers |
| Owner facts | Anonymous id, event buffer, no-track test mode, feedback delivery status |
| Public contracts today | `analyticsTracker`, funnel hook helpers, `__noTrack` localStorage key |
| Duplicate facts | Future domain events may be mistaken for analytics payloads if the event boundary is implicit |
| High-risk callers | `main.ts`, feedback UI, E2E helpers, future domain event bus |
| Proposed first extraction | Keep tracker isolated; define mapping from domain events to analytics events when domain event bus appears |

## UI duplicate registry

| Duplicate class | Current evidence | Target owner | Nearest contract |
|-----------------|------------------|--------------|------------------|
| Enemy names, roles, tactics, weaknesses, previews | `levelManager` builders feed `worldMapScreen`, `arenaPrepScreen`, `prepSharedControls`, deprecated `preparationScreen` | Content Catalog | `EnemyViewModel` / `EncounterViewModel` |
| Reward summaries, loot, level-up/unlock wording | `postBattleRewards` is pure, but `levelManager` and overlays still assemble result presentation | Rewards / Post-Battle | `RewardSummaryViewModel` |
| Script diagnostics, arbitration, debug display | `scriptEngine` owns debug, while `nodeEditor`, `flowRenderer`, `uiManager` render related state | Automation | `ScriptViewModel` |
| Hotkey/action copy | `inputSystem`/`hotkeys` own current labels, but user-facing copy still exists across UI and old docs | Text / Copy / Input Language | `textToken` + `actionId` |
| Visual ids, portraits, render recipes | `charKind` and renderer switch act as an implicit catalog | Graphics / Visual Assets | `VisualAssetDefinition` |
| localStorage keys/reset behavior | Module-local keys plus direct E2E seeding | Persistence | Storage registry entry |

## Hidden-logic risk registry

| Risk | Current evidence | Target owner | Nearest contract |
|------|------------------|--------------|------------------|
| Damage/heal/status modifiers without trace | `battleSystem` repeats defense/modifier/cap/shield style paths | Combat Runtime | `DamageCalculationTrace` |
| Progression/unlock flags | Roster owns flags, but `levelManager` coordinates unlock/reward/result flow | Progression / Profile | `UnlockResult` / `ProgressionEvent` |
| Reward application vs reward display | Reward helpers and UI payload assembly are split | Rewards / Post-Battle | `PostBattleRewardPlan` pipeline |
| Script v1/v2/v3 compatibility | v3 is accepted, v1/v2 are intentional compat paths | Automation | Versioned `CharacterScript` migration preview |
| Replay/endless/sandbox bypasses | These modes use separate entrypoints around the main story flow | Application Shell + Combat Runtime | Explicit scenario payloads and smoke tests |
| Storage reset/migration | Keys are owner-local and test-seeded directly | Persistence | Storage registry completeness report |

## First extraction order implied by inventory

1. Text/Input scanner and token contract: low blast radius, immediately protects
   a known stale-copy class.
2. Content enemy view-model: reduces duplicated UI facts and constrains
   `levelManager` before larger extraction.
3. Graphics catalog + gallery: enables independent art-agent work without
   gameplay setup.
4. Combat trace: attacks hidden logic bugs, but should be unit-first and narrow.
5. Persistence registry: start read-only/report-only before changing save code.
6. Rewards view-model: do after battle summary/reward pipeline has clearer
   inputs, unless a reward bug forces it earlier.
7. Application shell adapters: defer until smaller owner contracts exist.
