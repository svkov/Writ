# Domain migration roadmap

Roadmap переводит test matrix и inventory в последовательность development
slices. После аудита 2026-06-27 это reference-док: большая часть slices A-K уже
закрыта, а remaining work вынесен в audit follow-up спринты 58-61 в
[`active-sprint.md`](../active-sprint.md).

## Status after 2026-06-27 audit

| Slice | Status | Current source of truth |
|-------|--------|-------------------------|
| A. Characterization and guardrail baseline | done | [domain-test-baseline](../design/reference/domain-test-baseline.md), process guardrails |
| B. Text / Copy / Input Language | done + follow-up | [text-input-domain](../design/reference/text-input-domain.md), [text-copy-domain-registry](../design/reference/text-copy-domain-registry.md), Sprint 58 |
| C. Content enemy view-model | done | [content-enemy-view-model](../design/reference/content-enemy-view-model.md) |
| D. Graphics catalog + gallery | done | [graphics-visual-catalog-gallery](../design/reference/graphics-visual-catalog-gallery.md) |
| E. Combat trace | done | [combat-trace-battle-summary](../design/reference/combat-trace-battle-summary.md) |
| F. BattleSummary contract | done | [battle-summary-contract](../design/reference/battle-summary-contract.md) |
| G. Rewards / Post-Battle view-model | done | [rewards-postbattle-view-model](../design/reference/rewards-postbattle-view-model.md) |
| H. Persistence registry | done + follow-up | [persistence-registry](../design/reference/persistence-registry.md), Sprint 59 |
| I. Planning / Preparation view-model | done + follow-up | [prep-view-model](../design/reference/prep-view-model.md), Sprint 60 |
| J. Application shell adapters | done | [application-shell-adapters](../design/reference/application-shell-adapters.md) |
| K. Import-boundary enforcement | done | [presentation-view-model-guardrails](../design/reference/presentation-view-model-guardrails.md) |

Remaining code cleanup is not a continuation of all A-K slices. It is a narrow
audit follow-up queue: Text/Copy report scope + id leakage, storage E2E helpers,
deprecated prep guardrail and one selected level/session orchestration slice.

## Migration principles

- Каждый slice оставляет игру playable и проверяемой.
- Каждый slice уменьшает один конкретный класс дублирования или скрытой логики.
- Сначала добавляется characterization/contract, затем перенос owner-а, затем
  удаляется или адаптируется старый путь.
- `levelManager`, `battleSystem`, `uiManager`, `nodeEditor`,
  `scriptEditorControls`, `arenaPrepScreen` и deprecated `preparationScreen`
  не должны правиться конкурентно разными агентами без явной очередности.
- Смена доменного контракта обновляет test matrix, design-doc slice и, если
  появился долгоживущий инвариант, decision-log.

## Historical estimate

| Package | Sprints | Goal |
|---------|---------|------|
| First useful package | done | Characterization guardrails, Text/Input contract, Content enemy view-model |
| Visual/content independence | done | Graphics catalog + gallery and art-agent review loop |
| Hidden logic explainability | done | Combat trace and BattleSummary contract |
| Persistence/rewards cleanup | done + follow-up | Storage registry and RewardSummaryViewModel; E2E storage helper migration remains |
| Shell/prep boundary cleanup | done + follow-up | PrepViewModel, application-shell adapters, import-boundary enforcement; deprecated prep import cleanup remains |

Если по ходу найдутся реальные bugs, их можно чинить внутри того же slice только
через regression test, который описывает текущий или явно новый expected behavior.

## Dependency map

```mermaid
flowchart TD
  A["A. Characterization and guardrail baseline"]
  B["B. Text / Copy / Input Language"]
  C["C. Content enemy view-model"]
  D["D. Graphics catalog + gallery"]
  E["E. Combat trace"]
  F["F. BattleSummary contract"]
  G["G. Rewards / Post-Battle view-model"]
  H["H. Persistence registry"]
  I["I. Planning / Preparation view-model"]
  J["J. Application shell adapters"]
  K["K. Import-boundary enforcement"]

  A --> B
  A --> C
  A --> D
  A --> E
  A --> H
  C --> I
  C --> G
  E --> F
  F --> G
  H --> J
  I --> J
  J --> K
```

## Slice plan

### A. Characterization and guardrail baseline — done

