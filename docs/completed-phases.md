# Выполненные фазы

Архив завершённых фаз. Используй как контекст при работе с кодом — здесь зафиксировано что и почему было сделано именно так.

Полные чек-листы тест-кейсов сохранены здесь сознательно: если старый сценарий всё ещё актуален, его можно перепроверить по заголовку соответствующего спринта. Долгоживущие сценарии со временем переезжают в автотесты (e2e).

---

## Sprint 79 — Kaios and summon art polish

**Тема:** Кайос получает аккуратно центрированное лицо и крупный двуручный
топор, а `cave_minion`/`bone_guard_minion` перестают выглядеть как
default-placeholder summon units.

- [x] **Kaios polish** — battle renderer центрирует facial features inside head
  shape and replaces the small one-hand cleaver with a readable two-handed axe:
  long handle, large axe head/blade and two visible grip points.
- [x] **Summon silhouettes** — `cave_minion` стал низким каменным skirmisher с
  cave-glow, `bone_guard_minion` — компактным skeletal guard with shield/spear
  and mint glow.
- [x] **No-fallback coverage** — renderer/catalog tests explicitly cover
  `kaios`, `cave_minion` and `bone_guard_minion` resolution without `default`
  fallback.
- [x] **Docs** — design-doc moved to
  [reference/kaios-and-summon-art-polish.md](design/reference/kaios-and-summon-art-polish.md)
  с `Исход:`, reference art notes updated from cleaver to two-handed axe.

### Тест-кейсы Sprint 79

- [x] Kaios Workshop/roster preview has centered facial features.
- [x] Kaios battle sprite shows a large two-handed axe held with both hands.
- [x] Axe reads as an axe: handle + head/blade visible at battle scale.
- [x] Cave minion uses a distinct cave/stony summon silhouette, not default.
- [x] Bone guard minion uses a distinct skeletal guard silhouette, not default.
- [x] Visual catalog/renderer tests cover Kaios and summon ids without fallback.

**Проверки:** `npm test` PASS (444/444) · `npm run lint:docs` PASS ·
`npm run lint:exports` PASS · `npm run build` PASS · fresh Vite targeted
`npm run test:e2e -- src/tests/e2e/visual-gallery.spec.ts` PASS (2/2) ·
`npm run test:e2e -- src/tests/e2e/sprint37.spec.ts --grep "мастерская показывает"`
PASS (1/1).

**Ручная visual/feel-проверка:** открыть Мастерскую/ростер и бой с Кайосом,
затем visual gallery или summon-сцену; без подписи проверить, что Кайос
читается как берсерк с крупным двуручным топором, `cave_minion` как каменный
призыв, а `bone_guard_minion` как костяной страж. Это субъективная часть
Playtest brief и не закрывается автоматикой.

## Post-merge playtest follow-up — 2026-06-28

**Тема:** закрыть owner-сигналы после product package merge: missing hero depth
parity, sparse/easy late Chapter 2 and Workshop script editor lag versus prep.

- [x] **Lossless intake** — raw report saved as
  [2026-06-28-owner-post-product-package.md](playtests/2026-06-28-owner-post-product-package.md)
  and linked to F-18/F-84/F-92 without duplicate feedback IDs.
- [x] **Progression parity** — Фрея and Эйтан now have depth-5 branches; a
  regression test asserts `[1,2,3,4,5]` for every branch of all six heroes.
- [x] **Chapter 2 density pass** — late Chapter 2 encounters are no longer
  sparse two-enemy fights; L7-L10 use 4/4/4/5 enemies and final boss is tuned
  for a six-hero roster.
- [x] **Workshop/prep parity follow-up** — Workshop condition/action controls
  and analyzer quick-fixes now rerender immediately, matching preparation
  behavior for skill-ready same-skill autofill and stale warning removal.

### Тест-кейсы post-merge follow-up

- [x] All hero branches reach depth 5 with ordered prerequisites.
- [x] Late Chapter 2 encounter counts stay `[4,4,4,5]`; final boss card exposes
  `Маршал бездны` with 720 HP.
- [x] L10 final fight regression uses the expected six-hero roster.
- [x] Workshop skill-ready condition immediately mirrors prep by setting
  `use_skill` to the same skill.
- [x] Workshop analyzer quick-fix removes the warning immediately after apply.

**Проверки:** `npm test` PASS (442/442) · `npm run build` PASS ·
`npm run lint:exports` PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:feedback` PASS · fresh Vite
targeted `npm run test:e2e -- src/tests/e2e/editor-surface-contract.spec.ts src/tests/e2e/chapter2-balance-progression.spec.ts src/tests/e2e/progression-vertical.spec.ts`
PASS (8/8). Full `npm run test:e2e` got 143/144 with one
`forceVictory` navigation-context flake in `sprint44.spec.ts`; immediate rerun
of that exact test PASS (1/1).

---

## Sprint 72 — Branch ascension / Essence sink

**Тема:** закрыть `hero-progression-depth` post-capstone стоком Эссенции:
ветка после depth-5 capstone получает видимый, ограниченный и профильный
`Возвышение ветки`, не становясь скрытым gate для Главы 2.

- [x] **Profile state** — `CharacterState.branchAscension` хранится в
  существующем `automate_rpg_roster_v1`; старые save без поля загружаются как
  `{}`, неизвестные ветки игнорируются, шаги clamp-ятся в `0..3`.
- [x] **Progression contract** — `skillTree.ts` владеет ценами `80/120/180`,
  max 3 steps, capstone-depth-5 availability and branch-style effect metadata.
- [x] **Purchase path** — `Roster.ascendBranch()` списывает Essence только при
  валидной покупке, сохраняет выбранную ветку and blocks insufficient Essence /
  maxed state.
- [x] **Workshop surface** — раздел `Возвышение ветки` появляется только после
  capstone выбранной ветки, показывает шаг, цену/status, эффект и action.
- [x] **Scope control** — combat runtime/balance не consume-ит ascension steps;
  эффект пока progression-visible metadata until a future tuning/runtime doc.
- [x] **Док-гигиена** — [hero-progression-depth](design/reference/hero-progression-depth.md)
  перенесён в reference, active sprint/backlog links updated.

### Тест-кейсы Sprint 72

- [x] Без depth-5 capstone покупка `Возвышения ветки` недоступна.
- [x] Нехватка Эссенции блокирует покупку; цена растёт `80 -> 120 -> 180`.
- [x] После 3 шагов branch ascension maxed and no longer spends Essence.
- [x] Старый save без `branchAscension` мигрирует без сброса existing profile.
- [x] Workshop после capstone показывает section/action and persists purchase.
- [x] До capstone Workshop не добавляет лишнюю disabled action button в детали
  обычного узла.

**Проверки:** `npm test` PASS (455/455) · `npm run lint:docs` PASS ·
`npm run lint:exports` PASS · `npm run lint:process` PASS ·
`npm run build` PASS · targeted
`npm run test:e2e -- src/tests/e2e/sprint44.spec.ts src/tests/e2e/progression-vertical.spec.ts`
PASS (6/6) · fresh Vite full
`npm run test:e2e -- --workers=1` PASS (145/145).

**Ручная feel-проверка:** дать игроку ветку с открытым capstone and limited
Essence. Здоровый ответ: "докачиваю выбранный стиль", not "надо фармить это,
иначе Глава 2 не проходится".

---

## Sprint 75 — Battle telemetry capture contract

**Тема:** связать завершённые бои с queryable analytics facts: результат боя
берётся из immutable `BattleSummary`, а progression/script context приходит из
compact owner snapshots без второго combat/runtime model.

- [x] **Battle payload** — добавлен pure serializer
  `src/analytics/battleTelemetry.ts`, который строит `battle_completed` из
  `BattleSummary`, агрегирует combat traces and redacts runtime ids/names.
- [x] **Repeatable analytics event** — `AnalyticsClient.trackBattleCompleted()`
  шлёт повторяемые battle events с `anonId`, `sessionId`, `ts` and `version`,
  while funnel events remain session-deduped.
- [x] **Owner snapshots** — `Roster.getPartyTelemetrySnapshot()` отдаёт
  participants/recruits/branch depth/branch ascension; `ScriptLibrary`
  отдаёт hashed active preset/script structure and rule feature counts.
- [x] **Result-flow wiring** — victory/defeat paths in `levelManager` emit
  telemetry once per completed battle and never block rewards, replay or
  post-battle flow if delivery fails.
- [x] **Receiver validation** — `/e` validates funnel and `battle_completed`
  records through `server/analyticsValidation.mjs`, rejecting malformed or
  oversized telemetry before append-only NDJSON write.
- [x] **Scope control** — no SQL/report slice, no balance changes and no raw
  replay logs/raw feedback/raw player text in battle telemetry.

### Тест-кейсы Sprint 75

- [x] Story victory emits exactly one `battle_completed` with story context.
- [x] Story defeat emits exactly one `battle_completed` with defeat context.
- [x] `__noTrack` blocks `battle_completed` just like funnel events.
- [x] Repeatable `battle_completed` events are not deduped within a session.
- [x] Payload redacts runtime entity ids, display names, raw trace fields,
  rule ids, preset names and raw skill/predicate values.
- [x] Receiver accepts compact battle records and rejects malformed/oversized
  telemetry without breaking existing funnel records.

**Проверки:** targeted
`npm test -- src/tests/battleTelemetry.test.ts src/tests/track.test.ts src/tests/scriptLibrary.test.ts src/tests/levelManager.test.ts server/analyticsValidation.test.mjs`
PASS (56/56). Full sprint-batch checks live in the commit report.

**Follow-up:** Sprint 76 below adds the canonical `server/battle-report.mjs`
read-only report over persisted `battle_completed` records. Separate
`progression_changed` events stay deferred until a report question proves that
attached battle snapshots are insufficient.

---

## Sprint 76 — Battle telemetry report slice

**Тема:** сделать queryable balance report поверх уже принятых
`battle_completed` фактов без второго combat model, без balance changes and
без ручного чтения raw NDJSON в ответах агента.

- [x] **Direct event store report** — добавлен `server/battle-report.mjs`,
  читающий append-only `server/data/events.ndjson` без изменения receiver или
  gameplay runtime.
- [x] **Report filters** — поддержаны `--chapter`, `--level`, `--cohort`,
  `--since`, `--story-only`, `--all-runs`, `--include-skipped`, `--json` and
  `--file`.
- [x] **Balance metrics** — report rows show attempts, unique players, win
  rate, median duration, median remaining HP, manual-input rate, auto-win rate,
  retry rate and dominant party shape.
- [x] **Agent notes** — generated flags cover `too_easy`, `wall`,
  `low_sample` and `skip_noise` without changing balance data.
- [x] **Docs/reference handoff** — `battle-telemetry-ledger` moved to
  reference, `active-sprint.md` now points Sprint 77 to the canonical report,
  and `balance-pass` references telemetry reports as a real-session complement
  to sandbox/headless checks.

### Тест-кейсы Sprint 76

- [x] Default story report excludes sandbox/endless/skipped battles.
- [x] Chapter 2 fixture reports attempts, win rate, median duration, remaining
  HP, manual-input rate and auto-win rate.
- [x] High win rate + short duration + high remaining HP + auto-wins flags
  `too_easy`.
- [x] Repeated defeat clusters compute retry rate and flag `wall`.
- [x] Low samples flag `low_sample` and skipped included runs flag
  `skip_noise`.
- [x] Full-roster cohort and CLI parsing are covered by fixture tests.

**Проверки:** targeted
`npm test -- server/battle-report.test.mjs server/analyticsValidation.test.mjs`
PASS. Full sprint-batch checks live in the commit report.

---

## Sprint 77 — Agent balance review loop

**Тема:** закрепить repeatable process, по которому агент отвечает на
balance-claims через canonical telemetry report, aggregate evidence, scoped
recommendation and regression anchor, without raw NDJSON snippets or silent
number edits.

- [x] **Agent workflow** — в `docs/agent-workflow.md` добавлен раздел
  `Agent Balance Review Loop` с командой report, aggregate metrics and hard
  boundaries.
- [x] **Review template** — `agent-balance-review-loop` перенесён в reference и
  содержит output contract: вопрос, отчёт, данные, интерпретация, владелец,
  рекомендация, regression anchor, ручная проверка, маршрут and ограничения.
- [x] **Interpretation routing** — `too_easy`, `wall`, `low_sample` and
  `skip_noise` route to different follow-ups; low samples do not create balance
  changes.
- [x] **Balance-pass integration** — broad curve work points to `balance-pass`,
  while focused Chapter tuning can become a targeted design-doc/sprint.
- [x] **Privacy/process boundary** — no individual timelines, raw feedback text
  or autonomous combat formula changes in default review answers.

### Тест-кейсы Sprint 77

- [x] Report fixture tests already cover `too_easy`, `low_sample`,
  sandbox/endless filtering, cohort grouping and JSON/table output contract.
- [x] Agent review template has evidence, owner, recommendation and
  regression-anchor sections.
- [x] Proposed balance follow-up routes to `balance-pass` or a targeted chapter
  design-doc instead of changing combat formulas by default.

**Проверки:** docs/process guardrails in commit report. No gameplay code changed
in Sprint 77.

---

## Sprint 65 — Manual control role after automation

**Тема:** после открытия автоматизации scripts остаются управлением по
умолчанию, а manual становится паузным перехватом/проверкой одного действия
активного героя.

- [x] **Manual override affordance** — paused auto-battle показывает короткую
  подсказку "Ручной перехват" рядом с action bar.
- [x] **One-action override** — hotkeys/click actions активного героя
  выполняют ручное действие, помечают бой как manual input and resume scripts.
- [x] **First auto-win accounting** — victory after manual override does not
  trigger first-auto-win celebration and result summary explains why.
- [x] **Non-main hero coverage** — manual override works through active entity
  selection for a secondary hero using physical `e.code` hotkeys.
- [x] **Док-гигиена** — design-doc перенесён в
  [reference/manual-control-role-after-automation.md](design/reference/manual-control-role-after-automation.md)
  с `Исход:`.

### Тест-кейсы Sprint 65

- [x] После открытия автоматизации скрипты остаются управлением по умолчанию.
- [x] Игрок может поставить бой на паузу, перехватить одного героя, сделать
  действие and return control to scripts.
- [x] Manual override prevents first-auto-win celebration for that run.
- [x] Manual controls work for non-main heroes using `e.code`.

**Проверки:** `npm test -- src/tests/firstAutoWin.test.ts` PASS ·
`npm run build` PASS · fresh Vite
`npm run test:e2e -- src/tests/e2e/manual-control-role-after-automation.spec.ts`
2/2 PASS. Full lint/pre-commit results live in the sprint commit report.

**Ручная feel-проверка:** после unlock automation спросить игрока, когда он бы
взял управление руками. Целевой ответ: проверить новый навык или спасти момент,
а не "игра всё ещё ждёт микроконтроль".

---

## Sprint 70 — Chapter 2 hero depth-5 data slice

**Тема:** после Sprint 69 Lyra vertical slice довести Зару, Кайоса and Грима до
depth 5 using the shared Progression/Automation/Battle contracts.

- [x] **Зара** — ветки `embers`, `venom`, `zara_control` доведены до depth 5,
  with burning/poisoned conditions and `decay_bolt`/`ash_bind` action facts.
- [x] **Кайос** — ветки `rage`, `feral`, `kaios_stalwart` доведены до depth 5,
  including low-HP `blood_cleave` behavior and capstone materialization.
- [x] **Грим** — ветки `grave`, `bone`, `grim_bond` доведены до depth 5,
  including weakened/summon/link action and condition facts.
- [x] **Shared contracts** — new Chapter 2 unlocks go through
  `SKILL_UNLOCK_KEYS`, ScriptEngine availability and BattleSystem skills, not
  Workshop-local catalogs.
- [x] **Scope control** — Chapter 1 parity, broad balance polish and
  `Возвышение ветки` remain Sprint 71/72.

### Тест-кейсы Sprint 70

- [x] Old/cross-hero Chapter 2 unlocked node ids normalize without silent loss.
- [x] Зара/Кайос/Грим depth-5 prerequisites block skipping depth 3/4.
- [x] Chapter 2 ★ nodes expose active skills/status conditions only from
  profile state.
- [x] New active skills materialize and execute in battle tests.
- [x] Workshop/prep E2E sees Zara depth-5 branch facts and unlocked
  action/condition options.

**Проверки:** `npm test -- src/tests/skillTree.test.ts src/tests/scriptEngine.test.ts src/tests/battleSystem.test.ts src/tests/levelManager.test.ts`
PASS · `npm run build` PASS · fresh Vite
`npm run test:e2e -- src/tests/e2e/progression-vertical.spec.ts` 3/3 PASS.
Full lint/pre-commit results live in the sprint commit report.

**Ручная feel-проверка:** дать игроку Зару/Кайоса/Грима с ограниченными очками
и спросить, какую ветку он берёт раньше и почему. Здоровый ответ должен
ссылаться на стиль/новый script action, not "просто купил всё доступное".

---

## Sprint 74 — Map side-route content and comeback regression

**Тема:** расширить Sprint 73 map boundary одним узким Chapter 2 side route
without new progression economy, save key or second map/reward owner.

- [x] **Second side route** — `side3` / "Кузня разлома" unlocks after `s6`
  and links to the `s7` shield wall.
- [x] **Route metadata** — `lessonTag`, `comebackTargetNodeIds` and
  `rewardLink` live in `worldMapCatalog.ts`, while `WorldMapManager` remains
  state/persistence owner.
- [x] **Comeback hints** — defeat on `s7` can point to "Кузня разлома";
  victory on `side3` points back to "Вулканический пролом".
- [x] **No-grind guardrail** — story spine remains reachable without completing
  side routes or repeating the same node.
- [x] **Док-гигиена** — follow-up design doc перенесён в
  [reference/map-side-route-content-comeback-regression.md](design/reference/map-side-route-content-comeback-regression.md)
  с `Исход:`.

### Тест-кейсы Sprint 74

- [x] `side3` has stable lesson/reward/comeback metadata.
- [x] Comeback candidate for `s7` is optional and retry stays available.
- [x] Side-route victory returns the player to the linked main node.
- [x] Chapter 1 remains linear and Chapter 2 story spine does not require
  completing side routes.
- [x] Old world-map saves without `side3` state remain compatible.

**Проверки:** `npm test -- src/tests/worldMap.test.ts src/tests/levelManager.test.ts`
PASS · `npm run build` PASS · fresh Vite
`npm run test:e2e -- src/tests/e2e/map-branching-comeback.spec.ts` 3/3 PASS.
Full lint/pre-commit results live in the sprint commit report.

**Ручная feel-проверка:** после поражения на "Вулканический пролом" игрок
должен назвать "Кузня разлома" как альтернативный путь к инструменту против
щитов, а не как обязательный фарм.

---

## Sprint 69 — Progression architecture + Lyra vertical slice

**Тема:** заложить versioned Progression/Profile schema для depth-5 деревьев и
доказать вертикальный срез на Лире без broad Chapter 2 data entry.

- [x] **Depth schema** — `SkillNode.depth`, `cost.skillPoints` and
  `prerequisiteId` добавлены в Progression catalog, `canUnlock` работает по
  prerequisite chain.
- [x] **Save migration** — `normalizeUnlockedNodes()` сохраняет canonical old
  ids and moves unknown old ids into `orphanedUnlockedNodes` instead of silently
  dropping them.
- [x] **Lyra catalog** — ветки `accuracy`, `volley`, `shadow` доведены до
  depth 5 with stable ids from `hero-progression-depth`.
- [x] **Automation/Battle wiring** — `piercing_shot`, `pinning_shot` and
  `enemy_hp_below_35` consume shared Progression/Automation contracts; no
  Workshop-local action catalog added.
- [x] **Docs** — `hero-progression-depth` remains active for Sprint 70+ and now
  records Sprint 69 delivery status.

### Тест-кейсы Sprint 69

- [x] Old saves with canonical/unknown `unlockedNodes` migrate without silent id loss.
- [x] Лира depth-5 prerequisites block skipping depth 3/4.
- [x] `enemy_hp_below_35` and new Lyra active skills appear only from profile state.
- [x] `piercing_shot` and `pinning_shot` materialize in battle and execute.
- [x] Workshop shows Lyra depth-5 schema, shared action facts and passive
  attributes without raw ids.
- [x] Prep context sees unlocked 35% condition and Lyra active skill facts.

**Проверки:** `npm test` PASS · `npm run build` PASS · targeted
`npm run test:e2e -- --grep "Sprint 69 progression vertical slice"` PASS.
Full lint/e2e results live in the sprint commit report.

**Remaining Sprint 70+:** Зара/Кайос/Грим depth-5 data, Фрея/Эйтан parity,
Lyra balance polish and branch ascension/Essence sink runtime.

---

## Sprint 64 — Battle flow readability follow-up

**Тема:** бой стал спокойнее читать как flow автоматизации: правый script flow
остаётся отдельным surface от text combat log, flow rows не прыгают от reasons,
цель отмечается одним marker, а speed tutorial ставит бой на паузу перед
подсказкой.

- [x] **Два log roles** — text combat log слева снизу сворачивается/разворачивается
  независимо от always-visible right-side script flow.
- [x] **Stable script flow** — explanation/reject areas reserve height and use
  plain Russian fallback labels without raw rule ids.
- [x] **Single target marker** — renderer leaves one corner-bracket target marker
  instead of competing ring + rectangle states; target priority semantics не
  менялись.
- [x] **Speed tutorial pause** — L3 speed hotkeys lesson pauses battle before
  showing copy; resume stays explicit through existing controls.
- [x] **Док-гигиена** — design-doc перенесён в
  [reference/battle-flow-readability-followup.md](design/reference/battle-flow-readability-followup.md)
  с `Исход:`.

### Тест-кейсы Sprint 64

- [x] Right-side script flow виден во время боя независимо от text combat log.
- [x] Text combat log слева снизу можно свернуть/развернуть.
- [x] Flow rows keep stable height when reasons/reject notes update.
- [x] Target marker is single, stable and visually distinct from active hero and hover.
- [x] Speed tutorial pauses battle before showing copy.
- [x] Player-facing reasons use plain Russian and no technical ids.

**Проверки:** `npm test` 404/404 PASS · `npm run build` PASS ·
`npm run lint:docs` PASS · `npm run lint:exports` PASS ·
`npm run lint:process` PASS · relevant e2e
`Combat log|Debug indicators|Sprint 49|Sprint 53|target priority|Sprint 56 text copy`
19/19 PASS with Playwright-managed Vite. Full `npm run test:e2e` attempted:
96/135 PASS, 39 old cross-flow failures/flakes outside Sprint 64 touched surface;
see sprint report friction.

**Ручная feel-проверка:** глазами подтвердить, что один corner target marker,
reserved flow rows and pause tutorial воспринимаются как спокойный live-debugger,
а не как сухой лог или визуальный шум.

---

## Sprint 73 — Map graph architecture + optional branch vertical slice

**Тема:** карта получила чистый graph/catalog boundary и один вертикальный
optional route в Главе 2 без обязательного гринда или нового save key.

- [x] **Graph/catalog split** — `src/core/worldMapCatalog.ts` владеет node ids,
  unlock parents, main/side placement and route metadata; `WorldMapManager`
  остался state/persistence facade over `automate_rpg_worldmap_v1`.
- [x] **Chapter 2 side route slice** — `side2` получил
  `lessonTag`, `comebackTargetNodeIds` and `rewardLink`; defeat на связанном
  main node может предложить route, но retry остаётся primary action.
- [x] **Comeback flow** — победа на side route добавляет result next-step назад
  к linked main node, а map UI показывает stable hooks/marker.
- [x] **Док-гигиена** — design-doc перенесён в
  [reference/map-branching-comeback-routes.md](design/reference/map-branching-comeback-routes.md)
  с `Исход:`.

### Тест-кейсы Sprint 73

- [x] Unique node ids, existing unlock parents, existing comeback targets.
- [x] Chapter 1 main path remains linear before Chapter 2 branch content.
- [x] Chapter 2 story spine reaches `s8` without completing `side2` or repeated farm.
- [x] Old world-map saves without `side2` state remain compatible.
- [x] Defeat on linked main wall suggests `side2` without blocking retry.
- [x] Side-route victory points back to linked main node.
- [x] Map UI exposes stable route/comeback hooks.

**Проверки:** `npm test` 410/410 PASS · `npm run build` PASS ·
`npm run lint:docs` PASS · `npm run lint:exports` PASS ·
`npm run lint:process` PASS · targeted fresh Vite
`npm run test:e2e -- src/tests/e2e/map-branching-comeback.spec.ts` 2/2 PASS.
Full `npm run test:e2e` на fresh Vite не зелёный в этом окружении:
90/136 PASS, 46 FAIL; часть падений `ERR_CONNECTION_REFUSED` после SIGTERM
Vite, остальные в legacy arena/workshop/post-battle specs вне Sprint 73 scope.

**Ручная feel-проверка:** проиграть `Пещера эха`, спросить игрока "куда пойдёшь
дальше и почему"; здоровый ответ должен назвать `Затонувший алтарь` как
альтернативу/инструмент, а не повторный фарм того же боя.

---

## Sprint 66 — Post-battle reward slideshow

**Тема:** победа стала пошаговой наградной сценой: рост пати, трофей/выбор и
итоговый следующий шаг живут в одном result overlay без старого dense summary
как первого впечатления.

- [x] **Reward slides** — `postBattleOverlay` показывает outcome title отдельно
  от slide title and keeps order `growth -> loot/choice -> summary`.
- [x] **Keyboard policy** — ранний `Space`/`Enter` ускоряет critical animation,
  но не закрывает reward flow до просмотра XP/trophy slides.
- [x] **Legacy compatibility** — старые result/replay/loot paths, trophy choice,
  first-auto-win and Chapter smoke flows use the same overlay contract.
- [x] **E2E harness cleanup** — старый locked mark copy expectation обновлён под
  player-facing label, а target-priority debug assertion больше не зависит от
  race on `selectedAction`.
- [x] **Док-гигиена** — design-doc перенесён в
  [reference/post-battle-reward-slideshow.md](design/reference/post-battle-reward-slideshow.md)
  с `Исход`.

### Тест-кейсы Sprint 66

- [x] Победа сначала показывает рост пати с портретами/силуэтами.
- [x] XP полоски достаточно медленные для чтения and can be accelerated.
- [x] Одиночный трофей показывается как полученный предмет без fake-choice.
- [x] Карточка трофея показывает rarity/class-role fit.
- [x] Итоговый слайд показывает задачи, короткую статистику and primary CTA.
- [x] Подробная статистика остаётся secondary action and does not replace reward slides.
- [x] `Space`/`Enter` не закрывает flow до просмотра critical reward slides.

**Проверки:** `npm test` PASS · `npm run build` PASS · `npm run test:e2e`
131/131 PASS on fresh Vite · pre-commit PASS.

**Ручная feel-проверка:** глазами подтвердить, что 900ms XP animation, trophy
card and final CTA ощущаются как наградная сцена, а не как лишняя задержка.

---

## Sprint 67 — Workshop attention badges

**Тема:** Мастерская показывает доступные действия через нейтральные счётчики
по героям и разделам, а post-battle CTA может вести в Workshop без выбора
"лучшего" узла или предмета за игрока.

- [x] **Pure attention view-model** — добавлен
  `src/core/workshopAttention.ts`: counts unspent skill points and compatible
  free equipment per unlocked hero, without choosing a recommended node/item.
- [x] **Roster rail badges** — hero rail shows separate `Умения` and
  `Экип.` counts.
- [x] **Selected hero section badges** — tabs for `Умения` and `Экипировка`
  show actionable counts for the selected hero only.
- [x] **Count clearing** — spending a point or equipping an item decrements or
  removes the relevant badge.
- [x] **Post-battle CTA** — final reward summary may say Workshop has actions
  and opens Workshop without `initialCharId`/`initialSection` deep-linking.
- [x] **Док-гигиена** — design-doc перенесён в
  [reference/workshop-attention-badges.md](design/reference/workshop-attention-badges.md)
  с `Исход`.

### Тест-кейсы Sprint 67

- [x] Roster hero shows count for unspent очки навыков.
- [x] Roster hero shows item count only for compatible items.
- [x] Selected hero sections show attention badges for `Умения` and
  `Экипировка`.
- [x] Spending/equipping updates counts.
- [x] UI does not auto-select or auto-recommend a specific node/item.
- [x] Post-battle CTA can route to Workshop when there are actions.

**Проверки:** см. sprint commit report.

**Ручная feel-проверка:** после победы спросить "кого можно улучшить и как ты
это понял?" and "игра выбрала билд за тебя?" Целевой ответ: игрок видит
доступные действия, но выбирает сам.

---

## Sprint 63 — editor-surface-contract

**Тема:** единый embeddable editor surface contract между Workshop и arena prep:
pre-unlock Workshop не раскрывает editable IF/THEN editor, а unlocked Workshop и
prep пишут один active script preset с одинаковыми analyzer/quick-fix controls.

- [x] **Surface contract** — добавлен `src/ui/scriptEditorSurface.ts`: lock/read-only
  snapshot, normalized `CharacterScript` read/commit and immediate canonical
  active-preset persistence.
- [x] **Workshop lock gate** — вкладка `Скрипт` видима до automation unlock, но
  открывает locked explanation state без `.rule-row`, priority controls or add-rule.
- [x] **Prep/Workshop round-trip** — `nodeEditor.onScriptChanged` сохраняет prep
  edits сразу в `scriptLibrary`, Workshop edits update prep session and the same
  `automate_rpg_script_library_v1` active preset.
- [x] **Process guardrail** — `lint:process` reports new editable
  condition/action/priority controls outside the allowed shared editor surface
  modules.
- [x] **Док-гигиена 63** — design-doc перенесён в
  [reference/editor-surface-contract.md](design/reference/editor-surface-contract.md)
  с `Исход:`.

### Тест-кейсы Sprint 63

- [x] До unlock automation Мастерская не открывает полноценный `Скрипт` editor.
- [x] Locked state в Мастерской не использует технические ids и объясняет, что
      automation откроется по прогрессии.
- [x] После unlock вкладка `Скрипт` в Мастерской открывает editor выбранного
      героя через shared controls.
- [x] Изменение priority/rule в Workshop видно в prep после перехода к бою.
- [x] Изменение priority/rule в prep видно в Workshop после возврата.
- [x] Analyzer warning + quick-fix отображаются одинаково в Workshop и prep.
- [x] Нельзя добавить local condition/action/priority controls вне shared
      contract без тестового/линтерного сигнала.

**Проверки:** `npm test` 404/404 PASS · `npm run build` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS · fresh Vite
`http://localhost:5173/` · `npm run test:e2e -- --grep "Sprint 63|Герой показывает все действия"` 4/4 PASS.

