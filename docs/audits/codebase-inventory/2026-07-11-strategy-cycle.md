# Codebase inventory — 2026-07-11 — strategy cycle

## Scope

- Цель: read-only инвентаризация перед циклом «Главы 3–4 -> осада -> процедурная стратегическая песочница с замками».
- Источники/команды: `docs/active-sprint.md`, `docs/ARCHITECTURE.md`, decision log, backlog/reference design-docs, `find src`, `rg`, `wc -l`, `git log -80 --name-only`, `git worktree list --porcelain`, unit/E2E inventory.
- Ограничения анализа: продуктовый код и задачи спринта не менялись; тесты и браузерный прогон не запускались, поскольку аудит проверяет ownership и готовность boundaries, а не playability текущего билда.
- Naming exception: основной отчёт `2026-07-11.md` уже занят отдельным post-merge аудитом, поэтому этот scoped run сохраняется с суффиксом вместо перезаписи истории.

## Major systems

- **Campaign/content:** восемь сюжетных уровней Глав 1–2 и вся их materialization, objectives, rewards и часть enemy mechanics живут в `src/core/levelManager.ts`; карта/граф вынесены частично в `worldMapCatalog.ts`, persisted state и unlock logic — в `worldMap.ts`.
- **Battle/tactics:** единый ECS runtime (`ecs`, `battleSystem`) + per-character automation (`scriptEngine`, `scriptLibrary`, shared editor controls). Уже есть target priority, conditions, statuses, summons, boss phases, equipment effects, replay/trace contracts и optional objectives — это подходящая база для учебных тактических комбинаций Глав 3–4.
- **Reusable battle modes:** story, sandbox и endless уже сходятся в `levelManager`; `endlessModeManager` даёт seed-like procedural wave plans, отдельный HUD/result и режим без мутации progression. Это полезный precedent для осады, но не готовый общий mode/session contract.
- **Meta progression:** `roster.ts` уже владеет героями, XP/skill trees, essence, recruit purchase, inventory/equipment и persistence; Workshop показывает recruits/skills/equipment/scripts. Экономики замка, строительства, крафта, отрядов/армий и world reaction model нет.
- **World/meta presentation:** `worldMapCatalog` + `worldMap` + `worldMapScreen` дают статический граф узлов и сохранение completion. Процедурных территорий, ownership, гарнизонов, замков и причинно-следственной симуляции мира нет.
- **Narrative:** `narrativeManager` — маленький статический каталог событий только для контента Главы 1. Он не является world-reaction/event simulation boundary.

## Duplicate or overlapping responsibilities

| Severity | Area | Evidence | Risk | Suggested owner |
|----------|------|----------|------|-----------------|
| P1 | Session/mode orchestration | `levelManager.ts` (1876 строк) содержит story/sandbox/endless lifecycle, content, materialization, results/rewards/replay; `main.ts` (842) отдельно ветвит endless prep/result/map transitions | Добавление осады как ещё одной ветки закрепит mode-specific `if` в двух hotspots и затруднит повторное использование режима | Architect / Application Shell |
| P1 | Campaign vs strategic world state | текущий `WorldState` моделирует только node state/current chapter; backlog `expeditions` предлагает расширять тот же `worldMap` регионами | Линейный unlock graph и процедурная территориальная симуляция могут стать двумя несовместимыми смыслами одного singleton/save | Architect / World Domain |
| P1 | Encounter generation | статические `EnemyConfig` находятся внутри `levelManager`; procedural wave composition отдельно в `endlessModeManager`; `expeditions` предлагает третий `encounterPool` | Три генератора начнут расходиться по budget, scaling, enemy facts и balance tests | Combat Content / Balance |
| P2 | Hero group concepts | battle party — массив `selectedCharIds`, endless records ключуются составом, scripts сохраняются на героя | Если «отряд» и «армия» будут добавлены прямо поверх этих массивов, появятся дубли состава/тактики без stable `SquadDefinition` | Progression + Tactics |
| P2 | Equipment economy | `equipment.ts` отвечает за catalog/loot, `roster.ts` — ownership/equip/currency, Workshop — прямые mutations singleton | Крафт/улучшение и замковая экономика легко создадут второй inventory/currency path | Progression / Economy |
| P2 | Old prep surface | `preparationScreen.ts` остаётся deprecated testing entrypoint рядом с production `arenaPrepScreen` | Новые squad/siege tests могут случайно закрепить не-production UI | Planning / Test infra |

## Deprecated code paths

- `src/ui/preparationScreen.ts` по-прежнему compatibility-only; новые осадные/отрядные сценарии должны идти через `arenaPrepScreen` и shared editor contracts.
- Script v1/v2 — намеренная save compatibility, не кандидат на удаление при расширении team tactics.
- `docs/design/backlog/chapter-3.md` устарел по путям (`worldMap.ts` вместо `worldMapCatalog.ts`) и предполагает обязательные editor phases, хотя `editor-priority-groups.md` всё ещё draft/backlog.
- `docs/design/backlog/expeditions.md` утверждает «Главы 4–6 не делаем» и обучающую спину Глав 1–3 (~2.5–4ч). Новый продуктовый scope требует четыре главы за час, затем осаду и более глубокую стратегию; старый документ нельзя использовать как готовую спецификацию.
- `docs/design/reference/world-map.md` описывает MVP state «в памяти/IndexedDB позже», тогда как production уже использует versioned localStorage facade и отдельный `worldMapCatalog.ts`.
- `docs/active-sprint.md` в начале всё ещё ссылается на аудит 2026-06-27, хотя index уже указывает 2026-07-11.