| Field | Plan |
|-------|------|
| Goal and owner | Create first machine-checkable guardrails before moving facts. Owner: Architecture/QA support, then relevant domains. |
| Touched files | `scripts/*`, `package.json`, `src/tests/*`, `docs/architecture/domain-migration-test-matrix.md`, `docs/active-sprint.md` |
| Dependencies | Current planning gate docs. |
| Parallelizable | Can split by guardrail if scripts do not touch the same package scripts. |
| Must not do | Do not refactor production domain code in this slice except tiny exports needed for tests. |
| Deletion criteria | None; this slice adds safety net only. |
| Verification | `npm test`, new guardrail commands, `npm run lint:process`, targeted E2E smoke if a helper changes. |
| Size | M, 1 sprint. |

First guardrails:

- hardcoded hotkey/action copy scanner with allowlist;
- storage registry report in read-only mode;
- import-boundary report for `core -> ui`, initially informational;
- golden fixtures for enemy cards and reward summary candidates where contracts
  already exist.

### B. Text / Copy / Input Language — done, follow-up Sprint 58

| Field | Plan |
|-------|------|
| Goal and owner | Move repeatable player-facing control/action strings behind token/action-id contract. Owner: Text / Copy / Input Language. |
| Touched files | `src/core/hotkeys.ts`, `src/core/inputSystem.ts`, `src/ui/uiManager.ts`, `src/ui/arenaPrepScreen.ts`, `src/main.ts`, deprecated `src/ui/preparationScreen.ts`, docs allowlist |
| Dependencies | Slice A hardcoded scanner. |
| Parallelizable | Can run parallel with Graphics only if `uiManager` is not touched by both. |
| Must not do | Do not attempt full localization or rename every string in the game. Do not change physical input routing. |
| Deletion criteria | No production user-facing hotkey/control literals outside approved registry/helpers. |
| Verification | Hotkey unit tests, scanner, `sprint43`/`sprint48` E2E or targeted equivalent, manual battle hint and skill-slot QA. |
| Size | M, 1 sprint. |

### C. Content enemy view-model — done

| Field | Plan |
|-------|------|
| Goal and owner | Make enemy display facts a Content Catalog contract instead of repeated UI card assembly. |
| Touched files | `src/core/levelManager.ts`, new content/view-model module, `src/ui/worldMapScreen.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`, deprecated `src/ui/preparationScreen.ts`, `src/tests/levelManager.test.ts` |
| Dependencies | Slice A enemy golden fixtures. |
| Parallelizable | Do not parallelize with Rewards or Prep slices because all touch `levelManager`/prep UI. |
| Must not do | Do not move all level definitions yet. Do not rename enemies or change encounter balance. |
| Deletion criteria | Enemy name/role/tactics/weakness/summary for prep/map/hover come from one builder. |
| Verification | `EnemyViewModel` unit golden for L2, L4 duplicates, Chapter 2 boss; arena prep/world-map E2E smoke; manual compare map/prep/battle names. |
| Size | M/L, 1-2 sprints. |

### D. Graphics catalog + gallery — done

| Field | Plan |
|-------|------|
| Goal and owner | Introduce visual catalog and viewer so art-agent work can be reviewed without playing the game. |
| Touched files | `src/render/characterRenderer.ts`, `src/render/*`, `src/ui/heroPortraits.ts`, new gallery screen/tool, gallery tests |
| Dependencies | Slice A gallery smoke or nonblank canvas baseline. |
| Parallelizable | Can parallelize with Text if shared UI shell is avoided; can run before Combat. |
| Must not do | Do not redraw every character in the migration slice. Do not make gallery use a separate renderer path. |
| Deletion criteria | Every production `charKind`/`visualId` appears in catalog and gallery; renderer consumes catalog definitions or adapter. |
| Verification | Unit catalog completeness, gallery smoke/nonblank canvas, manual gallery review. |
| Size | M, 1 sprint for catalog/viewer; art production is separate. |

### E. Combat trace — done

| Field | Plan |
|-------|------|
| Goal and owner | Make damage/heal/status calculations explainable and testable without manual calculator debugging. |
| Touched files | `src/core/battleSystem.ts`, `src/core/combatStats.ts`, combat tests |
| Dependencies | Slice A combat golden expectations. |
| Parallelizable | Do not parallelize with BattleSummary or Rewards; can run parallel with Graphics. |
| Must not do | Do not rebalance combat, change tick timing or introduce a second combat engine. |
| Deletion criteria | Main damage/heal paths produce trace steps and existing outcomes stay equal. |
| Verification | Unit golden for defense -> modifier -> cap -> shield -> final damage; existing battle tests; manual one story battle. |
| Size | L, 1-2 sprints. |

