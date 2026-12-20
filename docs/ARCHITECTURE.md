# Архитектура

## Две версии WRIT

Маршруты `/` и `/3d/` запускают общий `main.ts`. При сборке Vite выпускает одну оболочку для обоих путей. Новый режим динамически подключает [сцены и интерфейс WRIT 3D](design/reference/writ-3d.md). Трёхмерная арена читает события и трансформации ECS в `RenderSystem.update` до очистки очередей. Pixi остаётся слоем подписей, индикации статусов и чисел урона. В повторах расстановка условная, так как `ReplayData` хранит участников и события без координат. За изоляцию игрового прогресса отвечает `storageRegistry`.

[Открытый мир Ардена](design/reference/roaming.md) живёт в экране `world_map`. В 3D модуль `atlas.ts` управляет путешествием, а `kingdomView.ts` повторно использует ландшафт и камеру. Координаты и правила погони определены в `kingdom.ts`, условия доступа и миграция старых походов в `journey.ts`. При контакте с противником экран отдаёт его идентификатор существующей подготовке. Состав и результат боя остаются в домене боя.

Для [анимации атак](design/reference/arena-motion.md) `BattleSystem` связывает действие с фактическими целями и событиями попадания. `Arena` возвращает в `RenderSystem` числа урона и лечения при контакте с целью. Ожидание снаряда влияет только на отображение. Расчёт здоровья и перезарядок общий для обеих версий.

В 3D `createStage` подключает [быстрые приказы](design/reference/quick-orders.md) через `NodeEditor` и сессию мастерской. Обе поверхности используют один компонент `quickEditor`, преобразования `quickRules` и общую историю на каждого героя. Активный скрипт по-прежнему хранит `ScriptLibrary`. Арена показывает первую цель через `ScriptEngine.previewPriorityTarget` без изменения боевого состояния.

## Структура src/