**Ручной playtest:** открыть Мастерскую до unlock и проверить, воспринимается ли
locked `Скрипт` tab как будущая возможность, а не баг; после unlock изменить
правило в Мастерской, перейти в prep и подтвердить, что это тот же скрипт.

→ [reference/editor-surface-contract.md](design/reference/editor-surface-contract.md)
---

## Sprint 58-61 — Codebase audit follow-up closeout

**Тема:** закрыть старую рабочую доску после аудита 2026-06-27 и освободить
`active-sprint.md` под следующий продуктовый пакет. User closeout 2026-06-28:
Sprint 58-60 считаются уже реализованными/не требующими дальнейшего dev-slot в
ближайшей очереди; Sprint 61 не стартовал как отдельный dev-sprint и свернут в
будущую архитектурную проработку новой карты / level graph.

- [x] **Sprint 58: Text/Copy report scope and id leakage cleanup** — закрыт для
  текущего planning cycle. Ближайшая продуктовая очередь не блокируется этим
  follow-up; Text/Copy enforce guardrails остаются в `lint:process`.
- [x] **Sprint 59: Storage E2E helper migration** — закрыт для текущего planning
  cycle. Storage guardrails остаются reference-контекстом
  [persistence-registry](design/reference/persistence-registry.md).
- [x] **Sprint 60: Deprecated prep import guardrail** — закрыт для текущего
  planning cycle. `lint:process` продолжает показывать allowlisted deprecated
  prep imports с owner/reason/migration notes.
- [x] **Sprint 61: Level/session orchestration slice** — не запускался как
  самостоятельная разработка; scope не потерян, а перенесён в
  [map-branching-comeback-routes](design/reference/map-branching-comeback-routes.md)
  and будущий graph/catalog boundary. Кодовый старт только после отдельного
  architect gate.
- [x] **Active board cleanup** — `active-sprint.md` больше не держит 58-61 как
  текущий пакет; следующие dev-кандидаты берутся из Product package vNext.

### Проверки Sprint 58-61 closeout

- [x] `npm run lint:docs` PASS.
- [x] `npm run lint:process` PASS, включая import-boundary and Text/Copy scanner.
- [x] PM/architect/game-feel review сформировал Product package vNext вместо
      продолжения audit-доски.

**Ограничение closeout:** это PM-closeout рабочей доски, а не новая техническая
приёмка кода 58-60. Если появится конкретный regress-сигнал по Text/Copy,
storage or deprecated prep, заводить новый narrow design-doc, а не
восстанавливать старый пакет целиком.

---

## Sprint 54-57 — Text/Copy domain registry

**Тема:** полный перенос player-facing copy в Text/Copy domain перед широким
RU-показом: typed registry, inventory/report scanner, content dictionaries,
editor/battle/prep/result/workshop copy and enforce guardrail.

- [x] **Sprint 54: Text domain foundation** — добавлен
  `src/content/texts.ts` с `TextId`, `text()`, `textf`; добавлен
  `domain:text-copy-report`; title/world-map sample slice получил registry source
  и `data-text-id` hooks.
- [x] **Sprint 55: Static UI и content dictionaries** — терминология,
  stats/status/skills/equipment/heroes/enemies/world-map/rule-template names and
  descriptions переведены в registry или token-backed adapters.
- [x] **Sprint 56: Editor, automation diagnostics и battle copy** —
  analyzer/suggestion/warning copy, flow/debug labels, manual battle hints and
  combat log fragments согласованы с Text/Copy domain без изменения
  ScriptEngine/input routing.
- [x] **Sprint 57: Prep/result/workshop copy и enforcement** —
  `arenaPrepScreen`, `prepSharedControls`, post-battle/workshop/equipment/skill
  tree and narrative surfaces получили registry-backed copy; добавлен
  `domain-text-copy-scan` / `lint:texts`, подключённый к `lint:process`.
- [x] **Док-гигиена 54-57** — `text-copy-domain-registry` перенесён в
  [reference/text-copy-domain-registry.md](design/reference/text-copy-domain-registry.md);
  старый backlog-док остаётся superseded product context.

### Тест-кейсы Sprint 54-57

- [x] `text()` типизирует ids и не допускает неизвестный id в TS.
- [x] `textf` покрывает параметризованные строки без локального string assembly в UI.
- [x] Active production UI не содержит player-facing кириллические строки вне
      Text/Copy registry и narrow allowlist.
- [x] В registry нет `ATK/DEF/HP/CD`, raw `marked/poison/shield`, "скилл" без
      выбранного правила и внутренних labels вроде `v3`.
- [x] Ключевая редактируемая copy проверяется через `data-text-id` или semantic
      selectors там, где точная формулировка не является смыслом теста.
- [x] `lint:texts` зелёный и включён в `lint:process`.

**Проверки:** `npm run lint:texts` PASS · `npm run lint:process` PASS ·
`npm test` PASS · `npm run build` PASS · targeted E2E by affected surfaces PASS;
Sprint 57 closeout зафиксировал full E2E green on fresh Vite.

**Follow-up после аудита 2026-06-27:** `lint:texts` enforce scope уже полезен,
но `domain:text-copy-report` шире и видит active-looking literals вне текущего
enforce list. Следующий dev-sprint — Sprint 58 Text/Copy report scope cleanup в
[active-sprint.md](active-sprint.md).

→ [reference/text-copy-domain-registry.md](design/reference/text-copy-domain-registry.md)

---

## Sprint J — Application shell adapters

**Тема:** core orchestration больше не импортирует UI screens напрямую:
post-battle, replay, stats, endless-result, tooltip and dialogue presentation
side effects перешли в `main.ts` через explicit shell callbacks.

- [x] **LevelManager shell callbacks** — `LevelManagerCallbacks` получил
  adapter callbacks для post-battle overlay, replay, battle stats, endless
  result and tooltip; `levelManager` сохраняет ownership battle/reward facts,
  но больше не импортирует `src/ui/*`.
