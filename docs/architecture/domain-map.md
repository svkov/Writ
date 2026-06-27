# Domain Map

Этот документ фиксирует целевое разбиение игры на домены. Его задача — защищать
код от двух классов ошибок:

- один и тот же игровой факт вычисляется или форматируется в нескольких местах;
- UI, графика, тексты или персистентность становятся скрытыми владельцами логики.

Связанные planning-документы:

- [domain-migration-test-matrix](domain-migration-test-matrix.md) — baseline
  поведения, существующее покрытие и missing characterization tests.
- [domain-inventory](domain-inventory.md) — фактические owner facts, дубли и
  first extraction contracts.
- [domain-migration-roadmap](domain-migration-roadmap.md) — порядок slices,
  зависимости, guardrails и оценка dev-спринтов.

Домен считается владельцем факта, если только он может изменить этот факт и только
его контракт объясняет, как факт читать снаружи. Остальные домены получают
snapshot, view-model, event или command result.

## Общие правила

- **Один факт — один владелец.** Если факт нужен в нескольких экранах, он
  выносится в домен-владелец или в общий view-model builder, а не копируется.
- **UI не пересчитывает game facts.** UI получает готовые view-models и callbacks;
  он не считает урон, доступность unlock-ов, rewards, статус боя или script
  diagnostics.
- **Текст не хранит конкретные кнопки.** Пользовательские строки ссылаются на
  `actionId`, `entityId`, `skillId`, `textToken`, а presentation подставляет
  текущую раскладку и язык.
- **Графика не читает боевую логику.** Runtime renderer получает `visualId`,
  animation state и render snapshot; catalog/galleries показывают те же visual
  definitions вне прохождения игры.
- **Cross-cutting features слушают события.** Аналитика, подсказки, replay и
  будущие системные наблюдатели потребляют domain events/summaries, а не лезут
  в чужой state.
- **Контракты версионируются.** Если домен меняет snapshot/event/view-model,
  обновляются этот документ, релевантный design-doc и tests/guardrails.

## Combat Runtime

**Владеет:** ECS-состоянием боя, HP, cooldowns, targets, status effects,
исполнением skill/basic attacks, формулой урона, battle result flags,
combat trace.

**Не владеет:** unlock-ами, rewards, текстами подсказок, визуальным стилем
персонажей, localStorage.

**Входы:** party/enemy materialization, scripts bound to entities, manual action
commands.

**Выходы:** `BattleSnapshot`, `BattleSummary`, `CombatEvent`,
`DamageCalculationTrace`.

**Инварианты:**

- финальный урон и лечение объясняются только Combat Runtime;
- UI и rewards не восстанавливают порядок убийств, deaths или manual-input flags
  по DOM/визуальным признакам;
- новые combat modifiers добавляют trace-step, чтобы эффект можно было проверить
  без ручного калькулятора.

**Текущие файлы:** `src/core/battleSystem.ts`, `src/core/combatStats.ts`,
`src/core/components.ts`, часть `src/core/levelManager.ts`.

## Automation

**Владеет:** script grammar, target priorities, action rules, migration legacy
scripts, validation, diagnostics, autocomplete, rule evaluation.

**Не владеет:** DOM-контролами редактора, enemy content, наградами, unlock-flow.

**Входы:** `CharacterScript`, metadata скиллов/врагов, battle snapshot.

**Выходы:** `ScriptAction`, `ScriptDiagnostics`, `ScriptSuggestion`,
`ScriptViewModel`.

**Инварианты:**

- нельзя создавать второй script engine или локальную grammar validation в UI;
- editor diagnostics/autocomplete проходят через общий analyzer;
- execution semantics меняется только через decision-log.

**Текущие файлы:** `src/core/scriptEngine.ts`, `src/core/ruleTemplates.ts`,
`src/core/scriptLibrary.ts`, `src/core/scriptRuleAnalyzer.ts`.

## Progression / Profile

**Владеет:** герои, уровни, XP, skill points, unlocked nodes, inventory, essence,
automation/tutorial flags, profile reset, `consecutiveLossesByLevel` (loss-streak
per level — Sprint 52.2, persist в `automate_rpg_roster_v1`).

**Не владеет:** расчётом боя, layout мастерской, текстами описаний, визуальными
рецептами персонажей.

**Входы:** reward application commands, unlock commands, profile reset command.

**Выходы:** `PlayerProfileSnapshot`, `CharacterProgressSnapshot`,
`UnlockResult`, `ProgressionEvent`.

**Инварианты:**

- доступность unlock-а определяется core-правилом, а UI может только подсвечивать
  recommendation;