```
src/
  analytics/
    battleTelemetry.ts # pure BattleSummary -> battle_completed payload builder:
                       #   redacts runtime entity ids/names and full traces,
                       #   attaches compact Progression/Automation snapshots
    funnelHooks.ts     # локальный event-bus funnel-событий: editor_opened / first_auto_win / chapter1_complete
    track.ts           # клиентский трекер: anonId/sessionId, localStorage buffer/retry,
                       #   repeatable battle_completed, sendBeacon/fetch keepalive, /feedback
  content/
    texts.ts            # Text/Copy domain registry: typed TextId, text(), textf()
                        #   и data-text-id helpers для player-facing copy;
                        #   domain:text-copy-report inventory + lint:texts
                        #   enforce guardrail через lint:process
  core/
    ecs.ts              # ECS (Entity-Component-System) — синглтон `ecs`
    components.ts       # интерфейсы компонентов (Transform, Health, Stats, Target, ...)
    battleSystem.ts     # логика боя: урон, кулдауны, скиллы, авто-цель при смерти врага;
                        #   интеграция scriptEngine; onAllyDefeated callback;
                        #   статусные/пассивные эффекты снаряжения
                        #   getDamageCalculationTraces()/consumeDamageCalculationTraces()
                        #   как read-only trace API для combat calculation tests/debug
                        #   manualInputUsed / wonWithoutInput для первой авто-победы
                        #   механики врагов Главы 2 (buff / summon / boss phases)
                        #   запись replay и стадии босса третьей главы
    combatStats.ts      # статистика текущего боя и вычисление статусов задач уровня
    combatTrace.ts      # pure contract DamageCalculationTrace для одного damage/heal
                        #   calculation event: source/target ids, defense,
                        #   modifiers, cap, shield absorb, final/applied/prevented
                        #   amounts без второго combat runtime
    battleSummary.ts    # immutable BattleSummary contract для завершённого боя:
                        #   outcome/context, party HP, manual-input flags,
                        #   objective statuses, entity stats, replay metadata
                        #   и cloned D5a traces для downstream result/replay/rewards
    frostCrown.ts       # четыре боя третьей главы, враги и фазы королевы
    actionTiming.ts     # время действия каждого бойца в 3D, включая быстрый расчёт
    presentationTransform.ts # проекция движущейся модели для HUD и выбора цели
    equipment.ts        # data-модель снаряжения/лута: предметы, ограничения по классам,
                        #   бонусы статов, condition unlocks, rollLootItems()
    hotkeys.ts          # player-facing labels/copy для физических хоткеев из inputSystem
    inputSystem.ts      # ввод: active battle entity, Tab — цель выбранного героя,
                        #   Space + KeyQ…KeyT — manual actions, Digit1…Digit5 — выбор героев,
                        #   клик мышью по Canvas
    enemyViewModel.ts   # чистый Content Catalog contract для enemy display facts:
                        #   EnemyViewModel / EncounterViewModel, summary, duplicate-name
                        #   aggregation и per-entity fallback без DOM/runtime ECS
    heroActionViewModel.ts # чистый Progression/Automation display contract:
                        #   авто-атака, base skills, tree-granted active skills и
                        #   passive attribute effects для Workshop/prep/editor surfaces
    prepViewModel.ts    # чистый Planning / Preparation contract:
                        #   PrepSessionState reducer, PrepViewModel builder,
                        #   party-card state, focus/selection/mode/start eligibility
    levelManager.ts     # менеджер уровней: пачка из roster, победа/поражение, прогрессия,
                        #   материализация снаряжения/новых рекрутов, Эссенция, unified result flow,
                        #   BattleSummary adapter для result/replay/reward entrypoints,
                        #   bounded skip-simulation, result-entrypoints для replay,
                        #   праздник первой авто-победы, auto-grant single-loot и Chapter 2
                        #   balance anchors для L7-L10 content curve
    worldMap.ts         # World Map manager: node states,
                        #   availability/progression/comeback helpers and
                        #   automate_rpg_worldmap_v1 persistence; state facade
                        #   over pure graph facts from worldMapCatalog.ts
    worldMapCatalog.ts  # pure Content Catalog facts for world map graph:
                        #   node ids/types, unlock parents, main/side placement,
                        #   lessonTag/comebackTargetNodeIds/rewardLink metadata
    postBattleRewards.ts # Rewards/Post-Battle contract: PostBattleRewardPlan,
                         #   RewardApplicationResult, RewardSummaryViewModel
                         #   и shared auto-grant single drop vs real choice
    workshopAttention.ts # pure Workshop attention view-model: per-hero counts
                         #   of unspent skill points and compatible free items;
                         #   no recommended node/item selection
    replayPlayer.ts     # восстановление состояния replay по событийному логу без ECS-снапшотов
    replayRecorder.ts   # запись последнего боя/серии в память до старта следующего боя
    scriptEngine.ts     # движок скриптов: v1/v2 compat + v3 independent rules,
                        #   target priorities (P1/P2/P3), one-action arbitration
                        #   и debug contract для flow/editor UI
    scriptRuleAnalyzer.ts # чистый pre-battle analyzer правил: suggestions,
                        #   warnings/impossible reasons по script data + skill metadata,
                        #   без DOM и live ECS evaluation
    storageRegistry.ts # typed Persistence registry/constants: localStorage keys,
                        #   ownerDomain, version, reset/migration policy, scope
    ruleTemplates.ts    # чистые фабрики стартовых наборов правил
    scriptLibrary.ts    # пресеты скриптов по персонажам, хранение в localStorage
    skillTree.ts        # Progression/Profile catalog: stable skill node ids,
                        #   branch depth/cost/prerequisite schema, unlock grants,
                        #   branch ascension costs/effect metadata,
                        #   unlockedNodes/branchAscension migration normalization
                        #   and orphaned unknown node preservation for save compatibility
    roster.ts           # ростер: CharacterDef/State, XP, level-up, бонусы, ownedItems,
                        #   equipment per hero, Эссенция и покупка рекрутов; синглтон `roster`
    titleFlow.ts        # чистая модель стартового меню титула: действия Continue / New Game / Sandbox
  render/
    battleBackground.ts # процедурный фон боя по biome/seed; многослойная сцена и детали глубины
    characterAnimation.ts # чистые хелперы поз атаки; guard получает отдельную кинематику меча/щита
    characterRenderer.ts # Pixi-силуэты персонажей и локальные idle/attack/spell-анимации по `charType`
    damageNumbers.ts    # всплывающие числа урона/лечения
    renderSystem.ts     # Pixi.js: синхронизация ECS → Graphics, фон, контактные тени, HP-бары, имена
    sceneLayout.ts      # чистые константы и геометрия сцены: земля, горизонт, тени под ногами
    visualCatalog.ts    # Graphics / Visual Assets contract: visualId/renderKind,
                        #   preview variants и gallery inventory для production renderer path
  ui/
    equipmentScreen.ts  # секция снаряжения в preparationScreen: слоты, совместимые предметы, сводка бонусов
    feedbackButton.ts   # глобальная кнопка фидбека: форма, screen/levelId context и отправка через analytics tracker
    heroPortraits.ts    # процедурные SVG-портреты героев для титула и Мастерской
    uiManager.ts        # DOM-интерфейс: скорость времени, battle-controls, кликовые вкладки, слоты кулдаунов
                        #   + текущее screen/levelId context для фидбек-канала
                        #   + planning-режим: fillPartyTabForPrep заполняет #tab-party prep-карточками,
                        #     #battle-script-panel.planning-mode + initRightPanelResizeHandle
                        #     (persist ширины в playerSettings.prepRightPanelWidth)
    arenaPrepScreen.ts  # planning-overlay поверх живой сцены: выбор состава через #tab-party,
                        #   inspector героя в #battle-script-flow (mode-aware: manual=статы,
                        #   auto=+priority editor+templates), hover-card угрозы на canvas.
                        #   Layout-контейнеры принадлежат uiManager+index.html, не overlay.
    postBattleOverlay.ts # единый post-battle overlay: итоги, статистика, трофеи, рост, replay
    lootScreen.ts       # рендер выбора трофея внутри post-battle overlay
    nodeEditor.ts       # нодовый редактор: вставляется в #tab-script, правила, запуск/стоп,
                        #   подсветка ноды; два вида: «≡ Список» / «⤷ Поток»;
                        #   в бою read-only, по умолчанию Поток
    scriptEditorSurface.ts # explicit host contract for editable script surfaces:
                        #   lock/read-only snapshot, normalized get/commit and
                        #   immediate active-preset persistence for Workshop/prep
    flowRenderer.ts     # renderFlowDiagram(rules, container, charId?) — используется
                        #   nodeEditor и preparationScreen; charId нужен для имён скиллов
    sandboxScreen.ts    # конфигуратор тестового боя без прогрессии
    objectiveTracker.ts # живой DOM-трекер необязательных задач уровня
    replayScreen.ts     # таймлайн последнего боя: play/pause/seek, события, flow-вид правила
    scriptEditorControls.ts # общий DOM-слой редактора скриптов: priority rows,
                        #   condition/action controls и read-only priority contract
    prepSharedControls.ts # общие builders для экранов подготовки к бою:
                        #   createThreatCard(enemy, mode) — единственный рендерер
                        #   карточки угрозы (scene hover-card на canvas; compact chip
                        #   убран из правой панели в Sprint 42 D); arena-prep и
                        #   будущий sandbox-prep используют его
    preparationScreen.ts # DEPRECATED (Sprint 42 G): старый modal-экран подготовки.
                        #   Игра использует arenaPrepScreen. Файл оставлен как testing
                        #   entrypoint для E2E (target-priority-and-actions.spec.ts).
    titleScreen.ts      # титульный экран Writ: логотип, one-liner, стартовые кнопки и живой фон
    visualGalleryScreen.ts # dev-gallery `?gallery=visuals`: все visual catalog
                        #   entries/variants через production CharacterRenderer/EntityStatusLayer path
    worldMapScreen.ts   # World Map presentation: renders node graph/detail panel
                        #   from worldMap/view-model facts and stable
                        #   data-world-map-* hooks; does not own availability,
                        #   comeback routing or reward facts.
    workshopScreen.ts   # полноэкранная Мастерская: ростер, деревья, найм рекрутов
                        #   за Эссенцию, список действий героя и вкладка script через
                        #   shared script editor controls + scriptLibrary
    tooltipSystem.ts    # одноразовые контекстные подсказки; show(id, text, anchorEl?)
                        #   fade-in, 6с, клик; seen-state в localStorage (tip_seen_<id>)
    tutorialSpotlight.ts # shared guided overlay cutout: four dim rectangles around
                         #   target, target remains bright/readable; used by
                         #   first-order and prep automation lessons
  main.ts               # точка входа: инициализирует системы, запускает game loop
```

