---
priority: P1
tags: [architecture, ui, combat, editor]
size: L
status: done
---

# prep-view-model — Planning / Preparation view-model

## Контекст

Production prep сейчас живёт в `showArenaPrepScreen`: экран одновременно держит
prep business state (`selectedIds`, `focusedCharId`, `autoMode`, lesson state),
собирает party cards из `roster`, рендерит DOM в `#battle-script-flow` и через
callbacks просит `main.ts` перезагрузить preview-encounter. `main.ts` при этом
держит shell flags (`planningPreviewActive`, `planningScripts`,
`planningAutomationUnlocked`, `planningFocusedCharId`) и два похожих flow для
story/endless.

После D2/D3 уже есть нужные контракты, которые нельзя дублировать:

- enemy facts идут через `EnemyViewModel` / `EncounterViewModel`;
- карточка угрозы идёт через `createThreatCard`;
- hotkey/action copy идёт через `src/core/hotkeys.ts`;
- script grammar, diagnostics and controls идут через `scriptEngine`,
  `scriptRuleAnalyzer`, `scriptEditorControls` и `nodeEditor`;
- layout containers принадлежат `uiManager` + `index.html`, а не prep-screen.

## Цель

Сделать dev-slice, который отделяет бизнес-состояние подготовки от screen layout:
`arenaPrepScreen` остаётся production UI adapter, но selection/focus/mode/start
eligibility and party-card view-model строятся через явный Planning/Preparation
contract.

## Решение

Ввести чистый `PrepSessionState` / `PrepViewModel` contract для production
arena-prep. Экран вызывает reducer/builder и рендерит готовую модель, а не
держит правила выбора состава и focused hero как локальную UI-логику.

Минимальный contract:

- `PrepSessionState`: `levelId`, `selectedCharIds`, `focusedCharId`, `autoMode`,
  `automationUnlocked`, `automationLockReason`.
- `PrepViewModel`: `partyCards`, `focusedCharId`, `mode`, `startEligibility`,
  `enemyCards`, `objectives`, `actions`.
- Commands: initialize, focus character, toggle party member, set mode, apply
  roster/workshop refresh.
- Result: тот же `PrepResult` shape для callers: `selectedCharIds`, `autoMode`,
  `cancelled?`.

`main.ts` остаётся shell/orchestration owner: preview reload, story/endless
transition, `pendingAutoMode`, `planningPreviewActive`, script persistence and
`levelManager.loadLevel/loadEndlessRun` не переезжают в этот slice.

## Реализация

Вероятные рабочие файлы:

- `src/ui/arenaPrepScreen.ts` — перейти с локального `selectedIds`/`focusedCharId`
  mutation на `PrepSessionState` commands + `PrepViewModel` render input.
- Новый pure module, предпочтительно `src/core/prepViewModel.ts` или
  `src/ui/prepViewModel.ts`. Если модуль попадает в `src/core`, он не импортирует
  DOM/UI modules and accepts profile/content/automation snapshots as inputs.
- `src/ui/uiManager.ts` — оставить layout ownership; `fillPartyTabForPrep`
  должен получать готовые `partyCards` из `PrepViewModel`. Не добавлять новый
  layout container.
- `src/main.ts` — только adapter wiring: initial state, callbacks,
  preview reload, workshop round-trip refresh. Не извлекать app shell.
- `src/ui/preparationScreen.ts` — не развивать как второй production path. Либо
  compatibility-only adapter к новому contract, либо оставить deprecated
  testing-only path до явных deletion criteria ниже.
- Tests: новый unit/contract test для prep view-model/reducer; targeted E2E для
  arena prep.

## Архитектурный план

- **Затронутые системы:** Planning / Preparation, Presentation / View Models,
  Content Catalog, Text / Copy / Input Language, Automation and Application
  Shell boundary. Рабочие файлы: `src/ui/arenaPrepScreen.ts`,
  `src/ui/uiManager.ts`, `src/main.ts`, `src/ui/prepSharedControls.ts` only if
  adapter signatures need tightening, deprecated `src/ui/preparationScreen.ts`
  only for compatibility/deletion work, new prep view-model module and tests.
- **Owner/contract:** Planning / Preparation owns prep session business state:
  selected party, focused character, auto/manual mode, automation lock reason,
  start eligibility and workshop refresh result. Content enemy facts stay owned
  by `EnemyViewModel` / `EncounterViewModel`; Text/Input owns hotkey/action
  labels; Automation owns scripts, analyzer diagnostics and editor controls;
  Application Shell owns transitions and preview reload side effects.
- **Границы:** `PrepViewModel` must not read DOM, mutate `roster`, call
  `levelManager.loadLevel`, start/stop `scriptEngine`, save scripts, apply
  rewards or decide world-map progression. `arenaPrepScreen` renders and wires
  callbacks; `uiManager` owns `#battle-script-panel.planning-mode`, `#tab-party`
  and resize/speed layout behavior. UI must not rebuild enemy cards, script
  grammar, hotkey copy, reward facts or combat/content behavior locally.
- **Новые/общие модули:** one pure prep view-model/reducer module. Allowed
  inputs are profile/roster snapshots, `EncounterViewModel`/`EnemyViewModel`,
  objectives, current automation lock state and script metadata needed for
  display. No Pixi, DOM, storage, analytics or shell imports. If exported from
  `src/core`, update `docs/ARCHITECTURE.md`.
