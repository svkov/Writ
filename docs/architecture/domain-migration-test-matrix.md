# Domain migration test matrix

Матрица фиксирует baseline текущего поведения перед доменной миграцией. Её цель —
не добавить все тесты сразу, а явно отделить:

- уже защищённое поведение;
- missing characterization tests, которые нужно добавить до конкретного slice;
- ручной QA, который должен пройти владелец игры после 1-2 migration-спринтов.

## Current coverage snapshot

- Unit/Vitest: 27 файлов в `src/tests/*.test.ts`, 318 tests по последнему
  pre-commit.
- E2E/Playwright: 31 specs в `src/tests/e2e/*.spec.ts`.
- Test declarations by `rg`: 504 `describe/test/it` в `src/tests`.
- Recent core-loop coverage: Sprint 43-49 specs покрывают manual team control,
  linear Chapter 1, first automation lesson, priority lesson, UI onboarding
  cleanup и v3 rule arbitration.

## Golden paths

| Golden path | Existing unit coverage | Existing E2E coverage | Missing characterization before migration | Manual QA |
|-------------|------------------------|-----------------------|-------------------------------------------|-----------|
| New profile → title → world map → L1 manual | `titleFlow.test.ts`; `worldMap.test.ts`; `levelManager.test.ts` chapter curve | `chapter1-smoke.spec.ts`; `sprint43.spec.ts` manual paths | A stable "new profile first 3 minutes" smoke that asserts no stale copy and no hidden automation before unlock | Start a new profile and play L1/L2 manually without dev shortcuts |
| Manual combat active hero | `inputSystem.test.ts`; `battleSystem.test.ts` manual flags/basic attacks | `sprint43.spec.ts` active hero, `Digit1…Digit5`, `KeyQ…KeyT`, shared skill bar | Unit-level contract for displayed skill slots by charId/actionId, so UI copy can migrate safely | Fight with 2-3 heroes; verify selected hero, target, basic attack and skill feel unchanged |
| Automation unlock flow after manual Chapter 1 | `levelManager.test.ts`; `firstAutoWin.test.ts`; `roster.test.ts`; `worldMap.test.ts` | `chapter1-smoke.spec.ts`; `sprint44.spec.ts`; `sprint45.spec.ts`; `sprint48.spec.ts` | Explicit fixture for old profile vs new profile around `skillAutomationLessonSeen` and `automationUnlocked` in one place | Play through first automation lesson from a fresh save |
| Script editor / Automation v1-v3 | `scriptEngine.test.ts`; `scriptRuleAnalyzer.test.ts`; `scriptLibrary.test.ts`; `ruleTemplates.test.ts`; `scriptEditorControls.test.ts` | `sprint45.spec.ts`; `sprint46.spec.ts`; `sprint48.spec.ts`; `sprint49.spec.ts`; `target-priority-and-actions.spec.ts` | Contract test for `ScriptViewModel` once introduced; keep v1/v2 fixtures before any storage/schema movement | Create a skill-ready rule, migrate/preview old script, watch battle flow debug |
| Arena prep composition/focus/editor | `levelManager.test.ts` enemy card mapping/load count; `playerSettings.test.ts` panel width | `arena-battle-prep.spec.ts`; `sprint42.spec.ts`; `sprint48.spec.ts` | View-model contract for prep party cards and enemy cards before moving Content/Presentation boundaries | Open prep, change party, focus heroes from canvas and tab, open workshop and return |
| Enemy content cards/summaries | `levelManager.test.ts` `getLevelEnemyCards`, per-entity card, summary | `arena-battle-prep.spec.ts`; `worldMapScreen` exercised through smoke/navigation | Pure `EnemyViewModel` golden for L2, L4 duplicate enemies, Chapter 2 elite/boss before extraction from `levelManager` | Compare world-map preview, prep hover card and battle target names |
| Post-battle rewards/result | `postBattleRewards.test.ts`; `combatStats.test.ts`; `levelManager.test.ts` progression helpers | `post-battle-summary.spec.ts`; `sprint32.spec.ts`; `sprint20.spec.ts` loot paths | Pure `RewardSummaryViewModel` golden before extracting result payload from `levelManager` | Win a story battle with objective bonuses and a loot choice; verify CTA and rewards |
| Workshop / progression / skill tree | `roster.test.ts`; `skillTree.test.ts`; `equipment.test.ts` | `sprint44.spec.ts`; `workshop-fast-upgrades.spec.ts`; `sprint28.spec.ts` | Snapshot-like contract for workshop actionable state before text/view-model migration | Spend a skill point on non-recommended branch and equip an obvious item |
| World map progression / retry / optional arena | `worldMap.test.ts`; `levelManager.test.ts` chapter curve | `chapter1-smoke.spec.ts`; `sprint44.spec.ts` | Characterization for failed node/retry state if migration touches world/progression | Complete main path without arena; optionally fail/retry one node |
| Replay / battle stats | `replayPlayer.test.ts`; `combatStats.test.ts` | `post-battle-summary.spec.ts`; `endlessResultScreen` path partially exercised by older specs | Add a golden replay event/state fixture before changing Combat events/BattleSummary | Open replay from result and scrub timeline |
| Endless mode | `endlessModeManager.test.ts`; `levelManager.test.ts` load/endless helpers | `sprint22.spec.ts`; `sprint32.spec.ts`; arena prep endless path via helper specs | Characterization for endless record save/reset through future storage registry | Start endless, clear a wave or exit, verify record state |
| Sandbox | `sandboxScreen` primarily E2E/manual through navigation helpers | `battle.spec.ts`; older sprint specs use direct loaders | Add smoke if Application Shell adapters touch sandbox routing | Open sandbox from title/world-map and start a configured fight |
| localStorage/reset/migrations | `roster.test.ts`; `worldMap.test.ts`; `scriptLibrary.test.ts`; `playerSettings.test.ts`; `endlessModeManager.test.ts`; `track.test.ts` | Many E2E specs seed `automate_rpg_*`; `sprint32.spec.ts` reset/reload | Storage registry completeness test before changing any keys/reset behavior | New Game reset from title, then reload and verify no old progress/settings leak |
| Analytics/feedback | `track.test.ts`; `funnelHooks.test.ts` | `sprint30.spec.ts` feedback route; E2E helpers set `__noTrack` | Contract for future domain events vs analytics events if event bus changes | Submit feedback locally or verify no-track test mode stays quiet |
| Graphics/procedural visuals | `characterRenderer.test.ts`; `heroPortraits.test.ts`; `characterAnimation.test.ts`; `sceneLayout.test.ts` | Visual presence indirectly checked in title/prep/battle specs | Gallery smoke for every `visualId`/`charKind`, plus nonblank canvas check before art-agent work | Open gallery once available; inspect heroes/enemies/status/equipment variants |
| Text/Input copy | `hotkeys.test.ts`; `inputSystem.test.ts` | `sprint48.spec.ts` visible copy; `sprint43.spec.ts` physical routing | Hardcoded hotkey/action text scanner before Text/Input slice; token/action substitution tests | Check top-right battle hint, skill slots, first battle tooltip, prep/manual copy |