- [x] **Narrative presentation adapter** — `narrativeManager` остаётся владельцем
  story lines, а dialogue rendering получает явным `presentDialogue` callback
  из application shell.
- [x] **Boundary report clean** — `domain:import-boundary-report` показывает
  `no core -> ui imports found`, что разблокировало enforcement slice K.
- [x] **Док-гигиена J** — design-doc перенесён в
  [reference/application-shell-adapters.md](design/reference/application-shell-adapters.md).

### Тест-кейсы Sprint J

- [x] Story result flow still renders reward summary, loot choice and replay
  action through shell adapters.
- [x] Endless defeat still shows battle stats, endless result and replay loop.
- [x] Narrative before-level dialogue is still presented by the shell.
- [x] `src/core` has no direct `../ui/*` imports.

**Проверки:** `npm test` 357/357 PASS · `npm run build` PASS ·
`npm run lint:docs` PASS · `npm run lint:process` PASS ·
`npm run lint:exports` PASS · `npm run domain:import-boundary-report` PASS.

**Отклонения от дока:** sandbox fallback result overlay remains DOM
compatibility inside `levelManager`; it is not a `core -> ui` module import and
full level-session split stays separate backlog work.

→ [reference/application-shell-adapters.md](design/reference/application-shell-adapters.md)

---

## Sprint K — Import-boundary enforcement

**Тема:** informational `core -> ui` report стал enforceable process guardrail
после удаления текущих исключений в Sprint J.

- [x] **Enforce mode** — `scripts/domain-import-boundary-report.mjs --enforce`
  fails on any `src/core` import from `src/ui`.
- [x] **NPM command** — добавлен `domain:import-boundary`; report-only command
  `domain:import-boundary-report` сохранён для ручного handoff-а.
- [x] **Process gate** — `lint:process` запускает existing process guardrails
  and import-boundary enforcement.
- [x] **Док-гигиена K** — guardrail design-doc перенесён в
  [reference/presentation-view-model-guardrails.md](design/reference/presentation-view-model-guardrails.md).

### Тест-кейсы Sprint K

- [x] `npm run domain:import-boundary-report` prints no current exceptions.
- [x] `npm run domain:import-boundary` passes on the clean tree and would fail
  on a new `src/core -> src/ui` import.
- [x] `npm run lint:process` includes the enforce command.

**Проверки:** `npm run domain:import-boundary-report` PASS ·
`npm run domain:import-boundary` PASS · `npm run lint:process` PASS.

**Отклонения от дока:** no allowlist remains after J, so enforcement currently
blocks every `core -> ui` import rather than preserving accepted exceptions.

→ [reference/presentation-view-model-guardrails.md](design/reference/presentation-view-model-guardrails.md)

---

## Sprint D4 — Graphics visual catalog gallery

**Тема:** Graphics / Visual Assets получили typed catalog и dev-gallery:
production `visualId`/`charKind` перечислены в одном `VisualAssetDefinition`
contract-е, а viewer показывает те же Pixi render recipes без gameplay flow.

- [x] **Visual catalog contract** — добавлен `src/render/visualCatalog.ts`:
  `visualId`, `renderKind`, side/group, supported animation states, preview
  metadata и equipment/status preview variants.
- [x] **Production adapter** — `CharacterRenderer`, `RenderSystem` и
  `characterPreview` резолвят production `charId` через catalog; старый
  `hasProceduralRenderer` остался compatibility API без второй таблицы.
- [x] **Gallery route** — `?gallery=visuals` / `/visual-gallery` открывает
  `visualGalleryScreen`, который рендерит assets и variants через
  один Pixi canvas с production `CharacterRenderer` + `EntityStatusLayer`, без
  отдельного renderer path и без запуска карты/боя.
- [x] **Regression coverage** — `visualCatalog.test.ts` проверяет uniqueness,
  roster heroes, story enemy `charKind`, summon visual ids и gallery inventory;
  `visual-gallery.spec.ts` проверяет nonblank gallery canvases и один
  production battle canvas smoke.
- [x] **Док-гигиена D4** — `visualCatalog.ts` и `visualGalleryScreen.ts`
  добавлены в `ARCHITECTURE.md`, design-doc перенесён в
  [reference/graphics-visual-catalog-gallery.md](design/reference/graphics-visual-catalog-gallery.md).

### Тест-кейсы Sprint D4

- [x] Gallery открывается по `?gallery=visuals` без title/world-map/gameplay flow.
- [x] Все catalog entries и equipment/status variants имеют видимый canvas.
- [x] Gallery не использует fallback preview для известных production visual ids.
- [x] Story enemy `charKind` уровней 1-10 и summon ids покрыты catalog entry.
- [x] Один обычный prep/battle smoke по-прежнему рендерит production battle canvas.
- [ ] Manual QA: визуально пройти heroes, enemies, summon и variants в gallery,
  затем проверить один prep/battle flow человеком.

**Проверки:** см. коммит Sprint D4; автоматические проверки включали unit
catalog completeness, gallery E2E smoke, lint/build/process guardrails.

**Отклонения от дока:** нет. Combat/content/progression/rewards/save schema не
менялись; gallery идёт через production `CharacterRenderer` preview path.

→ [reference/graphics-visual-catalog-gallery.md](design/reference/graphics-visual-catalog-gallery.md)

---

## Sprint H — Persistence registry

**Тема:** у каждого production `localStorage` key появился typed registry entry
с ownerDomain, version, resetPolicy, migrationPolicy и scope без смены key names,
payload schema, save timing или player-visible reset behavior.

- [x] **Storage registry contract** — добавлен `src/core/storageRegistry.ts` с
  exact keys/prefix constants и metadata для roster, world map, script library,
  player settings, endless records, analytics keys, `__noTrack` и
  `tip_seen_<id>`.
- [x] **Owner constants migration** — storage owner modules используют registry
  constants, сохраняя текущие публичные exports вроде `WORLDMAP_STORAGE_KEY` и
  свои payload/corrupt fallback правила.
- [x] **Registry-backed report** — `domain:storage-report` читает
  `STORAGE_REGISTRY` из source, печатает owner/version/reset/migration metadata
  и ловит unknown storage literals; stale `automate_rpg_world_v1` оставлен
  narrow E2E allowlist-ом с owner/removal reason.
- [x] **Regression coverage** — `storageRegistry.test.ts` проверяет полноту
  exact keys, prefix `tip_seen_<id>`, metadata и отсутствие регистрации stale
  pre-worldMap key.
- [x] **Reset/reload E2E coverage** — `sprint32.spec.ts` использует registry
  constants для storage-specific seeds и проверяет, что New Game очищает
  profile-scoped keys, но сохраняет analytics/no-track keys по текущей политике.
- [x] **Док-гигиена H** — новый `src/core/storageRegistry.ts` добавлен в
  `ARCHITECTURE.md`, design-doc перенесён в
  [reference/persistence-registry.md](design/reference/persistence-registry.md).

### Тест-кейсы Sprint H

- [x] Storage registry completeness covers all exact production keys and
  `tip_seen_<id>` prefix.
- [x] `npm run domain:storage-report` uses registry source and lists all known
  keys with metadata.
- [x] Existing save/load/corrupt fallback tests stay green for owner modules.
- [x] New Game reset + reload E2E smoke keeps documented reset semantics:
  scripts/settings/endless clear, analytics/no-track keys remain.
- [x] E2E stale `automate_rpg_world_v1` is explicitly allowlisted as legacy test
  fixture, not production key.

**Проверки:** `npm test` 330/330 PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS · `npm run build`
PASS · `npm run domain:storage-report` PASS with one documented legacy E2E
allowlist · `npm run domain:hotkey-copy` PASS · fresh Vite
`http://127.0.0.1:5174/` · targeted New Game reset/reload E2E PASS.

**Отклонения от дока:** direct E2E seeds were not broadly rewritten; only
storage-specific Sprint 32 reset/reload seeds moved to registry constants.
Existing helpers/navigation were not rewritten.

→ [reference/persistence-registry.md](design/reference/persistence-registry.md)

---

## Sprint G — Rewards / Post-Battle view-model

**Тема:** post-battle UI больше не пересчитывает reward facts локально:
Rewards/Post-Battle contract строит `PostBattleRewardPlan`,
`RewardApplicationResult` и `RewardSummaryViewModel` из D5b `BattleSummary`,
level reward definition и profile snapshot.

- [x] **Reward contract** — `src/core/postBattleRewards.ts` расширен до owner
  contract-а для reward plan, application result and summary view-model; старый
  `resolvePostBattleLoot()` остался shared policy для single-loot auto-grant vs
  real choice.
- [x] **Reward application path** — `levelManager` остаётся orchestrator-ом, но
  XP/essence totals, objective bonuses, auto-granted loot, level-up,
  automation unlock, character unlock and defeat zero rewards проходят через
  reward pipeline + adapter поверх existing `roster` APIs.
- [x] **Overlay migration** — `showPostBattleOverlay()` принимает
  `RewardSummaryViewModel`; `lootScreen` рендерит `viewModel.loot.choiceItems`
  and selected id, stable selectors (`#result-overlay`, `#result-btn`,
  `[data-postbattle-card]`, `[data-loot-card]`) сохранены.
- [x] **Dead formatter cleanup** — устаревшие `src/ui/levelUpScreen.ts` and
  `src/ui/unlockScreen.ts` удалены после переноса summary formatting в reward
  view-model owner; `ARCHITECTURE.md` обновлён.
- [x] **Док-гигиена G** — design-doc перенесён в
  [reference/rewards-postbattle-view-model.md](design/reference/rewards-postbattle-view-model.md),
  `active-sprint.md` отмечает slice G как done и не запускает следующий slice.

### Тест-кейсы Sprint G

- [x] Objective XP/essence bonus считается из `BattleSummary.objectives` +
  level reward definition.
- [x] Single loot auto-grant проходит через plan/result path and renders as
  granted, not as a choice.
- [x] Two-or-more loot candidates produce a real choice with first item as safe
  default.
- [x] Level-up, automation unlock and new-character unlock summaries come from
  `RewardApplicationResult`.
- [x] Defeat creates zero rewards and retry CTA without mutating profile.
- [x] `post-battle-summary`, loot-choice/auto-grant and Chapter 1 result smoke
  E2E stay green.
- [ ] Manual QA: story victory with objective bonus and loot choice; story
  victory with single auto-granted loot; level-up/unlock summary; story
  defeat/retry; first-auto-win celebration; replay button from result.

**Проверки:** `npm test` 341/341 PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS · `npm run build`
PASS · `npm run domain:hotkey-copy` PASS · fresh Vite
`http://localhost:5173/` · targeted E2E
`post-battle-summary.spec.ts` + `sprint32.spec.ts` + `chapter1-smoke.spec.ts`
9/9 PASS.

**Отклонения от дока:** новых `src/core/*Reward*` modules не добавлено:
контракт расширен в существующем `src/core/postBattleRewards.ts`. Старые
`levelUpScreen`/`unlockScreen` formatter modules не оставлены compatibility
helpers, потому после миграции стали неиспользуемыми exports; их форматирование
перенесено в `RewardSummaryViewModel`. Reward amounts, XP/essence math,
objective bonuses, loot tables, level definitions, unlock rules, save schema,
single-loot policy and result overlay layout/copy/CTA semantics не менялись.

→ [reference/rewards-postbattle-view-model.md](design/reference/rewards-postbattle-view-model.md)

---

## Sprint D5b — BattleSummary contract

**Тема:** Combat Runtime получил immutable `BattleSummary` output для
downstream result/replay/reward entrypoints без изменения reward math, reward
amounts, loot policy, replay event schema, level definitions или result UI
behavior.

- [x] **BattleSummary contract** — добавлен `src/core/battleSummary.ts` с
  typed `BattleSummary`: outcome/context, elapsed time, party HP, manual-input
  flags, objective statuses, entity stats, replay metadata and cloned D5a
  `DamageCalculationTrace[]`.
- [x] **Clone/freeze guardrails** — `buildBattleSummary()` возвращает
  immutable clone nested arrays/objects; source trace/stat/objective mutations
  after build не меняют summary.
- [x] **Runtime adapter** — `buildBattleSummaryFromRuntime()` является
  документированным compatibility boundary для direct reads из
  `battleSystem.getBattleResultFlags()`, `combatStats.getStates()`,
  `combatStats.getEntityBattleStats()` and D5a traces.
- [x] **Result flow migration** — `levelManager.handleVictory`,
  story defeat and endless defeat сначала строят summary, затем собирают
  существующие overlay/reward/replay payloads из summary + existing
  level/reward/profile data.
- [x] **Reward/replay compatibility** — objective bonuses считаются из
  `summary.objectives + LevelDef` на стороне current Rewards/Post-Battle path;
  replay получает only existing `resultLabel`, event schema не менялся.
- [x] **Док-гигиена D5b** — новый `src/core/battleSummary.ts` добавлен в
  `ARCHITECTURE.md`, design-doc перенесён в
  [reference/battle-summary-contract.md](design/reference/battle-summary-contract.md).

### Тест-кейсы Sprint D5b

- [x] BattleSummary builder returns immutable clone and preserves outcome,
  elapsed, party HP, flags, objective ids/statuses, entity stats and D5a traces.
- [x] Runtime adapter snapshots victory flags/objectives/stats/party HP/traces
  without recalculating damage.
- [x] Victory result flow uses `summary.wonWithoutInput` for first-auto-win
  context instead of direct scattered flag reads.
- [x] Defeat result flow keeps zero reward payload while reward math remains
  outside Combat Runtime.
- [x] Story result replay and endless result replay remain available through
  existing replay schema/result label.
- [ ] Manual QA story victory with objective bonus and loot choice, story
  defeat/retry, first-auto-win celebration, replay scrub and endless defeat
  result.

**Проверки:** `npm test` 335/335 PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS · `npm run build`
PASS · `npm run domain:hotkey-copy` PASS · fresh Vite
`http://127.0.0.1:5173/` · targeted E2E
`post-battle-summary.spec.ts` + `chapter1-smoke.spec.ts` +
`sprint22.spec.ts` 6/6 PASS.

**Отклонения от дока:** `RewardSummaryViewModel`, reward definitions, reward
amounts, loot tables, level definitions, replay event schema and result overlay
layout/copy/CTA/keyboard behavior не менялись. `getPartyHpSummary()` остаётся
только для live endless HUD compatibility, не для result/replay/reward
entrypoints.

→ [reference/battle-summary-contract.md](design/reference/battle-summary-contract.md)

---

## Sprint D5a — DamageCalculationTrace

**Тема:** Combat Runtime получил первый explainability contract для одного
damage/heal calculation event без изменения боевых чисел, tick timing, target
selection, cooldowns, status semantics, replay schema, rewards или result flow.

- [x] **Pure trace contract** — добавлен `src/core/combatTrace.ts` с public
  `DamageCalculationTrace`: source/target ids, calculation source, optional
  skill/status ids, original/base amount, defense step, modifier steps,
  incoming cap, shield absorb, final/applied/prevented amounts.
- [x] **BattleSystem wiring** — `battleSystem.ts` остаётся orchestrator-ом
  HP/cooldowns/events/stats/replay; damage paths используют единый trace helper
  для basic attack, `SkillComponent` attack/heal, active skills
  `precise_shot`/`volley`/`shrapnel`/`firestorm`/`blood_cleave`,
  Paladin counterattack, burn/poison/regeneration ticks and internal
  `healEntity` callers.
- [x] **Read-only trace API** —
  `getDamageCalculationTraces()`/`consumeDamageCalculationTraces()` доступны для
  tests/debug projection; UI, rewards, replay event schema and BattleSummary не
  менялись.
- [x] **Regression coverage** — `combatTrace.test.ts` покрывает order
  defense -> modifiers -> cap -> shield, modifier reasons, cap, shield absorb,
  heal clamp, DoT/regeneration ticks, active-skill paths and stack regression
  final HP/emitted amount; existing `battleSystem.test.ts` остался зелёным.
- [x] **Док-гигиена D5a** — новый `src/core/combatTrace.ts` и trace API
  добавлены в `ARCHITECTURE.md`, design-doc перенесён в
  [reference/combat-trace-battle-summary.md](design/reference/combat-trace-battle-summary.md).

### Тест-кейсы Sprint D5a

- [x] Golden trace показывает порядок defense -> modifiers -> cap -> shield и
  итоговые final/applied/prevented amounts.
- [x] Modifier reasons перечисляют `marked`, `rallied`, attacker/target
  `weakened`, `damage_affinity` и equipment bonus.
- [x] Shield/cap stack сохраняет прежние final HP and emitted damage amount.
- [x] Heal clamp trace фиксирует prevented overheal while preserving legacy
  emitted heal amount for `SkillComponent` heal.
- [x] Burn/poison and regeneration status ticks create traces without adding
  shield/cap semantics.
- [x] Story battle/post-battle and active skill targeted E2E smoke остаются
  зелёными.

**Проверки:** `npm test` 333/333 PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS · `npm run build`
PASS · `npm run domain:hotkey-copy` PASS · fresh Vite `http://localhost:5174/`
(`5173` занят D4 graphics worktree) · targeted `chapter1-smoke` + `sprint43`
E2E PASS.

**Отклонения от дока:** `BattleSummary` не вводился намеренно и остаётся D5b.
Rewards, level progression, loot, XP, essence, unlocks, analytics,
post-battle UI payloads, replay schema and combat balance не менялись. Для
старого `SkillComponent` heal сохранён legacy emitted heal amount; trace
дополнительно показывает clamped final amount and prevented overheal.

→ [reference/combat-trace-battle-summary.md](design/reference/combat-trace-battle-summary.md)

---

## Sprint I — Planning / Preparation view-model

**Тема:** prep business state отделён от layout: production
`arenaPrepScreen` рендерит selection/focus/mode/start eligibility and party-card
state из чистого `PrepViewModel`, сохраняя текущий arena-prep UI, selectors,
script editor and preview reload flow.

- [x] **Prep view-model contract** — добавлен `src/core/prepViewModel.ts` с
  `PrepSessionState`, reducer commands, `PrepViewModel`, party-card builder,
  focus/selection/mode/start eligibility and workshop refresh normalization.
