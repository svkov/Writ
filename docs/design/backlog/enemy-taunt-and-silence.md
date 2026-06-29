---
priority: P2
epic: campaign
tags: [combat, gameplay, progression]
size: L
status: ready
---

# enemy-taunt-and-silence — вражеская провокация и обезмолвливание

## Проблема

[PT 2026-06-29 owner](../../playtests/2026-06-29-owner-pm-followup.md) #4
просит зафиксировать две enemy mechanics: провокацию и silence/обезмолвливание.
Проверка текущих доков показала:

- `taunt` / `Провокация` уже существует как геройская механика Паладина и
  aggro override; [party-formation-aggro](../reference/party-formation-aggro.md)
  закрепляет, что taunt переопределяет выбор цели врага.
- Enemy-side taunt не описан как продуктовый/content contract: нет правила, как
  враг провоцирует отряд игрока и как scripts должны это видеть.
- `silence` / `обезмолвливание` не найден как shipped статус-механика; его надо
  проектировать отдельно от `stun`.

Без таких механик поздние бои рискуют снова стать "один раз настроил и прошел":
враги не ломают автоматизацию новыми понятными задачами.

## Гипотеза и success-метрика

Верим, что enemy taunt and silence дадут скриптам новые читаемые проблемы:
игроку придется обрабатывать "меня отвлекают от приоритета" и "прием временно
нельзя использовать", не превращая бой в случайный запрет действий.

Проверим:

- игрок видит, кто спровоцировал отряд и почему атаки временно идут в него;
- `silence` блокирует только приемы, а не базовую атаку, targeting or movement
  of script flow;
- script/analyzer/flow can explain skipped skill: "герой обезмолвлен";
- fallback attack becomes visibly useful during silence;
- at least two enemies use mechanics in controlled encounters, not as surprise
  punishment.

## Решение

### 1. Enemy taunt: "провокатор стягивает атаки на себя"

Enemy with taunt applies a short status/effect that forces player offensive
target selection to the provocateur, unless the action explicitly ignores taunt
in a future advanced rule.

MVP policy:

- taunt affects offensive actions that choose enemy target via priority/current
  target;
- healing/self-buffs are not redirected;
- taunt has visible status marker on provocateur and affected heroes or at least
  clear flow reason;
- taunt duration short enough to be a tactical window, not a permanent lock.

Candidate enemies:

- Shieldbearer / guardian in Chapter 2 side route: protects healer/caster.
- Chapter 3 guard pair: one provokes while another applies pressure.

### 2. Silence: "приемы временно нельзя использовать"

`silenced` status prevents active skills / `use_skill` actions. Basic attack and
target priority still work. This makes fallback rules matter without hard-stun.

MVP policy:

- if a rule wants to use a skill while hero is silenced, rule is rejected with
  human-readable flow reason;
- script can still fall through to another rule or fallback attack;
- silence can affect players first; enemy usage by players is future scope
  unless a hero branch already needs it;
- silence has a clear icon/aura and copy as `обезмолвлен`, not English `silence`.

Candidate enemies:

- Warlock/cultist: applies short silence to current priority hero.
- Boss phase: pulses silence, forcing scripts to have attack fallback.

### 3. Teach through encounter design

Do not introduce both mechanics in the same first encounter. Suggested ladder:

1. enemy taunt in a fight with one obvious backline threat;
2. silence in a fight where fallback attack still wins slowly;
3. combined late fight where taunt + silence require priority and fallback.

## Feel Contract

**Intended feel.** Враг не "читерит", а ставит понятную задачу для автоматизации:
"сначала снять провокатора or переждать окно" and "если прием запрещен, скрипт
должен иметь запасное действие".

**Anti-goals.**

- Не делать taunt невидимой подменой target priority.
- Не делать silence равным stun: герой не выключается полностью.
- Не вводить английский `silence` in player-facing UI.
- Не ломать доверие к priority list: flow must explain when taunt overrides it.
- Не добавлять новые статусы без визуального/debug contract.

**Tuning surface.**

- Duration/cooldown of enemy taunt and silence.
- Which action types are redirected/blocked.
- Status visual intensity and flow reason copy.
- Encounter placement and enemy counts.
- Analyzer hint for missing fallback during silence-heavy fights.

**Feel regression scenarios.**

- Player priority says `Лекарь`, but enemy guard taunts: attacks go to guard and
  flow says why.
- Taunt expires: same priority list returns to healer without manual retarget.
- Silenced hero tries skill rule: skill is skipped with `обезмолвлен`, then
  fallback attack can fire.
- Basic attack still works while silenced.
- Status badges/aura make taunt/silence visible without reading combat log only.

**Playtest brief.** In the first taunt/silence encounters, ask "why did your hero
attack this target?" and "why did the skill not fire?" Healthy answer names the
enemy mechanic, not "bug" or "script ignored me".

## Реализация

- `src/core/battleSystem.ts`: status/effect model for enemy taunt and silenced
  skill blocking.
- `src/core/scriptEngine.ts`: `use_skill` rejection/fallthrough reason when
  actor is silenced; target resolution reason when enemy taunt overrides target.
- `src/render/statusVisuals.ts`: add visuals for `silenced` and possibly taunt
  if not covered by existing `taunt` visualization.