## Структура server/

```
server/
  receiver.mjs            # private analytics/feedback HTTP receiver:
                          #   validates payloads and appends NDJSON records
  analyticsValidation.mjs # `/e` payload guardrails for funnel events and
                          #   compact battle_completed telemetry
  funnel.mjs              # offline launch funnel report over events.ndjson
  battle-report.mjs       # offline balance report over battle_completed:
                          #   chapter/level/cohort filters, story-only default,
                          #   win/duration/HP/manual/auto/retry metrics and
                          #   agent-readable table/JSON output
```

## Planned campaign → siege → strategy boundaries

Новый цикл реализуется последовательно и не меняет действующие owners до
соответствующего dev-спринта:

- **Campaign Content:** pure authored campaign/encounter catalog хранит ids,
  enemy facts, preview и balance data. `WorldMapManager` хранит только mutable
  state рукотворной campaign map; catalog не хранит runtime state.
- **Battle Session:** discriminated mode contract задаёт input, reward,
  persistence, result route и telemetry policy для story/sandbox/siege.
  Он оркестрирует существующий единый ECS/BattleSystem, но не является вторым
  combat runtime.
- **Siege:** `SiegeDefinition` + pure phase/run reducer композируют обычные
  encounters и typed objectives/events. Siege id не ветвит BattleSystem/UI;
  успешный `SiegeOutcome` передаётся Castle domain как idempotent capture.