### F. BattleSummary contract — done

| Field | Plan |
|-------|------|
| Goal and owner | Create a single downstream battle result payload for rewards, replay, analytics and UI. |
| Touched files | `src/core/battleSystem.ts`, `src/core/combatStats.ts`, `src/core/replayRecorder.ts`, `src/core/levelManager.ts`, result tests |
| Dependencies | Slice E trace. |
| Parallelizable | Sequential with Rewards. |
| Must not do | Do not move reward math into Combat Runtime. |
| Deletion criteria | Rewards/UI no longer reconstruct deaths, manual-input flags or objective facts from scattered runtime state. |
| Verification | Unit BattleSummary fixtures, post-battle E2E smoke, replay smoke. |
| Size | M/L, 1 sprint if trace is done; 2 if result flow is tangled. |

### G. Rewards / Post-Battle view-model — done

| Field | Plan |
|-------|------|
| Goal and owner | Make post-battle UI render a reward plan/result instead of recomputing presentation facts. |
| Touched files | `src/core/postBattleRewards.ts`, `src/core/levelManager.ts`, `src/ui/postBattleOverlay.ts`, `src/ui/lootScreen.ts`, `src/ui/levelUpScreen.ts`, reward tests |
| Dependencies | Slice C for content reward references; Slice F preferred for BattleSummary input. |
| Parallelizable | Sequential with Content and Combat result work. |
| Must not do | Do not change reward amounts or loot choice policy without explicit product decision. |
| Deletion criteria | Objective bonus, auto-grant, real loot choice and unlock summary flow through one `RewardSummaryViewModel`. |
| Verification | Reward view-model golden, existing postBattleRewards tests, `post-battle-summary` E2E, manual story battle with loot choice. |
| Size | M/L, 1-2 sprints. |

### H. Persistence registry — done, follow-up Sprint 59

| Field | Plan |
|-------|------|
| Goal and owner | Give every localStorage key an owner/version/reset/migration policy. |
| Touched files | `src/core/roster.ts`, `src/core/worldMap.ts`, `src/core/scriptLibrary.ts`, `src/core/playerSettings.ts`, `src/core/endlessModeManager.ts`, `src/analytics/track.ts`, `src/ui/tooltipSystem.ts`, E2E helpers |
| Dependencies | Slice A read-only registry report. |
| Parallelizable | Can parallelize with Combat only if E2E helpers are not being rewritten by both. |
| Must not do | Do not change key names or payload schema in first registry sprint. |
| Deletion criteria | All known keys are registered, reset behavior is tested, direct E2E seeds use helpers or registry constants. |
| Verification | Storage registry completeness test, corrupt-save tests, New Game reset E2E/manual reload. |
| Size | M, 1 sprint for registry; migrations/debug import-export can be later. |

### I. Planning / Preparation view-model — done, follow-up Sprint 60

| Field | Plan |
|-------|------|
| Goal and owner | Separate prep business state from screen layout while reusing content/automation/text contracts. |
| Touched files | `src/ui/arenaPrepScreen.ts`, `src/ui/prepSharedControls.ts`, `src/ui/uiManager.ts`, `src/main.ts`, deprecated `src/ui/preparationScreen.ts` |
| Dependencies | Slices B and C; Automation `ScriptViewModel` if script surfaces are touched. |
| Parallelizable | Sequential with Content enemy view-model and Application shell work. |
| Must not do | Do not rebuild prep UI from scratch; do not keep two independent prep behavior paths. |
| Deletion criteria | Production prep gets `PrepViewModel`; deprecated prep is either removed by criteria or documented as compatibility-only with adapters. |
| Verification | Arena prep E2E, workshop round-trip, first automation lesson, manual focus/canvas hover QA. |
| Size | L/XL, 1-2 sprints. |

### J. Application shell adapters — done

| Field | Plan |
|-------|------|
| Goal and owner | Move UI calls out of core orchestration by introducing explicit transition payloads/adapters. |
| Touched files | `src/main.ts`, `src/core/levelManager.ts`, `src/core/narrativeManager.ts`, UI screen callbacks |
| Dependencies | Smaller contracts from Content, Rewards, Persistence and Prep. |
| Parallelizable | Mostly sequential; high-conflict shared files. |
| Must not do | Do not big-bang rewrite app routing. Do not remove test loaders until E2E helpers are migrated. |
| Deletion criteria | Core modules no longer import UI overlays/dialogue; shell owns screen transitions. |
| Verification | Application-shell smoke title -> world -> prep -> battle -> result, existing chapter smoke, targeted replay/endless/sandbox smoke. |
| Size | L/XL, 1-2 sprints. |

