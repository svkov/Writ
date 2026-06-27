# Domain inventory

Этот документ фиксирует фактическое состояние доменов перед migration roadmap.
Он не назначает dev-задачи напрямую: задача inventory — показать, где сейчас
живут owner facts, какие контракты нужны первыми и где опасно чинить локально в
UI.

## Summary

**Актуализация после аудита 2026-06-27:** исходный inventory был создан как
pre-migration snapshot. К 2026-06-27 часть first extraction contracts уже
реализована: Text/Copy registry, EnemyViewModel, Combat trace/BattleSummary,
RewardSummaryViewModel, Storage registry, PrepViewModel, Visual catalog/gallery
and import-boundary enforcement. Таблица ниже теперь отделяет implemented
baseline от remaining debt.

| Domain | Current owner shape | Main duplication risk | First extraction contract |
|--------|---------------------|-----------------------|---------------------------|
| Combat Runtime | Strong runtime core with implemented trace/summary contracts | `battleSystem` still large; new modifiers can bypass trace if not tested | Implemented: `DamageCalculationTrace` and `BattleSummary`; remaining: keep new modifiers trace-backed |
| Automation | Stronger after v3 arbitration; shared analyzer exists | UI can still re-display/debug script state through local assumptions | `ScriptViewModel` for editor/debug surfaces |
| Progression / Profile | Roster, skill tree and equipment are mostly pure | `levelManager` still coordinates progression/result flow | Remaining: explicit narrow level/session slice, not broad refactor |
| Content Catalog | Enemy display facts have an implemented view-model; level catalog still concentrated in `levelManager` | Level/session work can still couple content to flow | Implemented: `EnemyViewModel` / `EncounterViewModel`; remaining: level catalog/session split |
| Graphics / Visual Assets | Visual catalog and gallery are implemented | Future art changes can bypass catalog if not guarded | Implemented: `VisualAssetDefinition` catalog and gallery inventory |
| Text / Copy / Input Language | Text registry and enforce scanner exist | Report-mode still finds active-looking literals; technical ids can leak as visible fallback text | Implemented: `TextId`/`text()`/`textf` registry; remaining: report scope + id leakage cleanup |
| Planning / Preparation | `PrepViewModel` exists; deprecated prep remains large | Deprecated `preparationScreen` can keep acting as second behavior path | Implemented: `PrepViewModel`; remaining: direct import guardrail/removal path |
| Rewards / Post-Battle | Reward plan/result/summary view-model implemented | `levelManager` still orchestrates application/session flow | Implemented: `RewardSummaryViewModel`; remaining: narrow orchestration cleanup |
| Persistence | Storage registry exists | E2E can still seed raw/stale key names | Implemented: storage registry; remaining: E2E helper migration |
| Presentation / View Models | UI owns DOM/Pixi composition | Screens assemble repeated cards/facts locally | Shared view-model builders and boundary guardrail report |
| Application Shell / Flow | Shell adapters and import-boundary enforcement are implemented | Flow flags can become hidden owners of progression/prep state | Implemented: shell callbacks/import-boundary; remaining: selected session payload cleanup |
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
| Implemented / remaining | `DamageCalculationTrace` and `BattleSummary` are implemented; remaining work is to keep new modifiers trace-backed and avoid a second combat result payload |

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
| Implemented / remaining | Reward application/result summary is explicit; remaining work is a narrow progression/session orchestration slice inside `levelManager`, with characterization first |