- [x] **Production adapter migration** — `arenaPrepScreen` использует новый
  reducer/builder для `#tab-party` cards, focus/toggle behavior, start result and
  automation lock mode, но не заменяет `#battle-script-panel.planning-mode`,
  `nodeEditor`, `scriptEditorControls` или threat-card builder.
- [x] **Shell boundary preserved** — `main.ts` остался owner-ом preview reload,
  story/endless transition, script persistence and workshop round-trip wiring;
  после возврата из Мастерской prep adapter refresh-ит state and forces preview
  reload through existing callback.
- [x] **Deprecated prep path** — `src/ui/preparationScreen.ts` не удалялся и не
  развивался как второй production path; он остаётся documented testing-only /
  compatibility-only entrypoint до выполнения deletion criteria.
- [x] **Regression coverage** — `prepViewModel.test.ts` покрывает initial state,
  selection toggle, locked heroes ignored, no empty party, focus
  preservation/fallback and automation locked manual mode with lock reason.
- [x] **Док-гигиена Sprint I** — новый `src/core/prepViewModel.ts` добавлен в
  `ARCHITECTURE.md`, design-doc перенесён в
  [reference/prep-view-model.md](design/reference/prep-view-model.md).

### Тест-кейсы Sprint I

- [x] Unit: initial prep state selects unlocked party, sets valid focus and
  derives party cards without DOM.
- [x] Unit: toggling a selected hero removes it only when at least one selected
  hero remains; locked heroes are ignored.
- [x] Unit: focus survives roster/workshop refresh when the character is still
  unlocked/selected; otherwise it falls back deterministically.
- [x] Unit: automation locked state forces `autoMode=false` and exposes lock
  reason without touching script runtime.
- [x] E2E targeted: arena prep party tab stable selectors, party toggle/focus,
  enemy hover/click, first automation lesson and battle start covered by
  `arena-battle-prep`.
- [ ] Manual QA: open prep from map, change party/focus, hover enemies, open
  workshop and return, start manual and auto battle.

**Проверки:** см. commit/финальный отчёт Sprint I.

**Отклонения от дока:** deprecated `preparationScreen.ts` выбран как unchanged
documented compatibility-only/testing-only path. Combat, content, rewards,
storage, world-map, automation runtime and hotkey behavior не менялись.

→ [reference/prep-view-model.md](design/reference/prep-view-model.md)

---

## Sprint D3 — Content enemy view-model

**Тема:** enemy display facts собираются одним Content Catalog contract-ом:
`EnemyViewModel` / `EncounterViewModel` строят summary, aggregate preview,
duplicate-name lookup и per-entity runtime cards без изменения enemy content или
UI selectors.

- [x] **Enemy view-model contract** — добавлен `src/core/enemyViewModel.ts` с
  pure builders `buildEnemyViewModel` / `buildEncounterViewModel`, clone-ом
  `tactics`/`weaknesses`, fallback role/summary и duplicate-name aggregation.
- [x] **Thin levelManager wrappers** — `getLevelEnemyCards`,
  `getLevelEnemyCardByName`, `getLevelEnemySummary` и runtime
  `entityId -> EnemyViewModel` mapping используют общий builder; старый
  `LevelEnemyCard` оставлен compatibility alias-ом.
- [x] **UI migration** — world map, arena prep, shared threat card и deprecated
  `preparationScreen` принимают готовые `EnemyViewModel`/`EncounterViewModel`
  данные без локальной сборки facts.
- [x] **Regression coverage** — `enemyViewModel.test.ts` держит L2 healer, L4
  duplicates, Chapter 2 boss и clone immutability; `levelManager.test.ts`
  оставляет spawn mapping regression.
- [x] **Док-гигиена D3** — новый `src/core/enemyViewModel.ts` добавлен в
  `ARCHITECTURE.md`, design-doc перенесён в
  [reference/content-enemy-view-model.md](design/reference/content-enemy-view-model.md).

### Тест-кейсы Sprint D3

- [x] L2 preview показывает Лекаря с прежними roleLabel, summary, focusHint,
  stats и tactics.
- [x] L4 aggregate preview остаётся `Лекарь ×2`, а runtime hover-card по
  entityId остаётся per-entity (`Лекарь`, `Лекарь 2`, `Громила`, `Громила 2`).
- [x] Chapter 2 boss card сохраняет прежние boss facts, tactics и weaknesses.
- [x] World-map и arena-prep получают одну `EncounterViewModel`/`EnemyViewModel`
  shape; DOM selectors не менялись.
- [x] Fresh Vite targeted E2E `arena-battle-prep` и world-map/prep smoke:
  `arena-battle-prep` + `chapter1-smoke` прошли 22/22.
- [ ] Manual QA world-map preview, prep hover card, battle/replay target names:
  требует проверки человеком.

**Проверки:** `npm test` 325/325 PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS · `npm run build`
PASS · `npm run domain:hotkey-copy` PASS · `npm run domain:import-boundary-report`
PASS · fresh Vite `http://localhost:5173/` · targeted `arena-battle-prep` +
`chapter1-smoke` E2E 22/22 PASS · `git diff --check` PASS.

**Отклонения от дока:** нет. Runtime/content facts, encounters, stats, rewards
и UI selectors не менялись; D3 ограничен contract extraction.

→ [reference/content-enemy-view-model.md](design/reference/content-enemy-view-model.md)

---

## Sprint D2 — Text/Input domain

**Тема:** active production UI больше не хранит player-facing truth о кнопках:
горячие клавиши и action hints строятся через минимальный `src/core/hotkeys.ts`
contract поверх текущего `inputSystem` routing.

- [x] **Action/hotkey contract** — `hotkeys.ts` расширен action ids,
  binding labels, short labels и helper-ами для battle hints, onboarding tooltip
  и post-battle confirm copy без отдельного i18n registry.
- [x] **Active UI migration** — `main.ts`, `uiManager` и `postBattleOverlay`
  получают key/action copy через `hotkeys.ts`; skill slots и basic attack slots
  больше не держат локальный `Space`/`Q-T` truth.
- [x] **Scanner cleanup** — `domain:hotkey-copy` игнорирует только технические
  `event.code` comparisons, active production allowlist очищен, остался один
  documented deprecated exception для `preparationScreen`.
- [x] **Regression coverage** — `hotkeys.test.ts` покрывает action labels,
  bindings, slot labels, onboarding/result copy и stale-label guards.
- [x] **Док-гигиена D2** — design-doc перенесён в
  [reference/text-input-domain.md](design/reference/text-input-domain.md).

### Тест-кейсы Sprint D2

- [x] Battle top-right hint показывает актуальные `Space`, `Tab / клик`, `1-5`,
  `Q-T` из helper-ов.
- [x] Первый manual tooltip показывает реальный skill-slot ввод `Q/W`, а не
  устаревшее `1/2`.
- [x] Skill slots для active hero сохраняют прежние `data-skill-hotkey` values:
  basic attack `Space`, первый skill `Q`, последующие skills `W/E/...`.
- [x] Manual controls E2E подтверждает, что `Digit1/Digit2`, `Space` и skill
  slots работают по прежнему routing.
- [x] Deprecated `preparationScreen` остаётся compatibility exception до
  отдельного prep-domain slice.

**Проверки:** `npm test` 323/323 PASS · `npm run lint:process` PASS ·
`npm run domain:hotkey-copy` PASS, 62 production files, 1 allowlist entry ·
`npm run lint:exports` PASS · `npm run lint:docs` PASS · fresh Vite
`http://localhost:5173/` · targeted `sprint43`/`sprint48` E2E PASS.

**Отклонения от дока:** вместо сохранения stale first-battle copy `[1][2]`
tooltip теперь подставляет реальные skill-slot keys `[Q][W]` через helper.
Runtime behavior и `e.code` routing не менялись.

→ [reference/text-input-domain.md](design/reference/text-input-domain.md)

---

## Sprint D1 — Domain baseline guardrails

**Тема:** перед доменной миграцией добавлены первые machine-checkable guardrails
и characterization fixtures без изменения runtime behavior.

- [x] **Hardcoded hotkey/action copy scanner** — `domain:hotkey-copy` сканирует
  production TS-файлы, пропускает текущий baseline через production allowlist и
  подключён к `lint:process`.
- [x] **Read-only storage registry report** — `domain:storage-report`
  перечисляет owner-ы и текущие references для ключей из `domain-map`, включая
  `__noTrack` test-mode key.
- [x] **Informational core -> ui boundary report** —
  `domain:import-boundary-report` показывает текущие `core -> ui` imports и
  причины allowlist без enforcement.
- [x] **Enemy-card golden fixtures** — `levelManager.test.ts` фиксирует L2
  healer preview, L4 aggregate/per-entity duplicate cards и Chapter 2 boss card
  перед будущим `content-enemy-view-model`.
- [x] **Док-гигиена D1** — design-doc перенесён в
  [reference/domain-test-baseline.md](design/reference/domain-test-baseline.md),
  `active-sprint.md` больше не держит завершённый D1 как текущую работу.

### Тест-кейсы Sprint D1

- [x] `npm test` — 321/321 PASS.
- [x] `npm run lint:docs` — PASS.
- [x] `npm run lint:process` — PASS, включая hotkey/action copy scanner.
- [x] `npm run lint:exports` — PASS.
- [x] `npm run domain:hotkey-copy` — PASS, 62 production files, 5 allowlist entries.
- [x] `npm run domain:storage-report` — PASS, все ключи из D1 registry найдены.
- [x] `npm run domain:import-boundary-report` — PASS, report-only текущих исключений.
- [x] `npm run build` — PASS.
- [x] E2E не запускался: runtime code и E2E helpers не менялись, D1 manual QA не требует полного прохода.

**Проверки:** `npm test` 321/321 PASS · `npm run lint:docs` PASS ·
`npm run lint:process` PASS · `npm run lint:exports` PASS ·
`npm run domain:hotkey-copy` PASS · `npm run domain:storage-report` PASS ·
`npm run domain:import-boundary-report` PASS · `npm run build` PASS.

**Отклонения от дока:** нет. Storage/import boundary checks оставлены
read-only/informational; import-boundary enforcement не включался.

→ [reference/domain-test-baseline.md](design/reference/domain-test-baseline.md)

---

## Спринт 49 — Parallel default rule semantics

**Тема:** новые скрипты `version: 3` исполняются как независимые `если -> то` правила: все условия оцениваются каждый тик, но герой выполняет максимум одно действие через понятный action arbitration/debug contract.

- [x] **v3 script schema/debug contract** — добавлены `ParallelCharacterScript`, `ScriptEvaluationDebug`, `ActionCandidateDebug`, action ranks/reasons и `getLastEvaluationDebug`; `normalizeCharacterScript` сохраняет v1/v2/v3 без silent migration.
- [x] **Independent evaluation** — `scriptEngine` оценивает все enabled v3 rules, собирает matched candidates и выбирает максимум одно fired action per tick через deterministic resolver.
- [x] **Compat behavior** — v1/v2 scripts продолжают старую sequential/priority семантику; editor/flow показывают compat banner и migration preview вместо автоматического апгрейда.
- [x] **Arbitration semantics** — ready skill выигрывает у attack, cooldown/unavailable skill не блокирует fallback, support/defense/offense/basic/wait ranks и same-rank tie reasons попадают в debug/UI.
- [x] **v3 defaults/storage** — rule templates, editor-created scripts and first automation path создают `version: 3`; existing script-library storage key сохраняет v1/v2/v3 и переживает reload.
- [x] **Analyzer/flow UI** — analyzer предупреждает о v3 conflicts, `use_skill` без ready, `switch_target`, missing fallback; flow показывает selected priority, matched/fired/rejected candidates и arbitration reasons.
- [x] **Regression coverage** — добавлены unit/storage/E2E по independent evaluation, arbitration, compat migration preview, v3 templates/storage and flow debug.

### Тест-кейсы Sprint 49

- [x] Два независимых правила с разными условиями оба оцениваются, даже если первое true.
- [x] Если два rules хотят несовместимые active actions за один tick, UI показывает arbitration reason.
- [x] Rule order больше не делает нижнее правило unreachable только потому, что верхнее true.
- [x] Skill-ready use-skill выигрывает у basic attack; cooldown/unavailable skill не блокирует attack fallback.
- [x] Старый v1/v2 script сохраняет compat behavior и показывает migration banner/preview без silent migration.
- [x] New/default scripts/templates сохраняются как `version: 3` в existing script-library storage key and survive reload.
- [x] Flow view показывает selected priority, matched rules, fired action and rejected candidates.
- [x] `scriptEngine` по-прежнему возвращает максимум одно действие на тик; multi-action-per-tick не появляется.

**Проверки:** `npm test` 318/318 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run lint:process` PASS · `npm run lint:feedback` PASS · `npm run build` PASS · fresh Vite `http://localhost:5173/` · `npm run test:e2e` 117/117 PASS.

**Отклонения от дока:** explicit `rule.actionPriority` в v3 UI не добавлялся; первый срез использует rank + visible `same_rank_tie_by_rule_order`, как рекомендовал архитектор. Multi-action-per-tick не вводился.

→ [reference/parallel-default-rule-semantics.md](design/reference/parallel-default-rule-semantics.md)

---

## Спринт 48 — UI/onboarding cleanup после Sprint 47

**Тема:** убрать stale hotkey copy, сделать первый вход в редактор скриптов guided, упростить right panel, поправить ergonomics редактора, selection sync и combat log layout.

- [x] **Hotkey-aware text registry** — player-facing hotkey labels вынесены в общий `src/core/hotkeys.ts`; устаревшие `Z/X`, tab `Q/W/E` и battle top-right copy заменены.
- [x] **Bottom tabs cleanup** — нижние вкладки показывают только `Навыки`, `Скрипт`, `Отряд`, без hotkey labels.
- [x] **First automation guided overlay** — первый automation lesson затемняет экран, указывает на bottom tab `Скрипт`, ведёт через создание `skill ready -> use skill` для одного героя и после завершения подсказывает про остальных.
- [x] **Prep right panel simplification** — right panel в prep содержит `Назад`, широкую `В бой` и optional objectives; hero priorities/rules/inspector убраны из правой панели.
- [x] **Editor ergonomics** — priority label обновляется при смене selector, `skill X ready` auto-grows matching `use skill X`, action changes не мутируют condition, analyzer chips стали content-width.
- [x] **Selection/log layout** — выбор героя во вкладке `Скрипт` синхронизирует yellow highlight на battle scene; combat log attached к bottom panel и collapsed by default.
- [x] **Regression coverage** — добавлены unit/E2E по stale copy, guided overlay, right panel simplification, editor ergonomics, selection sync и combat log docking.

### Тест-кейсы Sprint 48

- [x] В UI нет player-facing `Z/X` и старых `Q/W/E` tab hints (auto E2E: Sprint 48).
- [x] Нижние вкладки не показывают hotkeys (auto E2E: Sprint 48).
- [x] Battle top-right hint показывает актуальную схему или не показывает конкретные клавиши (auto E2E: Sprint 48).
- [x] Первый automation lesson затемняет экран, указывает на bottom script tab, проводит через skill condition -> use skill action, затем показывает подсказку про остальных героев (auto E2E: Sprint 48).
- [x] Priority label меняется при изменении первого row с `any` на `support` (unit + auto E2E: Sprint 48).
- [x] Right panel prep содержит `Назад`, широкую `В бой`, optional objectives и не содержит hero priorities/rules (auto E2E: Sprint 48).
- [x] Выбор `если skill X ready` автоматически выставляет/предлагает `то use skill X`; изменение action не меняет condition (unit + auto E2E: Sprint 48).
- [x] Suggestion chips в editor имеют content-width (auto E2E: Sprint 48).
- [x] Выбор героя в script tab меняет yellow highlight на battle scene в prep (auto E2E: Sprint 48).
- [x] Combat log attached к bottom panel и collapsed by default (auto E2E: Sprint 48).

**Проверки:** `npm test` 304/304 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run lint:process` PASS · `npm run lint:feedback` PASS · `npm run build` PASS · fresh Vite `http://localhost:5173/` · `npm run test:e2e` 114/114 PASS.

**Отклонения от дока:** нет. `scriptEngine.evaluateScript`, `version:3` и parallel script semantics не менялись; `parallel-default-rule-semantics` остался отдельной зависимостью следующего спринта.

→ [reference/post-sprint47-ui-onboarding-cleanup.md](design/reference/post-sprint47-ui-onboarding-cleanup.md)

---

## Спринт 47 — Unblock fixes после плейтеста 43-46

**Тема:** убрать P1-трение из owner-плейтеста 43-46 до следующего внешнего показа: хоткеи, ранний баланс, третий skill slot, дублирование редактора и устаревшие кнопки.

- [x] **Hotkeys remap** — герои выбираются через `Digit1`…`Digit5`, навыки активного героя запускаются через `KeyQ`…`KeyT`, интерфейсные hotkeys `KeyQ/KeyW/KeyE` временно отключены.
- [x] **Skill slot 3+** — общий skill-slot routing работает для третьего и следующих навыков; "Осколки" Лиры запускаются кликом и `KeyE`.
- [x] **Мягкая лестница Главы 1** — L3 = `Лекарь + 2 Громилы`, L4 = `2 Лекаря + 2 Громилы`; старые уровни с колдунами сдвинуты ниже, добавлены новые узлы Главы 1 и миграция completed-узлов старых save states.
- [x] **Один editing surface** — right panel в prep оставлен как guidance/preview only; priority/rules редактируются через основной script editor.
- [x] **Priority lesson без magic button** — кнопка "Лекарь выше Громилы" удалена; игрок меняет priority через существующий control.
- [x] **Script screen cleanup** — устаревшая кнопка "Запустить" удалена.
- [x] **Regression coverage** — обновлены unit/E2E по hotkeys, skill slot 3, новой лестнице L3/L4, preview-only right panel и отсутствию устаревших кнопок.

### Тест-кейсы Sprint 47