- **Последовательность:** first add unit contract for current prep selection
  behavior: initial selected unlocked heroes, no empty party, focus preservation,
  toggle selected hero, locked hero ignored, auto mode forced off when automation
  locked and workshop refresh keeps valid focus. Then introduce the pure module
  and move party-card/start/mode derivation into it. Then update
  `arenaPrepScreen` to render from `PrepViewModel` while keeping current DOM
  selectors. Then adapt `main.ts` callbacks without changing story/endless flow.
  Finally handle deprecated prep path by one of the documented options below.
- **Параллелить можно:** unit test scaffolding and documentation review inside
  the same worktree. No parallel dev worktree may touch `src/core/levelManager.ts`,
  `src/ui/uiManager.ts`, `src/ui/arenaPrepScreen.ts`,
  `src/ui/preparationScreen.ts`, `src/ui/prepSharedControls.ts` or `src/main.ts`
  while this slice is active.
- **Нельзя делать:** do not rebuild prep UI from scratch; do not replace
  `#battle-script-panel.planning-mode`, `#tab-party`, `nodeEditor` or
  `scriptEditorControls`; do not create a second script editor/prep engine; do
  not change combat, content, reward, storage, world-map, automation runtime or
  hotkey behavior; do not combine with Rewards/Post-Battle view-model or
  Application Shell adapters. Rewards/Post-Battle, PrepViewModel and Application
  Shell slices are strictly sequential.
- **Deprecated prep path:** `src/ui/preparationScreen.ts` is not production prep.
  Dev must choose exactly one plan and document it in the PR/commit:
  compatibility-only adapter that consumes the new prep contract for shared
  party/enemy/script inputs while keeping E2E-only UI, or explicit removal after
  all direct E2E imports (`target-priority-and-actions`, `rule-templates`,
  older sprint specs) are migrated to arena-prep/nodeEditor contract tests.
  Do not delete the file just because production no longer imports it.
- **Deletion criteria:** deprecated prep can be removed only when `rg
  "showPreparationScreen|preparationScreen.ts" src/tests src` has no direct
  test/runtime imports except docs/history, E2E coverage for priority/actions
  and rule templates has moved to production arena-prep or pure shared contract
  tests, `scripts/domain-hotkey-copy-scan.mjs` no longer needs a production
  allowlist for `src/ui/preparationScreen.ts`, and `docs/ARCHITECTURE.md` is
  updated to remove the deprecated entry.
- **Документация:** update `docs/ARCHITECTURE.md` if a new `src/` module is
  added or `preparationScreen.ts` is removed/converted. Do not update
  `docs/architecture/decision-log.md` for this slice unless dev introduces a
  new long-lived invariant beyond the existing domain-map and arena-prep
  ownership decisions.
- **Архитектурные тесты/guardrails:** unit/contract tests for
  `PrepSessionState` commands and `PrepViewModel` fields; regression that focus
  is preserved across selection-change preview reloads; regression that last
  selected hero cannot be removed; regression that locked automation forces
  manual mode and keeps lock reason as display data. E2E: `arena-battle-prep`
  plus targeted workshop round-trip, party toggle/focus, canvas hover, first
  automation lesson and manual/auto mode checks. Manual QA: open prep from map,
  change party/focus, hover enemies, open workshop and return, start manual and
  auto battle, verify no reward/post-battle/storage behavior changed.

## Тест-кейсы

- [ ] Unit: initial prep state selects unlocked party, sets valid focus and
      derives `partyCards` without DOM.
- [ ] Unit: toggling a selected hero removes it only when at least one selected
      hero remains; locked heroes are ignored.
- [ ] Unit: focus survives roster/workshop refresh when the character is still
      unlocked/selected; otherwise it falls back deterministically.
- [ ] Unit: automation locked state forces `autoMode=false` and exposes the
      lock reason without touching script runtime.
- [ ] E2E: arena prep party tab still uses stable `[data-prep-char]` /
      `[data-prep-toggle]` selectors and starts battle with the selected party.
- [ ] E2E: workshop round-trip returns to the same prep context without losing
      selected party, focus or script state.
- [ ] E2E: enemy hover/click still renders `createThreatCard` from
      `EnemyViewModel`; no local enemy card copy appears.
- [ ] E2E: first automation lesson still uses bottom `#tab-script` and shared
      script controls; no right-panel script editor is reintroduced.

## Приёмка

- `npm test`
- `npm run lint:process`
- `npm run lint:docs`
- Targeted `npm run test:e2e -- --grep "arena prep|preparation|automation"`
  or equivalent focused specs, plus full E2E if selectors or helpers change.
- Manual QA checklist from `domain-migration-test-matrix`: prep
  composition/focus/editor, enemy cards, workshop round-trip and first
  automation lesson.

## Открытые вопросы

Нет блокирующих вопросов для старта dev. Единственный выбор для dev — сохранить
deprecated `preparationScreen` как compatibility-only adapter или удалить его
после выполнения deletion criteria; оба пути описаны выше.

## Исход:

Сработало на уровне Planning / Preparation contract extraction:
`src/core/prepViewModel.ts` стал pure reducer/builder для `PrepSessionState`,
`PrepViewModel`, party-card state, focus/selection/mode/start eligibility и
workshop refresh. `arenaPrepScreen` остался production UI adapter поверх
`#battle-script-panel.planning-mode`, `#tab-party`, `nodeEditor` и
`scriptEditorControls`; stable selectors сохранены. `main.ts` не превращался в
новый shell-layer и продолжает владеть preview reload, story/endless transition,
script persistence and workshop round-trip wiring. Deprecated
`preparationScreen.ts` оставлен unchanged как documented testing-only /
compatibility-only path до выполнения deletion criteria.