- `src/content/texts.ts`: Russian names/descriptions/flow reasons.
- Enemy content in `levelManager` / catalog: add enemies and AI cards.
- Tests: unit target resolution and skill blocking, E2E encounter readability.

## Архитектурный план

- **Затронутые системы:** Combat Runtime (`battleSystem.ts`,
  `components.ts::StatusEffectsComponent`, target/action legality),
  ScriptEngine (`resolvePriorityTarget`, action candidate rejection/fallthrough
  and debug reasons), status visuals (`render/statusVisuals.ts`,
  `renderSystem.ts`), Text/Copy registry, enemy/content catalog in
  `levelManager.ts` or the current level catalog owner, enemy AI/card display,
  flow/debug presentation, `scriptRuleAnalyzer.ts` for fallback hints, unit and
  E2E tests.
- **Границы:** BattleSystem owns status application, duration, expiry and final
  mechanical legality. ScriptEngine owns target-priority evaluation, candidate
  rejection reasons and safe fallthrough; it may expose taunt/silence reasons in
  debug but must not create a second target resolver. Content catalog owns which
  enemy applies each mechanic and encounter placement. UI/render consumes status
  and debug facts only; it must not decide target override, silence legality or
  fallback behavior locally. Text/Copy owns player-facing Russian names/reasons.
- **Новые/общие модули:** extend the existing status/effect model and visual
  registry. Add `silenced` to the shared status union/registry and visual specs;
  reuse the existing `taunt` tag/status path where possible, but introduce an
  explicit enemy-taunt effect shape only if the current Paladin taunt data cannot
  express "player offensive actions are redirected to the provocateur". Do not
  create `enemyStatusSystem`, `targetOverrideService` or UI-local mechanics
  helpers.
- **Последовательность:** first write characterization tests for current
  Paladin taunt and target priority/condition-matched-target invariants. Then
  add enemy-taunt contract: offensive enemy-target actions resolve to the active
  provocateur, healing/self-buffs ignore it, expiry restores canonical priority,
  and debug explains the override. Then add `silenced` status: `use_skill`
  candidates are rejected with a human-readable reason, rule evaluation can fall
  through to attack/wait, and basic attack/manual target priority still works.
  Then add visuals/copy, analyzer hint for missing fallback, enemy cards and
  controlled encounter data. Finish with E2E for one taunt encounter and one
  silence encounter.
- **Параллелить можно:** visual glyph/copy work after status ids and reason ids
  are fixed; encounter tuning after unit contracts are green; E2E selectors
  after enemy cards/status hooks exist. Do not parallelize ScriptEngine
  rejection semantics with target-priority or condition-matched-target work.
- **Нельзя делать:** no hidden target mutation without flow/debug reason; no
  silence as full stun; no broad ScriptEngine rule-order/arbitration rewrite; no
  player-facing raw `silence`, `silenced`, `taunt`, `entityId`, class ids or
  skill ids; no Chapter 3 content batch; no local renderer/analyzer decision
  about whether a skill is legal; no new save schema or progression gate in this
  mechanics slice.
- **Tuning/feel guardrails:** taunt and silence are short readable disruptions
  that teach priority robustness and fallback attacks. Taunt duration/cooldown,
  silence duration/cooldown, visual intensity, first encounter placement and
  analyzer hint threshold are tuning surfaces. The player should answer "guard
  provoked me" or "hero is обезмолвлен", not "priority/script is broken".
- **Документация:** update `docs/ARCHITECTURE.md` if status union, status visual
  registry, public ScriptEngine debug payload or level catalog responsibilities
  change. Add `silenced` to `status-visualization` reference after delivery or
  in the same docs update. This gate adds a decision-log invariant for enemy
  taunt/silence ownership and target/skill legality.
- **Архитектурные тесты/guardrails:** unit tests for taunt override precedence
  over priority target, taunt ignoring heal/self-buff, taunt expiry returning to
  priority, `TargetComponent.targetId` canonical state not being permanently
  mutated by the override, silenced skill rejection, fallback attack while
  silenced, and Russian debug/copy reasons. Analyzer test: silence-heavy enemy
  can suggest an attack fallback if a script has only skill rules. E2E: first
  taunt/silence encounters show status visuals/cards and a player-visible reason
  for redirected target/skipped skill.

## Тест-кейсы

- [ ] Enemy taunt redirects offensive player actions to provocateur while active.
- [ ] Taunt does not redirect healing/self-buff rules.
- [ ] After taunt expires, priority target resolution returns to normal.
- [ ] Silenced hero cannot use active skill, but can basic attack.
- [ ] Script with skill rule then fallback attack uses fallback during silence.
- [ ] Flow/debug reason uses Russian copy: `обезмолвлен` / `провокация`, no raw
      English ids.
- [ ] First taunt/silence encounters visually show the status and have enemy card
      explanations before or during the fight.

## Открытые вопросы

- Should enemy taunt affect only direct attacks, or also offensive debuffs/AoE?
  MVP: only target-resolved offensive actions.
- Does player later get silence as a skill/status? Not in this slice unless a
  hero progression branch explicitly needs it.
- Is `Провокация` the final player-facing word for enemy taunt, or should enemy
  cards use softer copy like `Отвлекает от цели` for non-gamers?