- **Squad/Doctrine:** squad хранит stable id, members и ссылки на канонические
  CharacterScript/doctrine facts. Progression/Profile остаётся владельцем
  героев, предметов и scripts; ScriptEngine остаётся единственным evaluator.
- **Strategy world:** отдельные immutable `WorldTemplate`/`GeneratedWorld` и
  mutable `DomainWorldState` не расширяют campaign `WorldState`. Pure generator
  принимает seed + generator version; save хранит их и snapshot изменённого
  мира, поэтому обновление генератора не перестраивает старый мир.
- **Castle/Operations/Economy:** versioned StrategySave aggregate владеет
  замками, ресурсным ledger, buildings/queue, squad assignments и operations.
  Recruit/craft services используют canonical roster/equipment ports без копии
  inventory. Causal domain-event ledger связывает реакцию мира с породившей её
  command/action; UI строит только read projections.

Порядок внедрения: characterization и catalog → BattleSession → authored
Главы 3–4 и doctrine → reusable siege → capture/StrategySave → fixed-world
Castle MVP → seeded region → army/repeated siege. До появления конкретных
модулей это план owners, а не описание уже доступного runtime.

## Архитектурные решения

Долгоживущие системные инварианты фиксируются в [`docs/architecture/decision-log.md`](architecture/decision-log.md). Design-doc описывает фичу и success-метрику; decision-log фиксирует, какое архитектурное правило теперь действует, где оно проверяется и не было ли решение `superseded`/`abandoned`.

Системные задачи проходят статус `needs-architecture` перед `ready`: архитектор добавляет в design-doc раздел «Архитектурный план», а tech-lead не запускает dev, пока architecture gate не пройден.

Целевая карта доменов и правила владения фактами описаны в [`docs/architecture/domain-map.md`](architecture/domain-map.md). Если новая фича начинает считать, форматировать или показывать один и тот же факт в нескольких местах, сначала сверить owner domain и контракт в domain map.

## ECS

Синглтон `ecs` из `core/ecs.ts`. Компоненты — plain objects, добавляются и читаются по строковому ключу.

Ключевые компоненты:

| Компонент | Описание |
|-----------|----------|
| `transform` | позиция и размер на Canvas (x, y, width, height, color) |
| `health` | current / max HP |
| `stats` | atk, def, attackCooldown (в секундах) |
| `cooldown` | текущий и максимальный кулдаун базовой атаки |
| `skill` | навык (тип `attack`, `heal` или `taunt`, значение, кулдаун); у врагов и Лекаря/Паладина |
| `activeSkills` | список активных скиллов (`ActiveSkillEntry[]`): id, name, icon, cooldown, currentCd; только у Стрелка |
| `target` | `targetId: string \| null` — кого атакует/лечит сущность |
| `faction` | `side: 'player' \| 'enemy'` |
| `name` | отображаемое имя |
| `statusEffects` | `StatusEffectsComponent { effects: StatusEffectInstance[] }` |

## Формула урона

```
DMG = ATK * 100 / (100 + DEF)
```

Тик логики боя: 0.1с (10 Hz). Рендер: 60 FPS через Pixi.js ticker.

## Ростер персонажей и снаряжение

| Персонаж | HP | ATK | DEF | КД | Скилл | Разблокировка |
|----------|----|-----|-----|----|-------|---------------|
| Лира (Стрелок) | 200 | 12 | 8 | 1.2с | Точный выстрел, Залп | с начала |
| Фрея (Лекарь) | 80 | 5 | 3 | 2.0с | Лечение 20% HP союзника, КД 4с | после ур.1 |
| Эйтан (Паладин) | 300 | 8 | 20 | 1.8с | Провокация (все враги на него), КД 6с | после ур.3 |
| Зара (Маг) | 110 | 18 | 4 | 1.9с | Ядовитый болт; дерево открывает `firestorm` | за Эссенцию |
| Кайос (Берсерк) | 240 | 20 | 6 | 1.4с | Яростный удар; лечится ударами на низком HP | за Эссенцию |
| Грим (Некромант) | 140 | 11 | 8 | 1.8с | Костяной страж; дерево открывает `weakening_hex` | за Эссенцию |