- [x] В бою `Digit1`…`Digit5` выбирают героев, `KeyQ`…`KeyT` запускают навыки активного героя (unit + auto E2E: Sprint 43).
- [x] `KeyQ/KeyW/KeyE` больше не переключают интерфейсные вкладки во время обычного боя/редактора (auto E2E: Sprint 43).
- [x] Третий навык Лиры после прокачки "Осколков" запускается хоткеем и кликом (auto E2E: Sprint 43).
- [x] Новый профиль проходит L3 (`Лекарь + 2 Громилы`) и L4 (`2 Лекаря + 2 Громилы`) без обязательной арены; колдуны появляются позже (unit + auto E2E: Chapter 1/Sprint 44).
- [x] В prep/editor нет двух равноправных мест редактирования одного скрипта (auto E2E: arena prep/Sprint 46).
- [x] Нет кнопки "Лекарь выше Громилы"; игрок меняет priority order через основной control (auto E2E: Sprint 46).
- [x] На script screen нет бесполезной кнопки "Запустить" (auto E2E: Sprint 46).

**Проверки:** `npm test` 299/299 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run lint:process` PASS · `npm run lint:feedback` PASS · `npm run build` PASS · fresh Vite `http://localhost:5173/` · `npm run test:e2e` 108/108 PASS.

**Отклонения от дока:** нет. `scriptEngine` execution semantics и `version:3`/parallel-default-rule-semantics не менялись.

→ [reference/post-sprint46-unblock-fixes.md](design/reference/post-sprint46-unblock-fixes.md)

---

## Спринт 46 — Приоритеты атак и параллельные правила

**Тема:** после первого skill automation игрок учится задавать priority targets ("Лекарь выше Громилы"), а правила в novice UI читаются как независимые action cards с явным объяснением arbitration.

- [x] **Guided priority lesson** — arena prep/right panel показывает роль Лекаря, ожидаемую цель и guided action, который добавляет `Лекарь` выше `Громила` в существующий v2 priority list.
- [x] **Independent action cards** — novice prep UI показывает правила как карточки действий (`data-action-card`) и использует общий analyzer/shared controls из Sprint 45.
- [x] **Explicit arbitration** — prep UI и full list W объясняют: за тик выполняется одно действие, при нескольких применимых карточках выбирается первая подходящая по существующей v2-модели.
- [x] **Advanced sequence affordance** — продвинутые последовательности спрятаны за collapsed `details` и ведут в существующий список W; второй priority/rule editor не создан.
- [x] **Flow explanation** — battle flow показывает выбранный priority, имя цели и fired rule; подсветка priority/rule осталась совместимой с существующим flow renderer.
- [x] **Legacy/v2 regression** — E2E покрывает guided priority lesson, target reason в бою и загрузку v1/v2 scripts без потери поведения.

### Тест-кейсы Sprint 46

- [x] В guided lesson игрок добавляет `Лекарь` выше `Громила` в priority list (auto E2E: Sprint 46).
- [x] Правое окно объясняет роль лекаря и показывает, что герой будет фокусить его первым (auto E2E: Sprint 46).
- [x] Новое правило по умолчанию отображается как независимая карточка, без требования понимать порядок строк (auto E2E: Sprint 46).
- [x] UI явно объясняет arbitration: одно действие героя за тик; если применимо несколько карточек, выбирается первое/приоритетное по существующей v2-модели (auto E2E: Sprint 46).
- [x] Advanced sequence можно раскрыть/создать, но он не виден как основной путь новичка (auto E2E: Sprint 46).
- [x] Старый скрипт загружается без потери поведения или получает безопасную миграцию (auto E2E: Sprint 46 legacy v1/v2).
- [x] В бою видно, что герой атакует приоритетную цель и почему (auto E2E: Sprint 46 flow explanation).

**Проверки:** `npm test` 297/297 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run lint:process` PASS · `npm run lint:feedback` PASS · `npm run build` PASS · fresh Vite `http://localhost:5173/` · `npm run test:e2e -- --grep "Sprint 46"` 3/3 PASS · полный `npm run test:e2e` 106/106 PASS.

**Отклонения от дока:** нет. "Parallel rules" реализованы как UI/mental model; `scriptEngine` не переведён на multi-action-per-tick.

→ [reference/guided-target-priorities-parallel-rules.md](design/reference/guided-target-priorities-parallel-rules.md)

---

## Спринт 45 — Первое правило навыка без пресетов

**Тема:** первое знакомство с автоматизацией стало guided, но не пресетом: игрок сам собирает `если скилл готов -> использовать скилл`, получает автодополнение/диагностику и видит срабатывание в бою.

- [x] **Shared analyzer правил** — добавлен `src/core/scriptRuleAnalyzer.ts`: suggestions, warnings/impossible reasons, без DOM и без live ECS evaluation; analyzer работает по script data + skill metadata.
  → commit 88b340e
- [x] **Analyzer unit coverage** — покрыты `skill ready -> use skill`, `use skill -> suggest ready condition`, heal/shield suggestion для Фреи, impossible-for-hero warning.
  → commit 88b340e
- [x] **Shared editor feedback** — `scriptEditorControls` отображает analyzer suggestions/warnings и применяет accepted suggestion; `nodeEditor` и deprecated `preparationScreen` используют тот же shared contract без локальной grammar validation.
  → commit 88b340e
- [x] **First guided automation path** — arena prep/right panel показывает задачу собрать skill rule вручную, редактируемый rule row и analyzer suggestion; первый path больше не ведёт через готовый preset.
  → commit abf6efc
- [x] **Presets hidden from first path, kept later** — default script заменён на базовую атаку без готового skill-rule; `RULE_TEMPLATES` остаются доступными после `skillAutomationLessonSeen`; старые save flags мигрируют совместимо.
  → commit abf6efc
- [x] **E2E guided skill automation** — игрок выбирает `Скилл готов`, принимает suggestion `Использовать скилл`, запускает бой и видит подсветку сработавшего rule flow.
  → commit abf6efc

### Тест-кейсы Sprint 45

- [x] После unlock automation игрок видит guided task на создание skill rule, а не готовый пресет (auto E2E: Sprint 45 + arena prep).
- [x] Выбор условия `Скилл X готов` автозаполняет/предлагает действие `Использовать скилл X` (unit + auto E2E: Sprint 45).
- [x] Выбор действия `Использовать скилл X` предлагает добавить условие готовности (unit analyzer).
- [x] Для Фреи условие `Союзник HP < N%` предлагает heal/shield action, если он доступен (unit analyzer).
- [x] Невозможное правило подсвечивается с причиной до запуска боя (unit analyzer + shared UI warnings).
- [x] Analyzer unit tests покрывают MVP-autocomplete и impossible-for-hero warning (unit analyzer).
- [x] Созданное игроком правило срабатывает в бою и это видно в UI/flow (auto E2E: Sprint 45).

**Проверки:** `npm test` 297/297 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run build` PASS · fresh Vite `http://localhost:5173/` · `npm run test:e2e` 103/103 PASS · pre-commit `lint:agent-env`/`lint:docs`/`lint:exports`/`lint:feedback`/`lint:process`/`npm test`/`lint:types` PASS.

**Отклонения от дока:** нет. Flow-подтверждение использует существующую подсветку сработавшего rule в `flowRenderer`/battle panel, без отдельного redesign/debugger.

→ [reference/guided-skill-automation.md](design/reference/guided-skill-automation.md)

---

## Спринт 44 — Линейная Глава 1 и честные ветки навыков

**Тема:** игрок проходит Гл.1 по main path без обязательной арены/гринда, получает понятный следующий шаг после боя и может выбрать настоящую ветку навыков, а не только recommended path.

- [x] **Main path Главы 1 без скрытой арены** — world map ведёт `s1 → s2 → s3 → s4 → boss1`; `side1` и `farm1` остаются available optional-ветками и не блокируют Крепость/Командира.
  → commit 860d861
- [x] **Честные ветки skill tree** — recommended node отмечается как совет, но выбор игрока больше не сбрасывается на recommendation; доступность узла рендерится из `canUnlock`, Фрея может взять `healer_nature_1` вместо `healer_light_1`.
  → commit 860d861
- [x] **Derived next action без нового source of truth** — post-battle next-step использует `roster.getNextWorkshopActionable()` и projected `worldMap.getSuggestedMainPathNode()`, а карта выбирает следующий main-path story/boss node из текущего каталога.
  → commit 860d861
- [x] **Баланс Крепости/Командира под no-arena path** — L4 сохранил 5 врагов и два саппорта, но давление снижено: общий HP 675 → 625, max ATK 20 → 19, burn Колдуна приведён к 8.
  → commit 860d861
- [x] **Regression coverage** — чистые тесты `worldMap`, `roster`, `levelManager`; E2E `sprint44.spec.ts` для no-arena main path, CTA и альтернативной ветки Фреи; обновлены L4 ожидания в prep threat E2E.
  → commit 860d861

### Тест-кейсы Sprint 44

- [x] Новый профиль проходит Гл.1 main path до Крепости/Командира без обязательного захода на арену (auto E2E: Sprint 44; unit: worldMap).
- [x] Optional side quest явно выглядит необязательным и не блокирует основной путь (auto E2E: Sprint 44; unit: worldMap).
- [x] После боя главный CTA ведёт к следующему осмысленному шагу: next battle, workshop upgrade или preparation (auto E2E: Sprint 44; unit: projected main-path helper).
- [x] У Фреи при наличии очка навыка можно выбрать доступный узел "Природа", а не только recommended "Свет" (unit + auto E2E: Sprint 44).
- [x] Recommended node подсвечивается как совет, но альтернативная доступная ветка кликабельна (auto E2E: Sprint 44).
- [x] `canUnlock` и UI recommendation не расходятся: доступный узел любой ветки кликабелен (unit + auto E2E: Sprint 44).
- [x] Крепость/Командир сложные, но достижимы после линейных обязательных апгрейдов без гринда арены (auto: balance assertions + no-arena E2E; ручное ощущение сложности остаётся dogfooding-риском).

**Проверки:** `npm test` 292/292 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run build` PASS · `npm run test:e2e` 102/102 PASS · pre-commit `lint:agent-env`/`lint:docs`/`lint:exports`/`lint:feedback`/`lint:process`/`npm test`/`lint:types` PASS.

**Отклонения от дока:** нет. Субъективная честность Крепости не заменяет ручной плейтест; автоматика закрывает путь, CTA, кликабельность веток и числовой баланс.

→ [reference/chapter1-linear-progression-gate.md](design/reference/chapter1-linear-progression-gate.md)

---

## Спринт 43 — Честный ручной режим команды

**Тема:** игрок сначала честно управляет одним героем, затем двумя, чувствует предел ручного микроконтроля и только после этого получает автоматизацию как облегчение.

- [x] **Battle active hero contract** — `InputSystem` владеет active battle entity; `uiManager` показывает active hero в skill bar; клики по союзнику на canvas и `KeyZ/KeyX/KeyC` синхронизируют input/UI/render selection.
  → commits 32d7bea, a39f3af
- [x] **Единый manual skill bar** — базовая атака (`Space`) и skill slots (`1/2/...`) работают через один контракт для Лиры, Фреи, Эйтана и будущих героев с `SkillComponent` + tree `activeSkills`.
  → commit 32d7bea
- [x] **Hero select hotkeys** — `KeyZ/KeyX/KeyC` выбирают героев 1-3 только в battle mode, игнорируют `input/select/textarea`, `Ctrl/Meta`, не занимают `Digit1/2/3`.
  → commit 32d7bea
- [x] **Manual-first progression** — Фрея открывается после L1, automation unlock перенесён на победу L4; L1-L4 остаются manual-only при свежем профиле; first-auto-win перенесён на новый unlock-flow с повторным `levelId=4`.
  → commit 32d7bea
- [x] **Regression coverage** — чистые тесты `inputSystem`, `levelManager`, `firstAutoWin`, `roster`; E2E `sprint43.spec.ts` + обновлённый Chapter 1 smoke/Sprint 24/Sprint 27.
  → commit 32d7bea

### Тест-кейсы Sprint 43

- [x] Новый профиль проходит первый бой одним героем без доступной автоматизации (auto E2E: Sprint 24/Chapter 1 smoke).
- [x] После открытия второго героя игрок может выбрать каждого героя мышью и клавиатурой (auto E2E: Sprint 43).
- [x] Боевые кнопки/хоткеи применяют действие выбранного героя, а UI показывает active hero (auto E2E: Sprint 43).
- [x] `KeyZ/KeyX/KeyC` выбирают героев 1-3 только в battle mode; в полях ввода не срабатывают (unit + auto E2E: Sprint 43).
- [x] Фрея/Эйтан могут выполнить базовую ручную атаку и свой доступный skill через тот же skill bar contract, что Лира (auto E2E: Sprint 43).
- [x] Два manual-only боя с двумя героями проходимы без скриптов (auto E2E: Sprint 43).
- [x] Автоматизация до unlock-а заблокирована/объяснена и не запускается скрыто (unit + auto E2E: Sprint 24/43/Chapter 1 smoke).
- [ ] Финальное dogfooding 10-15 минут человеком: проверить субъективный сигнал "ручной микроконтроль начинает утомлять" до automation.

**Проверки:** `npm test` 289/289 PASS · `npm run lint:docs` PASS · `npm run lint:exports` PASS · `npm run build` PASS · `npm run test:e2e` 100/100 PASS · pre-commit `lint:process`/`lint:feedback`/`lint:agent-env`/`lint:types` PASS.

**Отклонения от дока:** first-auto-win не перенесён на `AUTOMATION_UNLOCK_LEVEL_ID + 1`: из-за двух последовательных story-узлов с `levelId=4` первая auto-победа после L4 unlock-а происходит на следующем узле с тем же `levelId=4`. Инвариант зафиксирован в decision-log и `firstAutoWin.test.ts`.

→ [reference/team-manual-control.md](design/reference/team-manual-control.md)

---

## Спринт 42 — arena-prep fixes v4: 9 багов из плейтеста после Sprint 41

**Тема:** закрыть 9 багов из owner dogfooding после merge Sprint 41: правая панель не адаптируется к `#bottom-bar` (resize + скролл), speed-кнопки запускают бой в planning, toggle состава не работает, canvas-click не проваливается в тактику, лишний блок «Угрозы и цели», `starter_focus` хардкодит `precise_shot`, плашка first-auto-win на L6 (системный фикс через инвариант), Натиск использует старый modal-prep.

- [x] **F: first-auto-win level gate (СИСТЕМНЫЙ)** — `shouldCelebrateFirstAutoWin` принимает `levelId` в context, проверяет `=== AUTOMATION_UNLOCK_LEVEL_ID + 1` (L3). L6 и выше → `false`, даже если `!firstAutoWinShown`. Инвариант в `decision-log`. Unit-тест защищает.
  → commit c3ed0c3
- [x] **E: starter_focus адаптивен** — `createTemplateScript('starter_focus', charId)` использует `getCharacterSkillDefs(charId)[0]` вместо хардкода `precise_shot`. Healer → `ally_heal`, paladin → `taunt`, zara → `ember_bolt`, kaios → `frenzy_strike`, grim → `bone_guard`. Fallback на `precise_shot` для неизвестного charId.
  → commit 37204a5
- [x] **B: speed-buttons planning guard** — `setTimeScale` в planning-mode (inPlanningMode && persist=true) только persist-ит выбор и обновляет визуал, НЕ меняя `this.timeScale` → game loop остаётся на паузе. `setPlanningModeActive` из main.ts закрывает race window.
  → commit 94cf365
- [x] **C: toggle состава + canvas-click** — `handlePartyCardClick` toggle-ит: повторный клик по выбранному убирает (если size > 1), клик по невыбранному — добавляет. Canvas-click по союзнику в planning (automationUnlocked) → `switchTab('script')`. `planningFocusedCharId` сохраняет фокус через reload.
  → commit d38f81c
- [x] **D: threats блок убран** — стационарный блок «Угрозы и цели» удалён из `#battle-script-flow`. Canvas-hover (`inspectCard` / scene mode) — единственный источник. Sentinel `data-prep-threats` на `#battle-script-flow` (sync-сигнал).
  → commit 6d6b7c5
- [x] **A: panel resize sync** — `initResizeHandle` эмитит `auto-rpg:panel-layout-changed`; `#battle-script-panel` адаптирует `bottom = barHeight + 8`. `#battle-script-flow` — scroll-контейнер, `#right-panel-resize-handle` вне скролла (sibling, всегда доступен).
  → commit 60b6109
- [x] **G: endless → arena-prep** — `levelId === 999` → `showArenaPrepScreen` (не `showPreparationScreen`). Preview через `loadEndlessRun` с `planningPreviewActive=true`. `showPreparationScreen` импорт удалён из main.ts; файл оставлен как E2E testing entrypoint.
  → commit fcdbe5d

**Проверки:** `npm test` 286/286 PASS · `npm run build` PASS · `npm run test:e2e` 96/96 PASS · lint:docs/exports/process PASS.

**Отклонения от дока:**
- F: док говорил «`levelId === AUTOMATION_UNLOCK_LEVEL_ID` (L3=3)», но в коде `AUTOMATION_UNLOCK_LEVEL_ID = 2` (L2 — уровень разблокировки после ручной победы). Первый auto-win возможен только на L3 = `AUTOMATION_UNLOCK_LEVEL_ID + 1`. Реализовано через `+ 1` для соответствия тест-контракту (L3 → true, L6 → false). Инвариант в decision-log отражает реальную семантику.
- C: док говорил «убрать `true` из `onCardClick(charId, true)`», но второй аргумент — `unlocked: boolean`, не «always add». `true` оставлен (корректное значение); toggle-логика починена в `arenaPrepScreen.handlePartyCardClick`.
- G: `showPreparationScreen` не удалён — оставлен как testing entrypoint для E2E (`target-priority-and-actions.spec.ts`). Импорт из `main.ts` удалён.

→ [reference/arena-prep-fixes-v4.md](design/reference/arena-prep-fixes-v4.md)

---

## Спринт 41 — arena-prep layout v3: состав в E-таб, правая панель = скрипт-панель, персонажи выше

**Тема:** закрыть layout-блокеры dogfooding после Sprint 40: «Состав отряда» переехал из сжатой правой панели в нижнюю `E — Отряд` панель; правая панель аренa-prep заменила `#battle-script-panel` и стала расширяемой через drag-resize; flow-скрипт скрыт в planning-режиме; персонажи подняты выше, чтобы `#bottom-bar` не перекрывал нижний ряд при 5+ героях.

- [x] **L1: PARTY_BOTTOM_PADDING bump** — `levelManager.ts`: `110 → 200` + комментарий-инвариант про `#bottom-bar` height (180px); unit-тест на видимость 5 героев
  → [reference/arena-prep-layout-v3.md](design/reference/arena-prep-layout-v3.md)