- старые сейвы мигрируют внутри домена, не через caller patches;
- Combat получает effective stats/materialized data, но не меняет profile state.

**Текущие файлы:** `src/core/roster.ts`, `src/core/skillTree.ts`,
`src/core/equipment.ts`.

## Content Catalog

**Владеет:** определениями уровней, encounter setup, enemy archetypes,
objectives, rewards tables, world nodes, enemy/player metadata для отображения.

**Не владеет:** фактическим состоянием прогресса, runtime HP/cooldowns,
локализацией строк, процедурной графикой.

**Входы:** content id, chapter/context, profile gates.

**Выходы:** `LevelDefinition`, `EnemyDefinition`, `ObjectiveDefinition`,
`EncounterDefinition`, `ContentViewModel`.

**Инварианты:**

- имя, роль, tactics, weaknesses и preview врага не собираются локально в каждом
  экране;
- если один и тот же enemy fact нужен в prep, combat HUD и replay, он идёт из
  Content Catalog или его view-model builder;
- content definitions используют ids/tokens, а не готовые пользовательские
  строки, где это влияет на локализацию.

**Текущие файлы:** часть `src/core/levelManager.ts`, `src/core/worldMap.ts`,
`src/core/enemyViewModel.ts`, часть reference-доков `docs/design/reference/`.

## Graphics / Visual Assets

**Владеет:** визуальными id героев/врагов, procedural recipes, portraits,
battle poses, animation states, VFX mappings, visual regression/gallery checks.

**Не владеет:** HP, damage, unlock rules, enemy tactics, пользовательскими
строками.

**Входы:** `visualId`, render snapshot, animation event, equipment/status visual
state.

**Выходы:** `VisualAssetDefinition`, `CharacterRenderRecipe`,
`PortraitRecipe`, `AnimationPreview`, gallery inventory.

**Инварианты:**

- gameplay/content ссылаются на `visualId`/`charKind`, а не на локальные цвета и
  SVG/Canvas-детали;
- отдельный asset viewer использует тот же catalog, что и production renderer;
- новый персонаж/враг считается готовым только если виден в gallery без запуска
  полноценного прохождения.

**Текущие файлы:** `src/render/`, `src/render/visualCatalog.ts`,
`src/ui/heroPortraits.ts`, `src/ui/characterPreview.ts`, часть enemy `charKind`
в `levelManager`.

## Text / Copy / Input Language

**Владеет:** пользовательскими строками, text tokens, placeholders, pluralization,
языками, action labels, keybinding substitutions.

**Не владеет:** бизнес-логикой доступности, combat facts, DOM layout.

**Входы:** `textToken`, параметры, `actionId`, language, current bindings.

**Выходы:** localized string или rich copy model с action/entity/skill slots.

**Инварианты:**

- тексты не хардкодят `Space`, `Tab`, `KeyZ`, `1/2` и похожие привязки; они
  ссылаются на `actionId`;
- игровые сущности в строках ссылаются на ids/tokens, чтобы перевод и rename не
  требовали поиска по всему коду;
- technical ids (`charId`, `skillId`, status/enum ids, runtime ids) не
  используются как visible fallback text. Они допустимы в `data-*`, saves,
  routing, tests and debug, а player-facing label идёт через display adapter
  Content/Text owner-а;
- новая пользовательская строка получает owner/token, если она может повториться,
  переводиться или зависеть от управления.

**Текущие файлы:** `src/content/texts.ts`, `src/core/hotkeys.ts`,
`scripts/domain-text-copy-report.mjs`, `scripts/domain-text-copy-scan.mjs`,
а также adapters/callers в `src/ui/`, `src/core/*` и `src/main.ts`.

## Planning / Preparation

**Владеет:** prep-session state, selected party, focused character, auto/manual
mode, automation lock reason, start eligibility, workshop round-trip context.

**Не владеет:** layout containers, script grammar, profile unlock rules,
enemy/content facts.

**Входы:** profile snapshot, encounter definition, current script library,
automation unlock state.

**Выходы:** `PrepSessionState`, `PrepResult`, `PrepViewModel`.

**Инварианты:**

- prep business state живёт в prep-domain/screen, но layout containers принадлежат
  `uiManager` + `index.html`;
- enemy cards и script controls переиспользуют shared builders/contracts;
- selection-change preview reload не должен терять focused hero без явного reset.

**Текущие файлы:** `src/core/prepViewModel.ts`, `src/ui/arenaPrepScreen.ts`,
`src/ui/prepSharedControls.ts`, часть `src/ui/uiManager.ts`, deprecated
`src/ui/preparationScreen.ts`.

## Rewards / Post-Battle