## High-risk modules

| File | Signal | Risk for new cycle |
|------|--------|--------------------|
| `src/core/levelManager.ts` | 1876 строк; 17 касаний за последние 80 коммитов | Главы 3–4, siege lifecycle и generated encounters одновременно попадут в один owner |
| `src/core/battleSystem.ts` | 1831 строк | Новые tactical mechanics/осадные объекты могут разрастить central tick вместо composable mechanics/dispatch |
| `src/core/scriptEngine.ts` | 1613 строк | Team tactics может ошибочно превратиться во второй evaluator или сломать per-character save compatibility |
| `src/core/roster.ts` | 994 строки; 12 recent touches | Recruits, squads, crafting и castle economy не должны все стать новыми полями одного profile singleton |
| `src/main.ts` | 842 строки; 16 recent touches | Жанровый переход и новые screens увеличат transition/onboarding callback state machine |
| `src/ui/workshopScreen.ts` | 1165 строк | Castle hub нельзя наращивать как дополнительные вкладки Workshop без отдельного meta-shell boundary |
| `src/core/worldMap.ts` + `worldMapCatalog.ts` | singleton persisted node graph | Формат сохранения стратегического мира требует явной версии/миграции и отделения campaign map от generated world |

## Files changed most often

По `git log -80 --name-only -- src`: `texts.ts` (18), `levelManager.ts` (17), `main.ts` (16), `uiManager.ts` (14), `levelManager.test.ts` (14), `roster.ts` (12), `arenaPrepScreen.ts` (11). Новый цикл пересекает почти все текущие hotspots, поэтому content, mode runtime и meta progression нельзя вести параллельно без предварительных contracts.

## Missing tests for critical flows

- Нет contract tests для общего `GameMode`/battle-session lifecycle; endless защищён собственными unit/E2E, но story/sandbox/endless не проходят одну parameterized matrix.
- Нет pacing/budget guardrail на суммарное прохождение Глав 1–4 за 60 минут и на то, какую тактику вводит/проверяет каждый уровень.
- Нет чистой модели siege objectives (стены/ворота/волны/точки захвата), victory/failure/retreat и повторного использования осады другим замком.
- Нет seed determinism/property tests для generated world/territories/encounters и reachability фиксированных boss/castle anchors.
- Нет save migration tests для перехода `campaign -> castle/strategy` и нескольких procedural worlds/runs.
- Нет contracts для persistent squad definitions, назначения героев в несколько групп и привязки тактики/экипировки без двойного владения.
- Нет экономики: construction queue, upgrade prerequisites, resource ledger, crafting recipes/upgrade invariants; соответственно нет unit tests на отсутствие отрицательных ресурсов/дублирования предметов.
- Нет world-reaction event ledger/read model, который мог бы объяснить игроку причинную реакцию мира.

## Candidate refactors

1. **Сначала `levelCatalog` extraction** из уже готового backlog-плана. Owner: Architect/Core. Риск низкий, снимает conflict между authored Главами 3–4 и runtime.
2. **Ввести общий `BattleSession`/mode adapter** для story/endless/sandbox, затем спроектировать siege как composition objectives + encounter phases, а не четвёртый runtime. Owner: Architect/Application Shell.
3. **Разделить карты:** immutable authored campaign catalog, procedural `WorldDefinition(seed)`, mutable `WorldState`; persistence через registry/repository с version/migration. Owner: World Domain.
4. **Один encounter budget/composition contract** поверх enemy catalog; authored levels, endless, siege reinforcements и generated territories получают разные policies, но не копируют materialization. Owner: Combat Content/Balance.
5. **Ввести stable `SquadDefinition`** (`id`, members, tactic/script references, equipment policy) до UI армий. Не переносить evaluation из `scriptEngine`; team tactics должна компилироваться/маршрутизироваться в существующие character scripts. Owner: Tactics + Progression.
6. **Отдельный Castle/Settlement domain**: buildings, resources, queues, recruit/craft services и reportable events; Workshop переиспользуется как leaf surfaces, но не становится владельцем замка. Owner: Economy/Meta.
7. **World event ledger + projections** для «как мир реагирует»: domain events как факты, UI feed/map overlays как read models. Не смешивать с narrative text catalog. Owner: World Domain + Narrative.

## Follow-up routing

- **PM:** переписать продуктовую spine как четыре главы/60 минут с teaching matrix; явно решить судьбу `expeditions` (supersede или reuse части); разбить послеосадный слой на минимальный vertical slice, а не одновременно «полный 4X».
- **Architect:** до dev подготовить boundaries для `levelCatalog`, battle modes/siege, campaign vs generated world/save, squads/tactics, castle economy/events. Зафиксировать transition invariant: один combat runtime и один script evaluator.
- **Tech-lead:** sequencing: extraction/contracts -> Chapter 3 authored content -> Chapter 4 + siege vertical slice -> genre-transition save -> one generated region/castle loop -> economy/crafting depth. Не параллелить правки `levelManager`/`main`/`roster` без выделенных owners.
- **Dev:** новые mechanics добавлять через существующие status/trace/dispatch seams; новые E2E — только production arena prep/shared editor surfaces; каждый procedural generator обязан принимать seed.