### K. Import-boundary enforcement — done

| Field | Plan |
|-------|------|
| Goal and owner | Turn informational boundary reports into guardrails once known exceptions are gone. |
| Touched files | `scripts/*`, package scripts, docs/process guardrails |
| Dependencies | Slice J and any documented exceptions. |
| Parallelizable | After code movement only. |
| Must not do | Do not enforce while accepted exceptions still exist; it will create fake friction. |
| Deletion criteria | `core -> ui` imports are gone or explicitly allowlisted with owner/date. |
| Verification | New lint command, `npm run lint:process`, pre-commit. |
| Size | S/M, less than 1 sprint if prepared. |

## First useful dev package — archived

This package was the original tech-lead handoff after planning gate and is now
implemented:

1. **Sprint D1: Characterization and guardrails.**
   Add scanner/report-level guardrails and missing golden fixtures. No behavior
   change expected.
2. **Sprint D2: Text/Input domain.**
   Remove hardcoded hotkey/action copy from production surfaces behind
   token/action helpers. Behavior and controls stay unchanged.
3. **Sprint D3: Content enemy view-model.**
   Create one enemy card/view-model contract and migrate map/prep/hover callers.

This package remains useful as reference: stale copy is harder to reintroduce,
and one of the highest-risk UI duplicate classes has a single owner.

## Current audit follow-up package

Recommended package after codebase inventory 2026-06-27:

1. **Sprint 58: Text/Copy report scope and id leakage cleanup.**
   Triage `domain:text-copy-report`, add owner notes and expand enforce scope
   only where the report is understood. Also fix visible fallback leaks where
   `charId`, `skillId`, status/enum ids or runtime ids appear in player-facing
   labels; seed regression: prep/workshop skills active hero indicator must show
   `Лира`, not `archer`.
2. **Sprint 59: Storage E2E helper migration.**
   Move raw localStorage seeds behind registry-backed helpers/constants and
   resolve the legacy `automate_rpg_world_v1` fixture.
3. **Sprint 60: Deprecated prep import guardrail.**
   Prevent new direct `showPreparationScreen` imports and migrate one stable
   spec to production/shared contracts.
4. **Sprint 61: Level/session orchestration slice.**
   Refresh `level-session-orchestration-split`, pick one boundary and add
   characterization before extraction.

## Parallelization rules

Historical A-K parallelization:

- Text/Input with Graphics, if both avoid the same `uiManager`/shell files.
- Graphics with Combat trace, because renderer/catalog and combat runtime mostly
  do not overlap.
- Persistence registry with Content only if E2E helper rewrites are postponed.

Current Sprint 58-61 sequencing:

- Sprint 58 and 59 can be prepared in parallel only if write scopes stay
  separated between text scripts/content and E2E storage helpers.
- Sprint 60 should not overlap with Sprint 58 if both touch editor/prep UI tests.
- Sprint 61 is strictly separate because it touches `levelManager`, `main.ts`
  and session/result/replay surfaces.

## Guardrail status

| Guardrail | Status | Follow-up |
|-----------|--------|-----------|
| Hardcoded hotkey/action copy scanner | implemented | Keep deprecated prep exception narrow until Sprint 60 |
| Text/Copy scanner | implemented enforce + report mode | Sprint 58 expands scope after triage and adds id-leakage checks/display adapters |
| Domain import-boundary report/enforce | implemented and enforced in `lint:process` | Keep zero `core -> ui` imports |
| Storage registry completeness | implemented | Sprint 59 removes raw E2E seed ownership |
| Enemy/reward view-model fixtures | implemented for delivered contracts | Add only per new boundary |
| Visual catalog completeness | implemented | Keep future visual ids catalog-backed |

## Readiness before next dev

The audit follow-up queue becomes ready for tech-lead when:

- `active-sprint` lists Sprint 58-61 with sequencing and worktree names;
- `text-copy-domain-registry`, `persistence-registry`, `prep-view-model` and
  `level-session-orchestration-split` are the linked design/reference docs;
- Sprint 61 refreshes its backlog design-doc before dev if selected;
- no task asks a dev agent to perform a broad `levelManager`/`battleSystem`/
  `uiManager` rewrite without characterization tests.