## Required characterization before first dev package

These are not all required before every migration. They are the minimum guardrails
that should exist before their corresponding slice starts.

| Priority | Characterization | Needed before slice |
|----------|------------------|---------------------|
| P1 | Hardcoded hotkey/action copy scanner with an allowlist for historical reference docs | Text / Copy / Input Language |
| P1 | `EnemyViewModel` golden fixtures for L2, L4 duplicate enemies and Chapter 2 boss | Content Catalog / Enemy ViewModel |
| P1 | Combat calculation trace unit golden covering defense → modifier → cap → shield → final damage | Combat trace / BattleSummary |
| P1 | Visual catalog/gallery smoke that renders every supported `charKind` at least once | Graphics / Visual Assets + gallery |
| P2 | Storage registry completeness test for all `automate_rpg_*`, `tip_seen_*`, `__noTrack` owners | Persistence registry |
| P2 | Reward summary/view-model golden for objective bonus + auto-grant + real loot choice | Rewards / Post-Battle ViewModel |
| P2 | Import-boundary report for `core -> ui` imports, initially informational | Presentation/shared view-model guardrails |
| P2 | Application-shell smoke for title → world → prep → battle → result after each 1-2 migration sprints | Whole migration package |

## E2E classification

Contract-like E2E that should stay green through migration:

- `chapter1-smoke.spec.ts`
- `sprint43.spec.ts`
- `sprint44.spec.ts`
- `sprint45.spec.ts`
- `sprint46.spec.ts`
- `sprint48.spec.ts`
- `sprint49.spec.ts`
- `arena-battle-prep.spec.ts`
- `post-battle-summary.spec.ts`
- `target-priority-and-actions.spec.ts`

Likely candidates to shrink or replace with unit/view-model contracts after
extraction:

- Old sprint specs that assert historical DOM details instead of current owner
  contracts.
- Full `preparationScreen` tests once the deprecated path has an explicit
  retirement plan.
- Layout-only assertions that can become gallery/view-model/contract tests.

## Manual QA checklist for owner

Run this after every 1-2 migration dev sprints, not only at the end.

- [ ] Fresh profile: title → L1 → L2 manual feels the same.
- [ ] Two/three-hero manual combat: hero selection, target switching, skills.
- [ ] First automation lesson: create rule manually, no magic preset/action.
- [ ] Battle flow: priority/target/fired rule explanation visible.
- [ ] Post-battle: rewards, objective bonuses, loot choice/default CTA.
- [ ] Workshop: skill branch choice and item equip still obvious.
- [ ] World map: main path progresses without mandatory arena.
- [ ] Replay/endless/sandbox smoke still opens and does not crash.
- [ ] New Game reset clears progress and no old UI/settings leak.
- [ ] No stale hotkey copy or duplicated editor/threat/reward surfaces appear.