XP-пороги: `100 * level^1.5` (100 / 282 / 519 / …). XP за победу: уровень × 50.

Спринт 20 добавил в `CharacterState`:
- `equipment: { weapon, armor, relic }`
- общий `ownedItems[]` в ростере, который сохраняется вместе с прогрессом в `localStorage`

Спринт 21 добавил:
- `essence` в общем прогрессе
- новых покупаемых рекрутов; авто-анлок по уровню остался только у героев Главы 1

Спринт 27 добавил:
- `firstAutoWinShown` в профиле — праздник первой авто-победы не повторяется и мигрирует старые сейвы в «уже видено»

Спринт 78 добавил:
- `firstOrderConfirmed`, `targetPriorityLessonSeen`, `reactiveHealLessonSeen` в
  профиле — durable guided onboarding flags for `manual-lite -> first order ->
  target priority -> reactive heal`. Старые сейвы с уже открытой автоматизацией
  мигрируют эти шаги в seen, чтобы не входить в новый onboarding задним числом.
- Первый приказ — настоящий `CharacterScript` из `ruleTemplates` и
  `scriptLibrary`, не отдельное tutorial-only представление.
- `firstAutoWin` больше не привязан к старому L4-only gate: L1 с ручным вводом
  не празднуется, первая следующая story script-победа без ручного ввода может
  показать праздник.

Спринт 52 добавил:
- `consecutiveLossesByLevel: Record<number, number>` в профиле — consecutive losses per level (Progression/Profile domain state). Инкрементируется при проигрыше на уровне (`recordLoss`), сбрасывается при победе на нём (`recordVictory`). Persistится в `automate_rpg_roster_v1`. При 2+ loss-streak `levelManager.handleDefeat` меняет `primaryLabel` на «В мастерскую» (даже без `nextWorkshopAction`), направляя к усилению, но не блокируя main path (decision-log 2026-06-25).

Sprint 69 добавил:
- `SkillNode.depth`, `cost.skillPoints`, `prerequisiteId` в `skillTree.ts`;
- `normalizeUnlockedNodes()` для загрузки старых `CharacterState.unlockedNodes`;
- `CharacterState.orphanedUnlockedNodes?: string[]` — unknown old node ids не
  удаляются молча при migration, а сохраняются рядом с нормализованным списком;
- Лира получила depth-5 vertical slice (`accuracy`, `volley`, `shadow`) с
  новыми active skills `piercing_shot` and `pinning_shot`, которые идут через
  тот же Progression/Automation contract, что Workshop/prep/editor/battle.

Sprint 72 добавил:
- `CharacterState.branchAscension: Record<branchId, step>` в существующий
  `automate_rpg_roster_v1` profile payload;
- `skillTree.ts` owns branch ascension costs `80/120/180`, max 3 steps,
  capstone-depth-5 availability helper, branch-style effect metadata and
  `normalizeBranchAscension()`;
- `Roster.ascendBranch()` spends Essence and persists the selected branch step.
  The MVP is progression-visible only: Workshop displays the effect, but combat
  runtime and Chapter 2 balance do not consume ascension steps yet.

После победы над Маршалом бездны открывается глава «Ледяной венец». При загрузке пройденной второй главы карта восстанавливает доступ к третьей главе. Старые рекорды удалённого режима не влияют на прогресс. Повтор хранится в памяти и очищается при старте следующего боя.

В WRIT 3D [граф навыков](design/reference/skill-graph.md) и [примерка](design/reference/gear-3d.md) читают тот же ростер. [Время действия](design/reference/battle-rhythm.md) измеряется в игровых секундах. В сюжетных боях первых трёх глав перемещение не меняет исходную расстановку в ECS. [Музыка и эффекты](design/reference/score.md) используют Web Audio и не влияют на время симуляции.

В [четвёртой главе](design/reference/storm-front.md) и [личных испытаниях](design/reference/hero-trials.md) при наличии умения с `windup` движок создаёт `TacticalField`. Компонент `fieldUnit` хранит положение в плоскости XZ, цель движения и замах. Общий таймер прерывания принадлежит бою. [Манёвры](design/reference/field-orders.md) доступны через обычные правила ScriptEngine. Время подготовки удара, точки попадания и перемещение определяются в BattleSystem в игровом времени, включая ускорение и пропуск. Arena читает эти координаты и проецирует их в `presentedTransform` для выбора бойца.

[Лагерь](design/reference/living-camp.md) использует состояние roster и worldMap. Диалог возвращает маршрут в мастерскую и идентификатор героя. [Торговля и возвышения](design/reference/forge-merchant.md) изменяют состояние через roster. Эффекты возвышения вычисляются из сохранённых ступеней. [Подготовка](design/reference/arena-briefing.md) и LevelManager независимо учитывают ограничение состава личного испытания.