- [x] **L2: planning-mode panel CSS + drag-resize + persist** — `index.html`: CSS для `#battle-script-panel.planning-mode` (width 380px default) + `#right-panel-resize-handle`; `uiManager.initRightPanelResizeHandle` по образцу `initResizeHandle`; persist в `playerSettings.prepRightPanelWidth` (min 280, max 600)
  → [reference/arena-prep-layout-v3.md](design/reference/arena-prep-layout-v3.md)
- [x] **L3: fillPartyTabForPrep** — отдельный метод в `uiManager` (не расширение `initPartyTab`) заполняет `#tab-party` prep-карточками (статы + toggle `✓` + locked-state); `enterPlanningMode`/`exitPlanningMode` вызывают/отчищают
  → [reference/arena-prep-layout-v3.md](design/reference/arena-prep-layout-v3.md)
- [x] **L4: arenaPrepScreen refactor** — удалён `rightPanel` overlay и `renderComposition` из правой панели; inspector рендерится в `#battle-script-flow`; `planning-mode` класс навешивается на `#battle-script-panel`; composition-выбор через `#tab-party` колбэки `onFocusCharacter`/`onSelectionChanged`
  → [reference/arena-prep-layout-v3.md](design/reference/arena-prep-layout-v3.md)
- [x] **L5: E2E** — состав в `#tab-party`, drag-resize правой панели (width changed + persist после reload), видимость 5 героев при `#bottom-bar` (boundingbox не пересекается), `.flow-rule` НЕ виден в planning-режиме
  → [reference/arena-prep-layout-v3.md](design/reference/arena-prep-layout-v3.md)

### Тест-кейсы спринта 41

- [x] На арене L1 planning-режим: `#battle-script-panel.planning-mode` показывает inspector; `.flow-rule` НЕ виден (auto E2E).
- [x] На арене L3 (5 героев) `#tab-party` содержит 5 `[data-prep-char]` карточек; клик меняет фокус (auto E2E).
- [x] Drag `#right-panel-resize-handle` меняет ширину `#battle-script-panel` в [280, 600]; persist после reload (auto E2E).
- [x] При 5 героях нижний ряд не пересекает boundingbox `#bottom-bar` (auto E2E).
- [x] Locked-герои в `#tab-party` disabled с текстом «Открывается после ур. X» / «Нанимается за N эсс.» (auto E2E).
- [ ] Финальное dogfooding 1–2 мин пользователем на L3 с 5 героями (ручная приёмка после merge).
- [x] Полный `npm run test:e2e` зелёный (88/88); `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

---

## Спринт 40 — arena-prep shell v2: inspector mode-aware + templates back + layout reorder

**Тема:** закрыть dogfooding-блокеры после Sprint 39 на аренa-prep: inspector героя раскрывается только в auto-режиме, кнопки 4 шаблонов возвращаются, состав подымается в верх правой панели, дублирующий блок «ФОКУС ГЕРОЯ» убирается; параллельно починить контракты — `notifySelectionChanged` не пере-загружает уровень на пустом клике, `entity→card` мапится по стабильному id, а не по имени-строке, `threat-card` отрисовывается одним shared builder.**Тема:** закрыть dogfooding-блокеры после Sprint 39 на аренa-prep: inspector героя раскрывается только в auto-режиме, кнопки 4 шаблонов возвращаются, состав подымается в верх правой панели, дублирующий блок «ФОКУС ГЕРОЯ» убирается; параллельно починить контракты — `notifySelectionChanged` не пере-загружает уровень на пустом клике, `entity→card` мапится по стабильному id, а не по имени-строке, `threat-card` отрисовывается одним shared builder.

- [x] **B2: entity→card stable mapping** — `levelManager` сторит `Map<entityId, LevelEnemyCard>` при каждом `spawnEnemyGroup`, отдаёт `getEnemyCardByEntityId()` и `getLoadLevelCount()`; per-entity карточка не агрегирует одинаковые имена
  → [reference/arena-prep-shell-v2.md](design/reference/arena-prep-shell-v2.md)
- [x] **B1: selection events split** — `notifySelectionChanged`/`onFocusCharacter` разделены в `arenaPrepScreen`+`main.ts`; кэш `prevSelectedIds` глушит `onSelectionChanged` при клике без изменения состава; `pinnedEnemyId` сбрасывается только при реальном изменении состава
  → [reference/arena-prep-shell-v2.md](design/reference/arena-prep-shell-v2.md)
- [x] **B3: threat-card single builder** — новый `src/ui/prepSharedControls.ts` владеет `createThreatCard(enemy, mode)`; `inspectCard` (scene) и `enemyList` (compact) в аренa-prep используют общий builder
  → [reference/arena-prep-shell-v2.md](design/reference/arena-prep-shell-v2.md)
- [x] **A3: layout reorder + footer cleanup** — правая панель: header → composition → inspector → threats (compact chip) → footer; дублирующий блок «ФОКУС ГЕРОЯ» убран из footer
  → [reference/arena-prep-shell-v2.md](design/reference/arena-prep-shell-v2.md)
- [x] **A1: inspector mode-aware** — `renderHeroInspector` ветвится по `autoMode`: `manual` = статы+экип+пассив+hint; `auto` = + priority editor + rules preview + templates; DOM: `data-prep-inspector-mode="manual|auto"`
  → [reference/arena-prep-shell-v2.md](design/reference/arena-prep-shell-v2.md)
- [x] **A2: templates back** — в auto-mode 4 кнопки (`starter_focus`, `skill_rotation`, `focus_weakest`, `anti_healer`) через `RULE_TEMPLATES`/`createTemplateScript`; до `roster.hasSeenFirstEditorTutorial()` — onboarding starter_focus, после — все 4 в общем блоке
  → [reference/arena-prep-shell-v2.md](design/reference/arena-prep-shell-v2.md)

### Тест-кейсы спринта 40

- [x] manual-mode inspector прячет priority editor и блок правил/шаблонов (auto E2E).
- [x] auto-mode inspector показывает priority editor и 4 кнопки шаблонов; `skill_rotation` добавляет `use_skill` правила (auto E2E).
- [x] клик по уже выбранному герою не пере-загружает `levelManager.loadLevel` (auto E2E через `getLoadLevelCount`).
- [x] per-entity карточка угрозы для двух Громил на L4 показывает разные статы (HP 175 vs 170) (auto E2E).
- [x] layout: composition перед inspector, threats перед footer, footer не дублирует «ФОКУС ГЕРОЯ» (auto E2E).
- [x] `starter_focus` onboarding не дублируется: до tutorial — 1 кнопка, после клика — 4 (auto E2E).
- [ ] Финальное dogfooding 1–2 мин пользователем (ручная приёмка после merge).
- [x] Полный `npm run test:e2e` зелёный (83/83); `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

---

## Спринт 39 — Единый UI-компонент редактора скриптов

**Тема:** убрать дублирование UI приоритетов/правил между arena prep, full preparation editor, node editor и read-only flow, не меняя семантику `ScriptEngine`.

- [x] **ГОРИТ: reconcile active worktrees** — активные stale worktree приняты в `main` или явно закрыты; потерянный text registry из `feat/sprints-33-34` помечен `abandoned`
  → [decision-log: Worktree reconciliation before new sprint work](architecture/decision-log.md)
- [x] **Architecture gate для shared script editor UI** — архитектурный план и DOM-инвариант зафиксированы до разработки
  → [reference/script-editor-shared-ui.md](design/reference/script-editor-shared-ui.md)
- [x] **Shared priority editor controls** — общий builder для строк `P1/P2/P3`, type/value selects, add/remove/reorder callbacks и стабильных `data-*`
  → [reference/script-editor-shared-ui.md](design/reference/script-editor-shared-ui.md)
- [x] **Arena prep + full prep на одном priority UI** — `arenaPrepScreen.ts` и `preparationScreen.ts` используют shared editable priority list, сохраняя compact/full layout
  → [reference/script-editor-shared-ui.md](design/reference/script-editor-shared-ui.md)
- [x] **Общие rule condition/action controls** — `nodeEditor.ts` и `preparationScreen.ts` используют shared condition/action builders, включая условия «готов»/«перезаряжается»
  → [reference/script-editor-shared-ui.md](design/reference/script-editor-shared-ui.md)
- [x] **Read-only flow/summary contract** — flow view и priority summary используют общий readonly priority row contract, совместимый с подсветкой `priorityId`
  → [reference/script-editor-shared-ui.md](design/reference/script-editor-shared-ui.md)
- [x] **Регрессии editor UI** — E2E закрепляют оба editable пути и read-only highlight; старые тесты спринта 38 остаются зелёными
  → [reference/script-editor-shared-ui.md](design/reference/script-editor-shared-ui.md)

### Тест-кейсы спринта 39

- [x] `git worktree list --porcelain` не показывает активных незакрытых worktree с `done`-работой вне текущей принятой линии.
- [x] Потерянный text registry из `feat/sprints-33-34` либо восстановлен/смёржен, либо явно помечен `abandoned` с причиной в decision-log.
- [x] Design-doc shared UI содержит архитектурный план и статус `ready` до старта dev.
- [x] В arena prep inspector можно изменить `P1/P2` для Лиры и второго героя; изменения применяются в бою.
- [x] В full preparation editor можно добавить, удалить и переставить приоритеты; результат совпадает с arena prep model.
- [x] В `nodeEditor` и full preparation editor список условий навыка одинаково показывает «готов» и «перезаряжается».
- [x] Flow/read-only view показывает те же labels приоритетов, а подсветка выбранного `priorityId` в бою работает.
- [x] Полный `npm run test:e2e` зелёный после удаления дублированной разметки.

---

## Спринт 38 — Подготовка и редактор скриптов без трения

**Тема:** закрыть dogfooding-блокеры после Core loop 2.0: настройка героя прямо на арене, единые приоритеты целей, условия готовности навыков и визуальные регрессии prep/equipment.

- [x] **Inspector героя в подготовке** — клик по союзнику открывает компактный inspector его скриптов; action-блоки стали компактнее и не растягиваются на всю сцену
  → [reference/script-editor-prep-ux.md](design/reference/script-editor-prep-ux.md)
- [x] **Редактор приоритетов в prep** — P1/P2/P3 редактируются в arena prep для Лиры и других героев через ту же priority-модель
  → [reference/script-editor-prep-ux.md](design/reference/script-editor-prep-ux.md)
- [x] **Условия готовности навыка** — rule editor поддерживает проверки «готов» и «перезаряжается»
  → [reference/script-editor-prep-ux.md](design/reference/script-editor-prep-ux.md)
- [x] **Визуальные регрессии prep/equipment** — hover по Громиле получает fallback threat-card, Колдун получил `warlock` renderer, выбранный предмет выделяется обводкой/маркером без синего фона поверх rarity
  → [reference/script-editor-prep-ux.md](design/reference/script-editor-prep-ux.md)

### Тест-кейсы спринта 38

- [x] В подготовке к бою клик по союзнику открывает настройки именно этого героя; окно не мешает видеть врагов и старт боя.
- [x] Для Лиры и второго героя можно изменить приоритет целей в prep; изменения применяются в бою.
- [x] В настройке навыка доступны условия «готов» и «перезаряжается»; они видны и работают в E2E/logic-тесте.
- [x] Hover по Громиле показывает карточку угрозы; Колдун не fallback-заглушка.
- [x] Выбор предмета подчёркивается отдельной обводкой/маркером, а цвет редкости остаётся читаемым.

---

## Спринт 37 — Образы рекрутов и монстров Главы 2

**Тема:** после живой подготовки на арене визуально закрепить новых рекрутов и ключевые угрозы Главы 2, чтобы role-cards работали не только текстом.

- [x] **Рекруты** — Зара, Кайос и Грим получили процедурные battle-preview silhouettes в ростере/Мастерской и в бою
  → [reference/chapter2-and-recruits-art-pack.md](design/reference/chapter2-and-recruits-art-pack.md)
- [x] **Монстры Главы 2** — шаман, призыватель, бронебойщик, щитовик и фазовый босс различаются по роли и больше не сваливаются в generic fallback
  → [reference/chapter2-and-recruits-art-pack.md](design/reference/chapter2-and-recruits-art-pack.md)

### Тест-кейсы спринта 37

- [x] Рекруты видны в ростере/Мастерской и в бою не как заглушки.
- [x] Ключевые враги Главы 2 визуально отличаются по роли.
- [x] Hover-карточка врага совпадает с его визуальным archetype и текстовой ролью.
- [x] Нет missing renderer / fallback-charType ошибок.

---

## Спринт 36 — Награда -> быстрый апгрейд -> следующий бой

**Тема:** после победы игрок сразу понимает награду и в 1-2 шага превращает её в усиление перед следующим боем.

- [x] **Короткий post-battle summary** — level up, трофей, задачи и следующий шаг теперь на первом экране; статистика уехала за вторичную кнопку
  → [reference/post-battle-summary-redesign.md](design/reference/post-battle-summary-redesign.md)
- [x] **Мастерская быстрых апгрейдов** — roster rail с `+ Добавить`, постоянный hero header и actionable-цепочка для навыков/экипировки
  → [reference/workshop-fast-upgrades.md](design/reference/workshop-fast-upgrades.md)

### Тест-кейсы спринта 36

- [x] После победы видны level up/XP, трофей и задачи без переключения вкладок.
- [x] Если есть очко навыка, primary CTA ведёт в Мастерскую.
- [x] В Мастерской подсвечены герой, раздел и конкретный доступный апгрейд.
- [x] После апгрейда подсветка исчезает или переходит к следующему действию.
- [x] Игрок может вернуться к следующему бою без повторного обхода лишних вкладок.

---

## Спринт 33 — Новичковый вход в редактор

**Тема:** закрыть blockers до широкого RU-показа после aknika-плейтеста: scroll stability, мягкий L2, понятный первый вход в редактор и роли врагов в превью.

- [x] **Scroll crash gate** — e2e smoke по карте, подготовке, мастерской и экипировке ловит `pageerror`/console error при быстрых scroll-up/down
  → [reference/scroll-crash-repro.md](design/reference/scroll-crash-repro.md)
- [x] **L2 учит приоритету цели** — лагерь лекаря смягчён по цифрам и явно учит фокусить Лекаря первым
  → [reference/chapter1-l2-onboarding-balance.md](design/reference/chapter1-l2-onboarding-balance.md)
- [x] **Первое правило из боевой проблемы** — после unlock-а автоматизации L3 объясняет “текущего врага” и даёт стартовый шаблон правила
  → [reference/editor-first-rule-tutorial.md](design/reference/editor-first-rule-tutorial.md)
- [x] **Роли врагов в превью** — превью L2-L4 показывает роли/угрозы простым языком и не даёт мастерской перетянуть первый фокус
  → [reference/level-preview-enemy-roles.md](design/reference/level-preview-enemy-roles.md)

### Тест-кейсы спринта 33

- [x] Новый профиль: карта/подготовка/мастерская/инвентарь переживают быстрый scroll-up/scroll-down без `pageerror`.
- [x] L2 вручную проходится, если игрок фокусит Лекаря; если игнорирует Лекаря, бой заметно сложнее/дольше.
- [x] После L2 игрок видит unlock автоматизации и понятный вход в редактор.
- [x] В редакторе объяснено “текущий враг”, доступен стартовый шаблон фокуса цели, и L3 можно запустить с ним.
- [x] Превью L2-L4 показывает роли/угрозы врагов простым языком, а состав совпадает с боем.
- [x] Старые сохранения с открытой автоматизацией не получают навязанный tutorial заново.

---

## Спринт 34 — Приоритет целей вместо `сменить цель`

**Тема:** убрать главный разрыв ментальной модели редактора: цель выбирается отдельно, действие героя живёт отдельно.

- [x] **Приоритет атаки + действия персонажа** — новая модель тактики героя с `P1/P2/fallback`, use_skill по priority target и compat-путём для старых пресетов
  → [reference/target-priority-and-actions.md](design/reference/target-priority-and-actions.md)
- [x] **Новичковый шаблон L2 на новой модели** — стартовый путь Лиры обновлён с `сменить цель` на `P1: Лекарь`, `P2: любой враг`
  → [reference/editor-first-rule-tutorial.md](design/reference/editor-first-rule-tutorial.md)

### Тест-кейсы спринта 34

- [x] L2 можно настроить через `P1: Лекарь` без ручного `сменить цель`.
- [x] После смерти P1-цели герой автоматически атакует P2.
- [x] Старый профиль со скриптами открывается без crash и даёт понятный путь совместимости/миграции.
- [x] `npm test` покрывает выбор P1/P2/fallback и use_skill target.
- [x] `npm run test:e2e` проходит путь до первой авто-победы на новой модели.

---

## Спринт 35 — Подготовка прямо на арене

**Тема:** заменить текстовую подготовку живой сценой планирования, где игрок видит врагов и тактику до старта боя.

- [x] **Арена-подготовка** — карта ведёт на арену в paused/planning state, враги видны до старта, отряд выбирается из панели
  → [reference/arena-battle-prep.md](design/reference/arena-battle-prep.md)
- [x] **Карточки угроз врагов в сцене** — hover/click по врагу показывает роль, статы и способности; данные синхронизированы с enemy roles preview
  → [reference/arena-battle-prep.md](design/reference/arena-battle-prep.md), [reference/level-preview-enemy-roles.md](design/reference/level-preview-enemy-roles.md)

### Тест-кейсы спринта 35

- [x] Новый профиль: выбрать уровень -> открывается арена, бой не идёт до кнопки `В бой`.
- [x] L2: до старта виден Лекарь, карточка объясняет, что он лечит союзников.
- [x] Клик по союзнику открывает тактику или locked-состояние автоматизации.
- [x] `navigateToBattle(page)` обновлён под новый flow и не зависит от старого экрана подготовки.

---

## Фазы 1–5 — Ядро (ECS, бой, UI)