### Content Catalog

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/levelManager.ts`, `src/core/worldMap.ts`, content-like reference docs |
| Owner facts | Level definitions, enemy archetypes, encounter setup, objectives, reward tables, world nodes |
| Public contracts today | `getLevelInfo`, `getLevelEnemyCards`, `getEnemyCardForEntity`, world-map node APIs |
| Duplicate facts | Enemy name/role/tactics/weakness/summary are reused by world-map preview, prep cards, hover inspect and future replay surfaces |
| High-risk callers | `worldMapScreen`, `arenaPrepScreen`, `prepSharedControls`, deprecated `preparationScreen`, `nodeEditor`, battle target UI |
| Implemented / remaining | `EnemyViewModel` / `EncounterViewModel` builders and golden fixtures are implemented; remaining work is level catalog/session cleanup, not another enemy card builder |

### Graphics / Visual Assets

| Field | Inventory |
|-------|-----------|
| Current files | `src/render/characterRenderer.ts`, `src/render/renderSystem.ts`, `src/render/statusVisuals.ts`, `src/render/characterAnimation.ts`, `src/ui/heroPortraits.ts`, `src/ui/characterPreview.ts` |
| Owner facts | Procedural character recipes, portraits, battle poses, status/VFX mappings, animation states |
| Public contracts today | `charKind`, renderer constructors, portrait presets, animation helpers |
| Duplicate facts | `charKind` in content plus switch cases in renderer are effectively the catalog; art review requires gameplay setup |
| High-risk callers | `levelManager`, title screen, prep preview, battle renderer, future asset viewer |
| Implemented / remaining | `VisualAssetDefinition` catalog and gallery are implemented; remaining work is to keep future art additions catalog-backed |

### Text / Copy / Input Language

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/inputSystem.ts`, `src/core/hotkeys.ts`, many `src/ui/*` screens, parts of `src/core/levelManager.ts`, old reference docs |
| Owner facts | Physical input routing is centralized; player-facing action labels and general copy are not fully centralized |
| Public contracts today | `HERO_SELECT_HOTKEYS`, `SKILL_SLOT_HOTKEYS`, hotkey label helpers |
| Duplicate facts | Stale literals like old skill/manual controls can live in screens or planning docs; runtime ids like `charId`/`skillId` can leak into visible labels when display lookup falls back |
| High-risk callers | `main.ts`, `uiManager`, `arenaPrepScreen`, deprecated `preparationScreen`, title/prep/battle hints, docs used as future input |
| Implemented / remaining | Text/Copy registry, hotkey helpers, report scanner and enforce scanner are implemented; remaining work is report-scope triage, narrow enforce expansion and display-adapter/id-leakage cleanup |

### Planning / Preparation

| Field | Inventory |
|-------|-----------|
| Current files | `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`, `src/ui/uiManager.ts`, deprecated `src/ui/preparationScreen.ts`, parts of `src/main.ts` |
| Owner facts | Prep session state, party selection, focused hero, auto/manual mode, automation lesson state, workshop return context |
| Public contracts today | `ArenaPrepOptions`, `PrepResult`, shared controls and DOM contracts |
| Duplicate facts | Production prep and deprecated prep both know about scripts, enemy cards, objectives, copy and selected/focused state |
| High-risk callers | `main.ts`, `uiManager`, `nodeEditor`, `scriptEditorControls`, world-map to battle transition |
| Implemented / remaining | `PrepViewModel` is implemented for production prep; remaining work is deprecated prep direct-import guardrail and E2E migration/removal path |