Материализация идёт в два шага:
- `roster.getEffectiveStats(charId)` учитывает базовые характеристики, ступени возвышения и снаряжение
- `levelManager` переносит их в ECS при создании партии и добавляет `equipmentVisual`

Стрелок имеет стартовые `activeSkills` (`precise_shot`, `volley`).
Лекарь/Паладин и рекруты имеют базовый `SkillComponent`; tree-навыки других героев добавляются в `activeSkills`.
В ручном режиме выбранный active hero определяет, чья базовая атака и skill slots выполняются.

## Карта мира и граф уровней

`worldMapCatalog.ts` является pure Content Catalog для карты мира: хранит
`WorldNode` facts, unlock parents, main/side placement and route metadata
(`lessonTag`, `comebackTargetNodeIds`, `rewardLink`). `worldMap.ts` остаётся
stateful facade: хранит `NodeState`, unlock helpers, `getSuggestedMainPathNode()`,
comeback selectors and localStorage key `automate_rpg_worldmap_v1`.
`worldMapScreen.ts` только рендерит состояние карты and detail panel;
`levelManager.ts` стартует выбранный node through
`loadLevel(levelId, selectedCharIds, displayName, nodeId)` and uses
`currentNodeId` in result flow.

Boundary for branching routes:

- graph topology, node ids, node types, unlock conditions, main/side/comeback
  relations and route lesson metadata are Content Catalog facts;
- `WorldMapManager` owns only node-state transitions and persistence;
- `levelManager` owns battle/session orchestration and may consume map/profile
  facts to build post-battle next-step metadata, but does not own map
  availability;
- `postBattleRewards.ts` owns reward math and `RewardSummaryViewModel`; map
  comeback hints are flow metadata, not a second reward pipeline;
- `worldMapScreen.ts` must not infer availability or comeback targets from DOM
  labels, colors, row/column layout or local UI memory.

Sprint 73 extracts graph/catalog facts into `worldMapCatalog.ts`, while
`worldMap.ts` remains the public state/persistence facade. Existing Chapter 1
linear path, no-mandatory-side/farm rule, comeback link validity and save
compatibility stay protected by world-map tests.

## Режимы управления

**Ручной режим** (скрипт не запущен): все сущности с компонентом `charId` + `side === 'player'` пассивны и действуют только через manual input. `InputSystem` хранит одну active battle entity: `Space` запускает базовую атаку выбранного героя, `KeyQ/KeyW/KeyE/KeyR/KeyT` запускают его skill slots, `Tab` и клик по врагу меняют цель выбранного героя. `Digit1`…`Digit5` выбирают героев 1-5 только в battle mode и не срабатывают в `input/select/textarea`. Тестовые сущности без `charId` продолжают авто-атаковать — тесты не ломаются.

**Режим автозапуска**: `PrepResult.autoMode` → `pendingAutoMode` в `main.ts`. В `onPartyCreated`, если `pendingAutoMode === true` → `scriptEngine.start()` + `nodeEditor.syncUI()`. В `onBeforeLoad` всегда вызывается `scriptEngine.stop()`.

`battleSystem` дополнительно считает `manualInputUsed` только по боевому ручному вводу: атака, скилл, смена цели `Tab` и клики по полю. Это превращается в `wonWithoutInput` при победе и используется спринтом 27.

## Нижняя панель

`#bottom-bar` имеет `position: fixed; bottom: 0` — **перекрывает** игровую область, не сжимает. Canvas занимает всё пространство ниже top-bar.

Три вкладки переключаются кликом:
- `#tab-skills` — слоты скиллов текущего персонажа
- `#tab-script` — нодовый редактор
- `#tab-party` — список союзников с HP-барами

Интерфейсные hotkeys для `Q/W/E` временно отключены: эти физические клавиши зарезервированы под manual skill slots.

**Конвенция хоткеев**: всегда `e.code`, не `e.key` — не зависит от раскладки клавиатуры.

## Canvas и координаты

Canvas занимает `#game-container` (flex: 1), Pixi инициализирован с `resizeTo: window`. Логические координаты Pixi = `window.innerWidth × window.innerHeight`.

**При hit-testing кликов** необходимо учитывать масштаб:
```ts
const dpr = window.devicePixelRatio || 1;
const scaleX = (canvas.width / dpr) / rect.width;
const scaleY = (canvas.height / dpr) / rect.height;
const x = (e.clientX - rect.left) * scaleX;
const y = (e.clientY - rect.top) * scaleY;
```