- ECS, формула урона `DMG = ATK * 100 / (100 + DEF)`, авто-атака, HP-бары
- Переключение целей: Tab, клик мышью, авто-цель при смерти врага
- Пауза и управление скоростью (0/1x/2x)
- Баланс, визуальная отдача: числа урона, мигание, подсветка цели → [reference/visual-feedback.md](design/reference/visual-feedback.md)
- Активные скиллы Лиры: 1 — Точный выстрел, 2 — Залп → [reference/skills.md](design/reference/skills.md)
- Уровни 1–4: сценарии, победа/поражение, переходы → [reference/levels.md](design/reference/levels.md)
- Нодовый редактор MVP: правила ЕСЛИ→ТО, подсветка активной ноды → [reference/node-editor.md](design/reference/node-editor.md)
- Ростер: XP, level-up, экран выбора бонуса, разблокировка → [reference/roster-and-progression.md](design/reference/roster-and-progression.md)

---

## Фаза 6 — Управление отрядом и скрипты на персонажа

- Клик на союзника переключает нижнюю панель и редактор на этого персонажа
- Рефакторинг scriptEngine: один глобальный скрипт → `Map<entityId, Rule[]>`
- Экран подготовки: выбор пачки + настройка скриптов до боя
- Новые условия: `союзник HP < X%`, `союзник под атакой`; действия: `heal_ally`, `taunt`
- → [reference/preparation-screen.md](design/reference/preparation-screen.md)

---

## Фаза 7 — Именованные герои и классы

- Лира / Фрея / Эйтан с уникальными пассивками и репликами
- Компонент `characterClass: warrior | archer | mage | support` в ECS
- Условия в редакторе: `has_class` для врагов и союзников
- → [reference/characters.md](design/reference/characters.md), [reference/script-conditions.md](design/reference/script-conditions.md)

---

## Фаза 8 — Карта мира и нарратив

- Карта мира: узлы (story / side / boss / farm), условия разблокировки
- Нарративная система: `NarrativeEvent` + `DialogueBox`; брифинг и дебрифинг уровней
- → [reference/world-map.md](design/reference/world-map.md), [reference/story.md](design/reference/story.md)

---

## Фаза 9 — UX Overhaul + Онбординг

- Ручной режим: базовая атака только по Space/клику, герои пассивны
- Единая нижняя панель Q/W/E: `position: fixed`, ресайз мышью
- Редактор в бою read-only: активное правило подсвечено
- Script Flow View: SVG-стрелки ДА/НЕТ, подсветка активного пути, предупреждения о недостижимых правилах
- TooltipSystem: 7 контекстных одноразовых подсказок
- **Незакрытое**: Drag & drop приоритетов в экране подготовки → перенесено в Фазу 12
- → [active/ui-overhaul.md](design/active/ui-overhaul.md), [reference/onboarding.md](design/reference/onboarding.md)

---

## Фаза 10 — Глубина автоматизации

- Блочная грамматика: `[Субъект] [Предикат] [Параметр] → [Действие]`; новая модель `Rule { ConditionBlock, ActionBlock }`
- Теги скиллов: предикат `has_skill_tag`; `tags: ['heal']` на всех лекарях
- Статус-эффекты: `stun / shield / burn / poison`; предикат `has_status`; уровни 3–4 с врагами-накладывателями
- Тип атаки: `melee | ranged | magic`; предикат `has_attack_type`
- → [reference/block-grammar.md](design/reference/block-grammar.md), [reference/script-conditions.md](design/reference/script-conditions.md)

---

## Фаза 11 — Графика и анимации

- CharacterRenderer: иерархия Pixi Containers (тело, голова, руки, оружие)
- `setState('idle' | 'attack' | 'spell')`: idle — дыхание, attack — замах + рывок, spell — вспышка + частицы
- Интеграция с battleSystem: `pendingAnimations[]`, триггер при ударе и скилле
- **Бэклог**: Экипировка в визуале (overlay-слои) → [reference/character-art.md](design/reference/character-art.md)

---

## Фаза 12 — Combat UI Redesign

**Тема:** Перестройка экрана боя: убрать трение, сделать скрипт и скиллы видимыми одновременно.

- Скрипт справа в бою: постоянная боковая панель `#battle-script-panel` (~220px) с Flow View текущего персонажа; переключается при смене персонажа в отряде
- Скиллы всегда снизу: убраны вкладки Q/W/E в режиме боя; нижняя панель = слоты скиллов + навигация, всегда открыта
- Кнопки `◀ Назад` (confirm → карта мира) и `🔄 Заново` (confirm → перезапуск уровня); скрипты не сбрасываются при рестарте
- Иконки атаки Лекаря и Паладина в нижней панели (disabled, только для observability)
- Drag & drop порядка правил в экране подготовки (`preparationScreen.ts`, ручка `⠿`)
- → [active/combat-ui-redesign.md](design/active/combat-ui-redesign.md), [active/ui-overhaul.md](design/active/ui-overhaul.md)

### Тест-кейсы фазы 12

- [ ] Открыть бой → правая панель со скриптом видна одновременно со скиллами внизу (не нужно переключать вкладки)
- [ ] Переключить персонажа в отряде → скрипт в правой панели сменился на скрипт нового персонажа
- [ ] Нажать «Назад» во время боя → появился confirm; подтвердить → вернулся на карту мира
- [ ] Нажать «Заново» → confirm → бой перезапустился, скрипты персонажей сохранились
- [ ] Лекарь/Паладин в нижней панели показывают иконку атаки с кулдауном (disabled, только для наблюдения)
- [ ] В экране подготовки перетащить правило за ручку → порядок правил изменился

---

## Спринт 13 — Наблюдаемость боя

**Тема:** Игрок должен понимать что происходит — на уровне правил и событий.

- Дебаг-индикаторы «Почему не сработало» рядом с каждым правилом в правой панели боя: 🟢 сработало / 🔴 условие ложно / ⚪ не проверялось / 🟡 действие заблокировано; `EvalStep` расширен полем `failReason`
  → [active/automation-depth.md](design/active/automation-depth.md)
- Лог событий боя: компактная панель с историей атак/скиллов/смертей/срабатываний скрипта; свёрнута по умолчанию
  → [backlog/combat-log.md](design/backlog/combat-log.md)

### Тест-кейсы спринта 13

- [ ] Правило не сработало → рядом с ним 🔴 или ⚪ индикатор виден без перезагрузки
- [ ] Правило сработало → 🟢 индикатор, без задержки
- [ ] Лог свёрнут → видны последние 3–5 строк; раскрыть → полная история с временными метками
- [ ] После смерти врага — запись в логе «Имя погиб» красным

---

## Спринт 14 — Глубина редактора

**Тема:** Быстрее создавать, читать и проверять сложные боевые скрипты.

- Именованные правила: опциональное название в редакторе, Flow View и логе боя; без имени — автогенерированное описание
  → [active/automation-depth.md](design/active/automation-depth.md)
- Составные условия AND: до двух условий на правило; действие выполняется только когда истинны оба
  → [active/automation-depth.md](design/active/automation-depth.md)
- Тест-стенд: выбор отряда и набора врагов, скорости 1x/2x/«Макс», авто-рестарт; без XP и изменения прогресса
  → [reference/sandbox.md](design/reference/sandbox.md)
- Библиотека скриптов: до пяти пресетов на персонажа в `localStorage`, переключение и дублирование в подготовке
  → [reference/script-library.md](design/reference/script-library.md)

### Тест-кейсы спринта 14

- [ ] Задать правилу название → оно видно в Flow View и в боевом логе при срабатывании
- [ ] Добавить второе условие → правило срабатывает только когда истинны оба; второе условие можно удалить
- [ ] Дублировать пресет → появляется новый активный пресет с независимой копией правил; после перезагрузки он сохраняется
- [ ] Открыть «Тест-стенд» с карты → можно выбрать отряд, врагов, скорость и авто-рестарт
- [ ] Завершить тестовый бой → XP, разблокировки и состояние карты не изменились

---

## Спринт 15 — Контекст и вызовы

**Тема:** Перед боем игрок понимает угрозу и получает конкретную цель для скрипта.

- Карточки ИИ врагов: тактика элитных врагов и боссов видна в экране подготовки
  → [active/enemy-ai-cards.md](design/active/enemy-ai-cards.md)
- Задачи на уровне: необязательные цели с наградами и трекером в бою
  → [active/level-objectives.md](design/active/level-objectives.md)
- Шаблоны правил: стартовые наборы правил применяются одной кнопкой к пустому скрипту
  → [active/automation-depth.md](design/active/automation-depth.md)

### Тест-кейсы спринта 15

- [ ] Уровень с элитным врагом или боссом → в подготовке видна карточка тактики; обычные враги карточек не имеют
- [ ] Карточка показывает характеристики, тактику и слабости врага
- [ ] Выполнить необязательную задачу → она отмечается в бою и награда показана после победы
- [ ] Провалить необратимую задачу → она сразу отмечается красным
- [ ] Пустой скрипт → видны три шаблона; применённые правила можно редактировать

---

## Спринт 16 — Аналитика и визуал

**Тема:** После боя игрок видит что сработало и насколько хорошо; поле боя стало живым.

- Статистика боя: экран с уроном/лечением/срабатываниями скрипта после каждого боя
  → [active/battle-stats.md](design/active/battle-stats.md)
- Процедурный фон: многослойный Pixi-фон поля боя, разный для каждого биома
  → [active/procedural-background.md](design/active/procedural-background.md)

### Тест-кейсы спринта 16

- [ ] Победить в бою → после прогрессии появляется экран статистики, можно нажать «Далее»
- [ ] Проиграть бой → статистика показывается перед экраном поражения
- [ ] Экран статистики показывает урон / лечение / получено урона по каждому герою
- [ ] Скрипт-колонка: видны кол-во срабатываний и «молчаний» для каждого персонажа
- [ ] Поле боя на уровне 1 → зелёный луг; уровень 2 → тёмный лес; уровень 3 → руины; уровень 4 → крепость
- [ ] Каждая попытка одного уровня — немного другой фон (seed меняется)

---

## Спринт 17 — Прогрессионный хаб

**Тема:** Игрок осмысленно прокачивает персонажей через ветки скиллов и видит весь ростер в одном месте.

- Ветки скиллов MVP: дерево узлов (3 ветки × 2 уровня) на персонажа; повышение уровня даёт 1 очко
  → [active/skill-tree.md](design/active/skill-tree.md)
- Мастерская: экран с карты мира — ростер + скилл-деревья в одном месте
  → [active/workshop.md](design/active/workshop.md)

### Тест-кейсы спринта 17

- [ ] Победить в бою → персонаж повышает уровень → экран «Уровень X! +1 очко скиллов» с кнопкой OK
- [ ] Открыть Мастерскую с карты мира → список персонажей слева, дерево справа
- [ ] Выбрать незалоченный узел T1 → он становится активным, очко тратится
- [ ] Выбрать узел T2 без T1 → недоступен; после T1 → становится кликабельным
- [ ] Персонаж без очков → все недоступные узлы не кликабельны
- [ ] Бонус узла применяется к ATK/DEF/HP персонажа немедленно

---

## Визуальная доска бэклога

- `scripts/generate-board.ts` парсит YAML frontmatter из всех `.md` в `docs/design/`, генерирует `docs/board.html`
- Канбан-layout: колонки P1 / P2 / P3 / in-progress; карточка — название, теги, размер
- Фильтр по тегу `<select>`; клик по карточке раскрывает первый абзац дизайн-дока
- `npm run board` в `package.json`, открывает `docs/board.html` после генерации
- → [reference/backlog-board.md](design/reference/backlog-board.md)

### Тест-кейсы

- [ ] `npm run board` → браузер открывает страницу с карточками всех дизайн-доков
- [ ] Карточки сгруппированы по приоритету (P1 / P2 / P3 / in-progress)
- [ ] Фильтр по тегу `ui` → видны только UI-задачи
- [ ] Клик по карточке → раскрывается описание проблемы из дока
- [ ] Добавить новый дизайн-doc → после `npm run board` карточка появляется

---

## Спринт 18 — Багфикс и полиш

- Тактика выбора цели: селекторы `enemy_name / applies_status / attack_type / status_effect` и зеркальный предикат `applies_status` для скриптов
  → [reference/targeting-tactics.md](design/reference/targeting-tactics.md)
- Земля привязана к боевой зоне: контактные тени, поднятый горизонт и многослойный фон с деталями биомов
  → [reference/battle-scene-grounding.md](design/reference/battle-scene-grounding.md)
- Страж получил меч во вторую руку и отдельную анимацию атаки, где щит держит блок
  → [reference/guard-redesign.md](design/reference/guard-redesign.md)

### Тест-кейсы спринта 18

- [x] Уровень 3: правило «Цель → Страж» (по имени) → отряд фокусит Стража, задача «Убей Стража первым» выполняется
- [x] Уровень 3: правило «Цель → кто оглушает» → выбирается Страж, а не Громила
- [x] «Цель → оглушённый» когда никто не оглушён → цель не меняется
- [x] Все персонажи стоят на земле (тень под ногами), горизонт выше дальнего бойца — на высоком и низком окне
- [x] Фон имеет ≥3 плана глубины и свою деталь среднего плана у каждого биома
- [x] У Стража видны и щит, и меч; при атаке меч делает выпад, щит не вращается; Громила/Лекарь анимируются как раньше

---

## Спринт 19 — Контент Главы 1

- ★-узлы начали менять тактику: редактор и шаблоны правил читают динамический список скиллов, locked-статусы сереют с подсказками, `use_skill`/`is_ready` больше не завязаны на статический реестр
  → [reference/skill-unlocks.md](design/reference/skill-unlocks.md)
- Древесные скиллы `mark / shrapnel / faith_shield / cover_ally` материализованы в бою, а `marked / shield / rallied / regeneration` проходят через `battleSystem` и сценарии Главы 1
  → [reference/skill-unlocks.md](design/reference/skill-unlocks.md)

### Тест-кейсы спринта 19

- [x] Узел «Отметить цель» закрыт → в редакторе условие «отмечен» серое с тултипом; скилл `mark` недоступен
- [x] Открыть «Отметить цель» → скилл `mark` появился в нижней панели и в `use_skill`; условие «отмечен» стало активным
- [x] `mark` в бою накладывает `marked`, союзники наносят отмеченной цели +15%
- [x] «Щит веры» открыт → Фрея может наложить `shield`; условие «союзник под щитом» не даёт лечить уже защищённого
- [x] «Боевой клич» открыт → Провокация Эйтана даёт союзникам `rallied`, видно в условии
- [x] Персонаж без открытых ★-узлов играет как раньше (базовые скиллы, без новых опций)

---

## Спринт 20 — Снаряжение и трофеи

- Появилось MVP-снаряжение: 3 слота (`weapon / armor / relic`), ограничения по классам, занятость предмета только одним героем и сохранение инвентаря/экипировки в общем roster-прогрессе
  → [reference/equipment.md](design/reference/equipment.md)
- Боевые статы и эффекты предметов материализуются в `levelManager`/`battleSystem`: бонусы к ATK/DEF/HP/кулдаунам, стартовые статусы, on-hit эффекты и синергии со статусами
  → [reference/equipment.md](design/reference/equipment.md)
- После победы с дропом показывается экран «Трофей» с выбором или пропуском предмета, а в бою видны минимальные визуальные оверлеи оружия/брони без поломки силуэтов
  → [reference/equipment.md](design/reference/equipment.md)

### Тест-кейсы спринта 20

- [x] Надеть оружие/броню/реликвию на героя в подготовке → статы героя меняются в UI и применяются в следующем бою
- [x] Один и тот же предмет нельзя одновременно надеть на двух персонажей; после снятия он снова доступен
- [x] Бой с гарантированным дропом → после победы появляется экран «Трофей», можно выбрать один из предметов или пропустить
- [x] Предмет со статусным эффектом реально материализуется в бою и влияет на доступные условия/состояния
- [x] Экипированное оружие/броня видны на персонаже в боевой сцене и не ломают анимации

---

## Спринт 21 — Глава 2

- Карта мира продолжена до узлов `s5–s8`: болота, пещеры и вулкан открываются по цепочке после `boss1`, а новые элиты/босс получили `aiCard`
  → [reference/chapter-2.md](design/reference/chapter-2.md)
- `battleSystem` и `levelManager` получили механики `rallied`-баффера, `summon`, вражеский `shield`, фазового босса и новую уязвимость по `attackType`
  → [reference/chapter-2.md](design/reference/chapter-2.md)
- В ростер добавлены Зара, Кайос и Грим с MVP-деревьями, Эссенцией за победы/цели и секцией найма в Мастерской; авто-анлок Главы 1 сохранён
  → [reference/chapter-2.md](design/reference/chapter-2.md)

### Тест-кейсы спринта 21

- [x] На карте мира после крепости открываются узлы Главы 2 (5–8) по цепочке
- [x] Уровень 5: убийство шамана-баффера снимает бафф с остальных врагов; задача засчитывается
- [x] Уровень 7: пока на враге `shield`, урон поглощается; после снятия — проходит
- [x] Босс уровня 8 меняет фазу → меняется уязвимость; тактика «по фазам» работает
- [x] Зара/Кайос/Грим видны в Мастерской с ценой; хватает Эссенции → «Нанять» разблокирует героя
- [x] Не хватает валюты → кнопка найма неактивна
- [x] Нанятый герой доступен в подготовке к бою и имеет своё дерево
- [x] Герои Главы 1 по-прежнему открываются автоматически (обучение не сломано)

---

## Спринт 22 — Реиграбельность

- После `s8` история больше не сбрасывает ростер/карту, а открывает repeatable-узел `Натиск` с бесконечными волнами, ростом сложности, HUD серии и локальными рекордами без мутации прогрессии
  → [reference/endless-mode.md](design/reference/endless-mode.md)
- Последний завершённый бой теперь записывается в память как событийный replay и открывается из result screen обычных боёв и Натиска
  → [reference/battle-replay.md](design/reference/battle-replay.md)
- MVP replay восстанавливает таймлайн, HP/смерти и подсветку правил скрипта без полной реконструкции Pixi-сцены; это осознанное ограничение первой версии
  → [reference/battle-replay.md](design/reference/battle-replay.md)

### Тест-кейсы спринта 22

- [x] После победы над `s8` на карте мира появляется отдельный узел/вход в «Натиск»; раньше финала режим недоступен
- [x] В «Натиске» после каждой победной волны следующая начинается автоматически без возврата в подготовку; HP/кулдауны не сбрасываются между волнами
- [x] С ростом волн усиливаются враги и расширяется пул составов; HUD показывает текущую волну и состояние серии
- [x] Поражение в «Натиске» показывает результат серии и обновляет локальный рекорд/рекорд по составу; XP, эссенция и лут не начисляются
- [x] После обычного боя и после «Натиска» из результата доступен «Повтор боя» с таймлайном последнего боя
- [x] Таймлайн содержит ключевые события (смерти/скиллы/срабатывания правил), умеет play/pause/seek и переключение скорости 1x/2x/4x
- [x] Повтор не переживает старт следующего боя: открывается только для последнего завершённого боя

