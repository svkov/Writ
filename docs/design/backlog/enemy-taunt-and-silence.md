---
priority: P2
epic: campaign
tags: [combat, gameplay, progression]
size: L
status: needs-architecture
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

- **Затронутые системы:** Combat Runtime, ScriptEngine, Status Visualization,
  Text/Copy, Enemy Content / Level Catalog, Flow/debug reasons, E2E.
- **Границы:** BattleSystem owns status application, duration and mechanical
  legality. ScriptEngine owns explaining why a rule can/cannot fire and falling
  through safely. Content catalog owns which enemies apply mechanics. UI/render
  consumes status/readiness facts; it must not decide target override or skill
  legality locally.
- **Новые/общие модули:** prefer extending existing status/effect paths. Add
  new registry entries only where current status registries already live; do not
  create a separate enemy status system.
- **Последовательность:** first characterize existing taunt target resolution;
  add enemy-side taunt contract/tests; then add `silenced` status and skill
  blocking/fallthrough tests; then visuals/copy; then encounter data; then E2E.
- **Параллелить можно:** copy/visual glyph exploration after status ids and
  mechanics are fixed. Encounter tuning after unit contracts are green.
- **Нельзя делать:** no hidden target mutation without flow reason; no silence
  as full stun; no new ScriptEngine semantics for all rule ordering; no raw
  `silence`/`taunt` ids in player-facing text; no broad Chapter 3 content batch
  inside this mechanics slice.
- **Tuning/feel guardrails:** mechanics are short readable disruptions that
  teach fallback and priority robustness, not random loss of control.
- **Документация:** update `docs/ARCHITECTURE.md` if new status registry/module
  is added; update `status-visualization` reference or create follow-up note for
  `silenced`; add decision-log only if target override semantics becomes a new
  durable invariant across player and enemy actions.
- **Архитектурные тесты/guardrails:** unit tests for taunt override precedence,
  taunt expiry returning to priority, silenced skill rejection, fallback attack
  while silenced, and flow reasons. E2E should assert player-visible reason for
  at least one taunt and one silence encounter.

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