## Управление временем

`uiManager.timeScale` — множитель (0 = пауза, 1x, 2x, 4x, 8x). `deltaTime` в game loop умножен на него. При `timeScale === 0` тик пропускается целиком.

## ScriptEngine — блочная грамматика

Типы данных в `scriptEngine.ts`:
- `Rule { id, enabled, condition, conditions?, action, label? }`; `conditions` соединены AND, максимум 2
- `TargetPriorityRule { id, enabled, selector, label? }` — отдельный список `P1/P2/P3`
- `ConditionBlock { subject, predicate, param }`
- `ActionBlock { type, param }`
- `ScriptAction { type, param, ruleId }` — возвращается из `evaluateScript`
- `CharacterScript` — либо `version: 2` с `targetPriorities[] + rules[]`, либо `version: 1` legacy-скрипт только с `rules[]`

`ConditionSubject`: `skill | current_enemy | any_enemy | ally | self`  
`ConditionPredicate`: `is_ready | exists | has_class | hp_below | hp_above | has_skill_tag | has_status | has_attack_type | applies_status`
`ActionType`: `attack | use_skill | switch_target | wait`

**Версионная логика `evaluateScript`**:
- `version: 3` — default для новых скриптов/templates: сначала выбирает priority target по `P1/P2/P3`, затем независимо оценивает все enabled action rules, собирает matched candidates и resolver выбирает максимум одно действие за тик;
- `version: 2` — compat: сначала выбирает priority target по `P1/P2/P3`, затем возвращает первое сработавшее action-правило;
- legacy `version: 1` — compat двухпроходный режим: pass 1 применяет `switch_target`, pass 2 строит `path[]` и возвращает первое сработавшее action-правило.

`version: 1/2` не мигрируют silently: `normalizeCharacterScript` сохраняет входную версию, `scriptLibrary` пишет её в существующий ключ `automate_rpg_script_library_v1`, replay snapshots тоже остаются в своей версии. Редактор показывает compat banner и v3 migration preview; применение v3 — только явным действием пользователя.

**v3 action arbitration:** active-action budget остаётся один `ScriptAction` на entity tick. `battleSystem` не получает очередь действий и не исполняет `skill+attack` в один тик героя. Resolver ranks: `urgent_support` > `defense_control` > `offense_skill` > `basic_attack` > `wait`; внутри одного rank tie-breaker — порядок rules с debug reason `same_rank_tie_by_rule_order`. Неисполнимые candidates не блокируют fallback: причины `skill_on_cooldown`, `skill_unavailable`, `no_valid_target`, `basic_attack_on_cooldown`, `switch_target_unsupported_v3`.

**v3 condition-matched target (F-41):** `createActionCandidate` для `attack`/enemy-target `use_skill` использует target из condition match (`any_enemy has_class/...`), если condition вернул matched entity. Приоритет target: `conditionTargetId` (если жив) > `TargetComponent.targetId` (canonical) > null. `ScriptAction` несёт optional `targetId`; `battleSystem.executeScriptAction` временно подставляет его в `TargetComponent` на время исполнения action, затем восстанавливает canonical. `TargetComponent.targetId` НЕ мутируется condition match — только временный override на время исполняемого action. `resolvePriorityTarget` остаётся canonical механизмом выбора default target.

Debug contract: `scriptEngine.getLastEvaluationDebug(entityId)` возвращает `selectedPriorityId`, `selectedTargetId/name`, `prioritySteps`, `ruleSteps`, `matchedRuleIds`, `candidateActions`, `selectedAction`, `arbitrationReason`, `rejectedCandidates`. Старые getters (`getLastEvaluatedPath`, `getActiveRuleId`, `getSelectedPriorityId`) остаются совместимыми projections для UI и v1/v2.

**CHAR_SKILL_DEFS**: `Record<string, SkillDef[]>` по charId — используется в UI до создания ECS-сущностей.

Некоторые условия могут открываться не только деревом навыков, но и экипировкой. `scriptEngine` читает это через `roster.hasEquipmentConditionUnlock(...)`, поэтому статусы вроде `marked`/`shield` могут становиться валидными условиями редактора от предмета.

**SWITCH_TARGET_PARAM_OPTIONS**: поле `key` на каждом варианте — используется как `<option value>` вместо индекса, чтобы перестановка не портила сохранённые правила.

## Статус-эффекты

`stun | shield | burn | poison | marked | rallied | regeneration | weakened` — компонент `StatusEffectsComponent { effects: StatusEffectInstance[] }`.