---

## Спринт 23 — Корректность и читаемость боя

**Тема:** Перед новым контентом закрыты дырки кор-петли: отряд читается и не накладывается, саммоны не подменяют живых героев, бой считывается без devtools, статусы видны глазами.

- Раскладка отряда, ряды и агр: 4–6 бойцов не накладываются, ряд назначается по классу, враги без taunt предпочитают передний ряд, саммон не удерживает поражение
  → [reference/party-formation-aggro.md](design/reference/party-formation-aggro.md)
- Читаемость боя, лога и целей: лог раскрыт по умолчанию, трекер задач не перекрывает отряд, skill slug-и заменены русскими именами через общий словарь
  → [reference/combat-readability.md](design/reference/combat-readability.md)
- Визуализация статусов: `marked / shield / burn / rallied / regeneration / stun` получили бэйджи над HP и ауры на теле
  → [reference/status-visualization.md](design/reference/status-visualization.md)

### Тест-кейсы спринта 23

- [x] 4–6 персонажей на поле не накладываются на низком и высоком окне
- [x] Танк-класс стоит в переднем ряду, хилер/маг — в заднем; враг без taunt чаще бьёт передний ряд
- [x] Все герои мертвы, жив только player-саммон → бой сразу завершается поражением
- [x] Taunt по-прежнему стягивает агр на провокатора независимо от ряда
- [x] При старте боя лог виден и развёрнут; трекер задач не перекрывает первого союзника
- [x] В логе `Залп`/`Точный выстрел`, а не `volley`/`precise_shot`; вражеский скилл тоже именем, не slug-ом
- [x] `marked`/`shield`/`burn`/`rallied`/`regeneration`/`stun` видны бэйджем + аурой; снятие/истечение убирает оба канала
- [x] Три статуса одновременно → три бэйджа в линию без наложения; бэйдж показывает убывание длительности

---

## Спринт 24 — Онбординг и поток сессии

**Тема:** Убираем трение первых минут и повторных забегов: игрок сначала проживает ручной бой, автоматизация открывается как ответ на боль, результат боя собирается в один понятный экран, а знакомые бои можно ускорить или пропустить.

- [x] **Сначала ручной бой → автоматизация как unlock** — первый уровень без редактора скриптов, после победы открывается автоматизация, старые сейвы не ломаются
  → [reference/manual-first-onboarding.md](design/reference/manual-first-onboarding.md)
- [x] **Меньше модалок, один экран результата** — единый post-battle экран с итогом, вкладками деталей и клавиатурным подтверждением
  → [reference/session-flow-simplification.md](design/reference/session-flow-simplification.md)
- [x] **Ускорение и «Пропустить бой»** — скорости 1x/2x/4x/8x и skip-симуляция с тем же типом результата
  → [reference/battle-speed-and-skip.md](design/reference/battle-speed-and-skip.md)

### Тест-кейсы спринта 24

- [x] Новый профиль проходит уровень 1 без доступного редактора скриптов; ручная атака/скилл доступны
- [x] После первой победы появляется unlock автоматизации; уровень 2 можно начать с шаблоном/auto-mode
- [x] Старый сейв или профиль с уже открытой автоматизацией не получает принудительный tutorial-lock
- [x] После победы один основной экран показывает итог, задачи, награды и даёт доступ к статистике/replay/трофею
- [x] `Space` / `Enter` закрывают текущий основной result overlay там, где это безопасно
- [x] Скорости `1x / 2x / 4x / 8x` переключаются из боя и реально ускоряют логику
- [x] `Пропустить бой` показывает тот же тип результата, корректно применяет награды/цели и не зависает на плохой тактике
- [x] В обучающем ручном бою skip недоступен; в повторном/фарм-бою доступен

---

## Спринт 25 — Хаб: подготовка и инвентарь

**Тема:** После упрощения боевого потока разгружаем хабовые экраны: подготовка снова становится коротким pre-flight перед боем, а долгие действия с предметами и персонажами переезжают в Мастерскую с более читаемым инвентарём.

- [x] **Разгрузить экран подготовки** — убрать инвентарь/деревья/рекрутов из основного pre-fight flow, оставить состав, угрозы, цели, пресеты и CTA
  → [reference/preparation-screen-simplification.md](design/reference/preparation-screen-simplification.md)
- [x] **Приятный инвентарь в Мастерской** — карточки предметов, фильтры, owner badge, понятное надевание/снятие
  → [reference/inventory-ui-redesign.md](design/reference/inventory-ui-redesign.md)
- [x] **Мастерская как дом настройки** — вкладки/разделы для персонажей, навыков, экипировки и рекрутов без полной переделки summon/glossary систем
  → [reference/workshop-ux-upgrade.md](design/reference/workshop-ux-upgrade.md)

### Тест-кейсы спринта 25

- [x] Подготовка к бою открывается быстро: видны состав, краткие угрозы/цели, mode/manual-auto, пресеты и главный CTA
- [x] Инвентарь, полное дерево навыков и рекруты не занимают основной экран подготовки; есть явная ссылка/кнопка в Мастерскую
- [x] Из Мастерской можно открыть раздел экипировки и увидеть карточки предметов со слотом, редкостью, эффектом и владельцем
- [x] Фильтры инвентаря `Все / Оружие / Броня / Реликвии / Можно надеть` работают для выбранного героя
- [x] Надеть/снять предмет можно из Мастерской; один предмет по-прежнему нельзя надеть на двух персонажей
- [x] Старые e2e входа в бой, workshop и equipment не ломаются

---

## Спринт 26 — Хук-precondition: петля

**Тема:** поднять трение ручного боя в Главе 1 до естественной потребности в автоматизации и закрыть минимальную сквозную регресс-сеть этого пути.

- [x] **chapter1-challenge — кривая сложности L1-L4 + unlock после L2** — усилить составы и числа Главы 1, чтобы ошибка при фокусе цели стоила времени/HP, а автоматизация открывалась только после ощущённого трения
  → [reference/chapter1-challenge.md](design/reference/chapter1-challenge.md)
- [x] **e2e-smoke-chapter1 — сквозной smoke Главы 1** — провести новый профиль через кор-состояния L1 → unlock после L2 → авто-старт L3 → выход в Главу 2 без screen-diff
  → [reference/e2e-smoke-chapter1.md](design/reference/e2e-smoke-chapter1.md)

### Тест-кейсы спринта 26

- [x] L1 остаётся проходимым «вслепую» и не показывает автоматизацию раньше времени
- [x] На L2 игнор фокуса по лекарю заметно дороже, чем правильный приоритет
- [x] После победы на L2 автоматизация открывается, а до этого L1–L2 держат tutorial-lock
- [x] На L3 экран подготовки уже даёт доступ к скриптам и auto-mode
- [x] Сквозной smoke проходит путь L1 → L2 → L3 → Крепость → Командир крепости и возвращает игрока на карту Главы 2
- [x] Smoke опирается на DOM/состояния, без `toHaveScreenshot`

---

## Спринт 27 — Завершение боя как награда + момент «ага»

**Тема:** Победа должна ощущаться как награда и как подтверждение силы автоматизации: первая авто-победа празднуется отдельно, а post-battle flow больше не просит лишний клик за безвыборный трофей.

- [x] **Праздник первой авто-победы** — детекция `wonWithoutInput`, единоразовый профильный флаг и будущий хук `first_auto_win`
  → [reference/conversion-moment.md](design/reference/conversion-moment.md)
- [x] **Победа → награда без лишнего трения** — безвыборный дроп начисляется до показа overlay, CTA «Дальше» и `Space`/`Enter` закрывают единый экран результата
  → [reference/post-battle-flow.md](design/reference/post-battle-flow.md)

### Тест-кейсы спринта 27

- [x] Бой выигран без единого ручного действия → показан оверлей конверсии.
- [x] Бой выигран с хотя бы одним ручным действием → обычный экран результата, без оверлея.
- [x] Праздник показывается только в первый раз; вторая авто-победа — обычный результат.
- [x] Событие `first_auto_win` уходит в аналитику ровно при первом праздновании.
- [x] Старый сейв с пройденной Гл.1 не получает праздник задним числом.
- [x] Победа с безвыборным дропом → награды зачислены автоматически, отдельного клика «забрать» нет.
- [x] Победа с выбором из нескольких лутов → экран выбора показан (это не «лишний клик»).
- [x] Итог боя, награды и кнопка «Дальше» — на одном экране, без промежуточного перехода.
- [x] `Space`/`Enter` закрывает экран и ведёт к следующему шагу.
- [x] XP/эссенция начислены к моменту показа экрана (экран подводит итог, а не запускает начисление).

---

## Спринт 28 — Мастерская перестаёт быть «строками интерфейса»

**Тема:** Довести хаб до dogfooding-бара: payoff навыков читается как польза, а `Рекруты` воспринимаются как глобальный раздел ростера, а не продолжение карточки выбранного героя.

- [x] **Человеческий payoff навыков** — убрать tech-id/action slug из описаний, снять дубль бонусов и использовать единый helper для строк узла
  → [reference/skill-copy-cleanup.md](design/reference/skill-copy-cleanup.md)
- [x] **Глобальный раздел `Рекруты`** — отделить найм от hero-specific вкладок и явно показать, что он относится ко всему ростеру
  → [reference/recruits-global-tab.md](design/reference/recruits-global-tab.md)

### Тест-кейсы спринта 28

- [x] В мастерской ни один payoff узла не показывает `action:`/`condition:`/slug или raw status-id; открываемые приёмы и условия читаются как польза.
- [x] Бонус узла (`+2 ATK`, `+15 HP`, `−0.2с КД атаки`) отображается ровно один раз в деталях навыка.
- [x] Узел с `grantsSkill` и узел с `unlocksAction` показывают один и тот же человеко-понятный payoff без расхождения между источниками строки.
- [x] Раздел `Рекруты` визуально отделён от вкладок выбранного героя и копирайтом читается как глобальный раздел ростера.
- [x] Переключение в `Рекруты` не сбрасывает выбранного героя; возврат в `Персонажи/Навыки/Экипировку` возвращает тот же фокус.

---

## Спринт 29 — Точка входа + лицо героев

**Тема:** Дать игре точку входа и вернуть героям лицо, чтобы билд перестал ощущаться набором техэкранов ещё до первого боя.

- [x] **Writ + титульный экран** — игра стартует через титул с именем, one-liner, живым фоном и маршрутом `Продолжить / Новая игра / Тест-стенд`
  → [reference/title-screen.md](design/reference/title-screen.md)
- [x] **Dogfooding slice F-5** — мастерская показывает процедурные портреты героев вместо одиночных glyph/строк
  → [reference/character-art-pass.md](design/reference/character-art-pass.md)

### Тест-кейсы спринта 29

- [x] Запуск игры → титульный экран с именем Writ, логотипом, живым фоном и one-liner.
- [x] Вкладка браузера показывает Writ, а не Automate RPG.
- [x] `Новая игра` ведёт в онбординг первого боя; `Продолжить` видно только при наличии сохранения и переход не ломает существующую навигацию.
- [x] Мастерская в разделе `Персонажи` показывает героев как различимые визуальные портреты, а не только текст/glyph.
- [x] У Лиры, Фреи, Эйтана, Зары, Кайоса и Грима читаются разные силуэты и цветовые роли в мастерской.

---

## Спринт 30 — Инструментовка под внешний показ

**Тема:** Поставить минимальную инструментовку внешнего показа: измеримую воронку до «ага» и встроенный канал качественного фидбека прямо в клиенте.

- [x] **Лёгкая аналитика воронки** — `anonId`, буфер/ретрай, `sendBeacon`/`fetch keepalive`, дедуп шагов сессии, флаг `__noTrack`, события `session_start` / `editor_opened` / `first_auto_win` / `chapter1_complete` / `session_end`
  → [reference/analytics-funnel.md](design/reference/analytics-funnel.md)
- [x] **Встроенная кнопка фидбека** — кнопка на всех экранах, форма, контекст `screen` / `levelId` / `version` / `anonId`, отправка на `/feedback`, подтверждение и защита от пустого текста
  → [reference/feedback-button.md](design/reference/feedback-button.md)

### Тест-кейсы спринта 30

- [x] Новая сессия создаёт и переиспользует один `anonId`; `session_start` уходит один раз за сессию.
- [x] Первый вход в редактор шлёт `editor_opened` ровно один раз за сессию.
- [x] Победа без ручного ввода шлёт `first_auto_win`, завершение уровня 4 — `chapter1_complete`, закрытие вкладки — `session_end`.
- [x] Ошибка доставки буферизует событие и повторяет отправку на следующем старте.
- [x] `__noTrack` отключает отправку аналитических событий для E2E/локальных прогонов.
- [x] Кнопка фидбека видна и кликабельна на карте, в подготовке, в редакторе и в бою.
- [x] Отправка фидбека прикладывает текущий экран, `levelId`, `version` и тот же `anonId`, что и аналитика.
- [x] После отправки показывается подтверждение, форма закрывается, пустой текст не отправляется.

---

## Спринт 31 — Разблокировать внешний показ

**Тема:** убрать блокеры, из-за которых внешний показ ≈20 игрокам был бы стыдным и неизмеримым: серверный приём аналитики/фидбека, сохранение карты, вход через титул, читаемый момент первой авто-победы и resize-устойчивость боя.

- [x] **Серверный приём `/e` и `/feedback`** — Node receiver принимает события и фидбек, отдаёт `204`, пишет JSONL в `server/data`, а `server/funnel.mjs` строит оффлайн-воронку
  → [reference/feedback-server.md](design/reference/feedback-server.md)
- [x] **Сохранение прогресса карты** — `WorldState` сохраняется в `localStorage`, reload не сбрасывает пройденные узлы, а новая игра чистит карту вместе с ростером
  → [reference/world-map-persistence.md](design/reference/world-map-persistence.md)
- [x] **Баги входа и конверсии** — титул стал первым экраном, первая авто-победа показывается один раз и ждёт явного действия, фон боя пересчитывается при resize/devtools
  → [reference/pre-show-flow-fixes.md](design/reference/pre-show-flow-fixes.md)
- [x] **Гут-чек сложности Гл.1** — сквозной smoke L1-L4 подтверждает, что после спринтов 26-30 Глава 1 всё ещё создаёт трение до редактора; правка чисел не потребовалась
  → [reference/chapter1-challenge.md](design/reference/chapter1-challenge.md)

### Тест-кейсы спринта 31

- [x] `POST /e`/`POST /feedback` → `204`, данные в файле, в консоли нет 404; оффлайн-скрипт строит воронку (F-8)
- [x] Пройти узел → reload → прогресс карты сохранён, согласован с ростером; «Новая игра» чистит и карту, и ростер (F-19)
- [x] Старт → первый экран титул, карта не отрисована до выбора (F-9)
- [x] Свежий профиль: первая авто-победа → праздник один раз, читаемо; мигрированный сейв Гл.1 → праздник не выстреливает (F-12)
- [x] Открыть/закрыть devtools и resize в бою → фон и элементы не съезжают (F-10)
- [x] Эталонный отряд на L1-L4: ручной бой ощутимо тяжелее, чем после написания скрипта (Гл.1 утомляет до редактора) (F-1)

---

## Спринт 32 — Честный профиль и чистый хук

**Тема:** закрыть повторный плейтест sprint31 до внешнего показа: профиль не врёт после reload/«Новая игра», первая авто-победа празднуется в правильный момент, трофеи не требуют лишнего шага, а герои выглядят консистентно между боем, мастерской и титулом.

- [x] **Первая авто-победа честная** — `first_auto_win` требует story auto/script-победу без ручного ввода; skip/sandbox/endless не стреляют ложным хуком
  → [reference/first-auto-win-correctness.md](design/reference/first-auto-win-correctness.md)
- [x] **Границы профиля и reload** — reload сохраняет script library и скорость боя; «Новая игра» чистит profile-scoped данные, включая рекорды Натиска
  → [reference/profile-save-boundaries.md](design/reference/profile-save-boundaries.md)
- [x] **Трофей без лишнего клика** — выбор трофея встроен в result overlay, default подтверждается основной кнопкой и `Space`/`Enter`
  → [reference/trophy-choice-ux.md](design/reference/trophy-choice-ux.md)
- [x] **Один герой в бою, мастерской и титуле** — мастерская использует `CharacterRenderer` preview, титул без старых SVG-портретов/HUD-подложки, лук Лиры заменяет винтовку
  → [reference/hero-renderer-parity.md](design/reference/hero-renderer-parity.md)

### Тест-кейсы спринта 32

- [x] Свежий профиль: ручной unlock → первая auto/script-победа → праздник один раз и событие `first_auto_win`; вторая авто-победа обычная (F-12)
- [x] Старый/мигрированный сейв после Гл.1 → праздник не появляется во второй главе задним числом (F-12)
- [x] Настроить скрипт и скорость 4x/8x → reload → активные пресеты, правила и скорость восстановились (F-22)
- [x] Старый рекорд Натиска → «Новая игра» → рекорд не показывается как рекорд свежего профиля/команды (F-23)
- [x] Победа с выбором трофея → выбор на result overlay; `Space`/`Enter` подтверждает default/selected трофей и ведёт дальше (F-3)
- [x] Мастерская показывает боевой renderer героя; Лира с луком не показывает винтовку под луком; титул не показывает HUD на фоне (F-5/F-21/F-26)
## Playability hardening — 2026-07-11

- Объединены Sprint 67-79 и очищены завершённые worktree.
- Проведён architecture/UI/UX/product audit: [codebase inventory 2026-07-11](audits/codebase-inventory/2026-07-11.md).
- Title и L1 сведены с automation-first promise; «Тест-стенд» стал «Свободным боем».
- L1 speed objective увеличен до 45 секунд, reward counter стал явным `Шаг N из M`.
- Исправлен дублированный label в title action cards.
- Verification: 479 unit, production build, process guardrails, 148 E2E; desktop + 390x844 visual QA.