### Rewards / Post-Battle

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/postBattleRewards.ts`, parts of `src/core/levelManager.ts`, `src/ui/postBattleOverlay.ts`, `src/ui/lootScreen.ts`, `src/ui/levelUpScreen.ts`, result/replay screens |
| Owner facts | Reward plan, XP/essence/loot choice, auto-grant, objective bonuses, level-up/unlock summary |
| Public contracts today | Post-battle reward helpers and result callbacks from `levelManager` |
| Duplicate facts | Overlay/result screens can display reward facts that are assembled separately from application logic |
| High-risk callers | `levelManager`, post-battle overlay, loot screen, level-up screen, workshop transition |
| Implemented / remaining | `PostBattleRewardPlan` -> `RewardApplicationResult` -> `RewardSummaryViewModel` is implemented; remaining work is only orchestration cleanup around `levelManager` |

### Persistence

| Field | Inventory |
|-------|-----------|
| Current files | `src/core/roster.ts`, `src/core/worldMap.ts`, `src/core/scriptLibrary.ts`, `src/core/playerSettings.ts`, `src/core/endlessModeManager.ts`, `src/analytics/track.ts`, `src/ui/tooltipSystem.ts`, E2E seed helpers |
| Owner facts | Storage keys, save payloads, corrupt-save fallback, reset behavior, analytics buffer/no-track flags |
| Public contracts today | Module-local `STORAGE_KEY` constants and owner-specific load/save/reset methods |
| Duplicate facts | E2E specs seed string keys directly; reset and debug flows have no registry to prove completeness |
| High-risk callers | Title reset, E2E helpers/specs, analytics tracker, tooltip reset, future import/export/debug dump |
| Implemented / remaining | Storage registry/report and owner constants are implemented; remaining work is E2E seed/helper migration and legacy key cleanup |

### Presentation / View Models

| Field | Inventory |
|-------|-----------|
| Current files | `src/ui/*`, `src/render/renderSystem.ts`, parts of `src/main.ts` |
| Owner facts | DOM/Pixi composition, stable selectors, layout state, user callbacks, screen lifecycle |
| Public contracts today | DOM `data-*` selectors, screen functions/classes, shared editor/prep controls |
| Duplicate facts | Cards and panels combine text/content/progression/combat facts locally; E2E can protect layout accident instead of domain contract |
| High-risk callers | All screens, especially `uiManager`, `nodeEditor`, `worldMapScreen`, `arenaPrepScreen`, post-battle overlays |
| Implemented / remaining | Multiple shared view-model builders and import-boundary enforcement exist; remaining work is per-slice guardrails for deprecated prep and text/storage reports |

### Application Shell / Flow

| Field | Inventory |
|-------|-----------|
| Current files | `src/main.ts`, parts of `src/ui/uiManager.ts`, title/world/prep/workshop/replay screen callbacks |
| Owner facts | Screen transitions, pending battle/prep/workshop state, dev/test loaders, analytics flow hooks |
| Public contracts today | Callback wiring between screens, global test helpers, route-like in-app transitions |
| Duplicate facts | Transition flags can become hidden state owners for prep/progression if contracts stay implicit |
| High-risk callers | Every screen transition and E2E direct loader |
| Implemented / remaining | Shell callbacks and import-boundary enforcement are implemented; remaining work is a selected level/session payload cleanup, not a broad routing rewrite |

### Analytics / Feedback

| Field | Inventory |
|-------|-----------|
| Current files | `src/analytics/track.ts`, `src/analytics/funnelHooks.ts`, `src/ui/feedbackButton.ts`, E2E no-track helpers |
| Owner facts | Anonymous id, event buffer, no-track test mode, feedback delivery status |
| Public contracts today | `analyticsTracker`, funnel hook helpers, `__noTrack` localStorage key |
| Duplicate facts | Future domain events may be mistaken for analytics payloads if the event boundary is implicit |
| High-risk callers | `main.ts`, feedback UI, E2E helpers, future domain event bus |
| Implemented / remaining | Tracker stays isolated; define domain-event to analytics-event mapping only when a real domain event bus appears |

## UI duplicate registry

| Duplicate class | Current evidence | Target owner | Nearest contract |
|-----------------|------------------|--------------|------------------|
| Enemy names, roles, tactics, weaknesses, previews | `EnemyViewModel` now feeds map/prep/hover paths; deprecated prep remains a compatibility risk | Content Catalog | `EnemyViewModel` / `EncounterViewModel` |
| Reward summaries, loot, level-up/unlock wording | Reward view-model exists; `levelManager` still orchestrates the result/session path | Rewards / Post-Battle | `RewardSummaryViewModel` |
| Script diagnostics, arbitration, debug display | `scriptEngine` owns debug, while `nodeEditor`, `flowRenderer`, `uiManager` render related state | Automation | `ScriptViewModel` |
| Hotkey/action copy, general player-facing copy and id leakage | Text registry/enforce exists, but report-mode still finds active-looking literals; `uiManager.renderActiveHeroIndicator` can fall back to `charId` such as `archer` | Text / Copy / Input Language + Content Catalog | `TextId` + `actionId` + display-name adapter |
| Visual ids, portraits, render recipes | Visual catalog/gallery exist; future additions must stay catalog-backed | Graphics / Visual Assets | `VisualAssetDefinition` |
| localStorage keys/reset behavior | Storage registry exists, but E2E still has raw/stale seed literals | Persistence | Storage registry entry |

## Hidden-logic risk registry

| Risk | Current evidence | Target owner | Nearest contract |
|------|------------------|--------------|------------------|
| Damage/heal/status modifiers without trace | Trace contract exists; risk is new modifiers bypassing it | Combat Runtime | `DamageCalculationTrace` |
| Progression/unlock flags | Roster owns flags, but `levelManager` coordinates unlock/reward/result flow | Progression / Profile | `UnlockResult` / `ProgressionEvent` |
| Reward application vs reward display | Reward pipeline exists; risk is future result/session code bypassing it in `levelManager` | Rewards / Post-Battle | `PostBattleRewardPlan` pipeline |
| Script v1/v2/v3 compatibility | v3 is accepted, v1/v2 are intentional compat paths | Automation | Versioned `CharacterScript` migration preview |
| Replay/endless/sandbox bypasses | These modes use separate entrypoints around the main story flow | Application Shell + Combat Runtime | Explicit scenario payloads and smoke tests |
| Storage reset/migration | Registry exists; tests can still seed keys directly instead of using helpers/constants | Persistence | Storage registry completeness report |

## Follow-up order after 2026-06-27 audit

1. Text/Copy report scope and id leakage cleanup: triage
   `domain:text-copy-report`, add owner notes, expand enforce only where noise
   is understood, and replace visible `charId`/`skillId`/status id fallbacks
   with display adapters.
2. Storage E2E helper migration: remove raw/stale localStorage seeds behind
   registry-backed helpers/constants.
3. Deprecated prep import guardrail: stop new `showPreparationScreen` imports
   and migrate existing specs to production/shared contracts.
4. Level/session orchestration slice: choose one `levelManager` boundary,
   add characterization first and avoid broad refactor.