- `appliesStatus?: {type, duration, power?}` на `SkillComponent` — накладывает статус при попадании (только при `damage > 0`)
- Stun блокирует ВСЕ атаки: авто, ручные
- Shield поглощает урон через `applyShieldAbsorb()` — вызывается во всех путях нанесения урона
- DoT (burn/poison): `power` = урон/тик, тикает в `processActions()`
- `weakened` снижает исходящий урон носителя и повышает входящий
- Эффекты снаряжения используют те же статусы: стартовый `shield`, on-hit `marked`, бонусы к урону по дебаффам, лечение на skill-use/kill, cap входящего урона

## Теги скиллов

`SkillTag`: `heal | buff | debuff | aoe | taunt | dot | summon`.  
Поле `tags?: SkillTag[]` на `SkillComponent`. Все скиллы с `type: 'heal'` имеют `tags: ['heal']`.  
Предикат `has_skill_tag` доступен для `current_enemy` и `any_enemy`.

## Тип атаки

`AttackType = 'melee' | 'ranged' | 'magic'` — поле `attackType?` на `CharacterClassComponent`.  
Предикат `has_attack_type` для `current_enemy` и `any_enemy`.  
Warn если `attackType` задан без `characterClass` в EnemyConfig.

## Паттерн tooltipSystem

Триггеры привязаны к **контексту**, а не к общим UI-событиям:
- `open_editor` — только в `preparationScreen` (не в `uiManager.switchTab`)
- `first_battle` / `first_win` — только в ручном режиме: проверять `!pendingAutoMode`
- `first_death`, `healer_unlock` — через callbacks battleSystem / из levelManager

## Тесты

Покрыта чистая логика без DOM-зависимостей. Файлы в `src/tests/`:

| Файл | Что тестируется |
|------|-----------------|
| `ecs.test.ts` | Создание/удаление сущностей, компоненты, `reset` |
| `battleSystem.test.ts` | Формула урона, кулдауны, авто-цель при смерти, лечение, activateSkill |
| `battleSummary.test.ts` | Immutable BattleSummary contract: clone/freeze, runtime adapter flags/objectives/stats/party HP/D5a traces |
| `battleTelemetry.test.ts` | `BattleSummary -> battle_completed` payload shape, trace aggregation and runtime-id/name redaction |
| `combatStats.test.ts` | Агрегация статистики боя и статус задач уровня |
| `levelManager.test.ts` | Переходы уровней, прогрессия и боевые экраны на чистой логике |
| `worldMap.test.ts` | Доступность узлов карты, main path без обязательного side/farm, persistence/migration |
| `worldMap.test.ts`, `levelManager.test.ts` | Открытие главы «Ледяной венец», тактики и фазы королевы |
| `replayPlayer.test.ts` | Восстановление replay-state и timeline marks |
| `ruleTemplates.test.ts` | Стартовые шаблоны правил и их состав |
| `scriptEngine.test.ts` | Все условия, evaluateScript, двухпроходная логика, activeRuleId |
| `scriptLibrary.test.ts` | Пресеты скриптов в localStorage и операции над ними |
| `equipment.test.ts` | Чистая логика предметов: ограничения, занятость, бонусы, rollLootItems |
| `roster.test.ts` | CharacterState, XP, level-up, бонусы, разблокировка |
| `workshopAttention.test.ts` | Pure attention-state counts for Workshop skill points and compatible equipment |
| `sceneLayout.test.ts` | Геометрия сцены боя: горизонт, склон, контактные тени |
| `characterAnimation.test.ts` | Чистые позы анимации атаки, включая guard override |
| `visualCatalog.test.ts` | Полнота Graphics catalog: герои, story enemy `charKind`, summon visual ids и gallery inventory |
| `worldMap.test.ts` | Цепочка открытия узлов карты мира, включая Главу 2 |
| `postBattleRewards.test.ts` | Чистая логика post-battle лута: auto-grant single drop vs выбор |
| `funnelHooks.test.ts` | Локальный event-bus funnel-событий (`editor_opened`, `first_auto_win`, `chapter1_complete`) |
| `track.test.ts` | Чистая логика analytics tracker: anonId/sessionId, funnel дедуп, repeatable battle_completed, no-track, буфер/ретрай, session_end, feedback delivery |
| `server/analyticsValidation.test.mjs` | Server `/e` validation for funnel and compact `battle_completed` payloads |
| `server/battle-report.test.mjs` | Offline battle report filters and metrics: Chapter/level rows, cohorts, `too_easy`/`wall`/`low_sample`/`skip_noise` notes |

Не тестируется напрямую (зависят от Canvas/Pixi): `RenderSystem`, `CharacterRenderer`, `BattleBackground`, `InputSystem`.