**Владеет:** reward plan, XP/essence/loot choice calculation, auto-grant policy,
level-up/unlock summary, post-battle objective results.

**Не владеет:** применением raw combat mechanics, мастерской, profile save schema,
визуальным overlay layout.

**Входы:** `BattleSummary`, level/content reward definition, profile snapshot.

**Выходы:** `PostBattleRewardPlan`, `RewardApplicationResult`,
`RewardSummaryViewModel`.

**Инварианты:**

- post-battle UI рисует reward plan, а не пересчитывает награды;
- single-loot auto-grant и real choice остаются одним shared helper contract;
- изменение наград обновляет reward tests и не требует правки нескольких overlay.

**Текущие файлы:** `src/core/postBattleRewards.ts`, часть
`src/core/levelManager.ts`, `src/ui/postBattleOverlay.ts`, `src/ui/lootScreen.ts`.

## Persistence

**Владеет:** storage keys, schema versions, migrations, reset behavior,
corrupt-save fallback, debug dump/import.

**Не владеет:** доменными правилами; он только сохраняет/валидирует данные
домена-владельца.

**Входы:** domain save payloads, migration functions, reset commands.

**Выходы:** loaded domain payload, migration result, storage registry report.

**Инварианты:**

- каждый localStorage key имеет owner domain;
- битая запись не валит boot flow;
- reset profile очищает все owner keys через registry или явно документированный
  список.

**Текущие ключи:**

| Key | Owner |
|-----|-------|
| `automate_rpg_roster_v1` | Progression / Profile |
| `automate_rpg_worldmap_v1` | Content/World progression boundary |
| `automate_rpg_script_library_v1` | Automation |
| `automate_rpg_player_settings_v1` | Presentation settings |
| `automate_rpg_endless_records_v1` | Endless mode records |
| `automate_rpg_anon_id_v1` | Analytics |
| `automate_rpg_track_buffer_v1` | Analytics |
| `__noTrack` | Analytics test mode |
| `tip_seen_<id>` | Tutorial/Tooltip state |

## Presentation / View Models

**Владеет:** DOM/Pixi projection models, screen composition, stable selectors,
layout state, component callbacks.

**Не владеет:** combat formulas, unlock rules, copy source text, visual recipes,
reward math.

**Входы:** domain snapshots, view-model builders, text/visual ids, callbacks.

**Выходы:** rendered DOM/Pixi state and user commands back to owner domains.

**Инварианты:**

- screen component не собирает один card из трёх доменов вручную; он получает
  готовую view-model;
- повторяющийся UI control получает shared builder и stable `data-*` contract;
- E2E selectors проверяют domain-level contracts, а не случайные layout details.

**Текущие файлы:** `src/ui/`, `src/render/renderSystem.ts`, часть `src/main.ts`.

## Реализованные extraction-контракты

- **Text/Copy domain registry:** `src/content/texts.ts`, `text()`, `textf`,
  `domain:text-copy-report` и enforce `lint:texts`.
- **Graphics catalog + gallery:** `src/render/visualCatalog.ts` и
  `visualGalleryScreen` используют production renderer path для art review.
- **Combat trace / BattleSummary:** `src/core/combatTrace.ts` и
  `src/core/battleSummary.ts` дают explainability и downstream result payload.
- **Content enemy view-model:** `src/core/enemyViewModel.ts` владеет enemy
  display facts для prep/map/hover.
- **Storage registry:** `src/core/storageRegistry.ts` фиксирует owner/version/
  reset/migration policy для localStorage keys.

## Следующие cleanup-кандидаты после аудита 2026-06-27

1. **Text/Copy report scope and id leakage cleanup.** Расширить enforce только
   после triage `domain:text-copy-report` и owner-notes для исключений; отдельно
   убрать visible fallbacks из `charId`/`skillId`/status ids через display
   adapters.
2. **Storage E2E helper migration.** Убрать raw localStorage seeds из E2E за
   registry-backed helpers/constants.
3. **Deprecated prep path guardrail.** Запретить новые direct imports
   `showPreparationScreen` и мигрировать старые specs на production/shared
   contracts.
4. **Level/session orchestration slice.** Выбрать один узкий boundary в
   `levelManager`, добавить characterization first и только затем extracting.

## Definition of Done для новых доменных контрактов

- документирован owner факта и запрет на локальное дублирование;
- есть typed contract или хотя бы явно названный interface/view-model;
- есть unit/contract test на happy path и один regression case;
- если меняется пользовательский текст, используется token/action id;
- если меняется графика персонажа/врага, она проверяется через production renderer
  или gallery;
- `docs/ARCHITECTURE.md` и этот документ обновлены при появлении нового
  долгоживущего домена или смене владельца факта.
