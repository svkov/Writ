---
priority: P1
epic: core-loop-2
tags: [gameplay, onboarding, combat, editor, progression, post-battle, workshop]
size: M
status: done
---

# game-feel-baseline — feel contracts for existing mechanics

Этот документ закрывает feel-долг по уже существующим механикам. Он не создаёт
новый dev-scope сам по себе: это reference baseline для PM, Architect and
Tech-lead, чтобы будущие задачи не заново придумывали, какое ощущение у
механики считается правильным.

Часть пунктов ниже описывает **existing baseline** — уже доставленное поведение,
на которое можно опираться. Часть описывает **adopted direction** — выбранное
целевое ощущение для активных/следующих design-docs. Если задача берёт adopted
direction в разработку, она всё равно должна иметь собственный scope, tests and
acceptance в своём design-doc.

Главная рамка из [product-vision](../../product-vision.md): игрок устаёт
управлять руками, идёт в редактор, видит, что скрипт работает, и хочет сделать
его лучше. Если новая задача делает одну из этих ступеней менее ясной, она
должна явно объяснить trade-off в своём Feel Contract.

## How To Use

- PM сверяет новый design-doc с relevant baseline ниже и добавляет отдельный
  `Feel Contract`, если задача меняет ощущение core loop.
- Architect сохраняет product feel и фиксирует только boundaries/tuning surface:
  где можно менять copy, timing, visuals, data or parameters без новой системы.
- Tech-lead принимает не только functional pass, но и feel regression scenarios:
  что покрыто тестами, а что требует человеческого глаза.
- Reference docs remain the source of implemented behavior; this file records
  intended feel and anti-goals across them.

## Core Loop Invariants

- **Need before tool.** Automation appears as answer to manual friction, not as
  first-screen noise.
- **Visible causality.** If a script, priority, status, item or skill changes a
  battle, the player can see the cause and result without reading engine logs.
- **Manual verbs become automation verbs.** Manual control teaches the same
  combat verbs that scripts later automate; it should not feel like a discarded
  mini-game after the first levels.
- **One source of truth.** The same script, action label, status, reward and hero
  fact should not feel different between Workshop, prep, battle and result.
- **Payoff before depth.** Early vertical slice sells "I made it win by itself"
  before asking the player to care about long-term systems.
- **Plain language first.** Player-facing copy avoids technical ids, version
  labels, English jargon and internal terms unless the surface is explicitly
  debug/dev. Russian domain words such as `приоритет`, `тактика`, `реликвия`
  and `ветка` are allowed when introduced through UI context.

## Manual First Onboarding

Sources: [manual-first-onboarding](manual-first-onboarding.md),
[arena-battle-prep](arena-battle-prep.md),
[first-auto-win-correctness](first-auto-win-correctness.md).

Status: existing baseline plus adopted direction.

**Intended feel.** The first minutes feel like a simple tactical RPG, not a
programming tool. Manual control should be interesting, legible and useful for
learning combat verbs, then naturally become the thing the player wants to
automate. It should remain a meaningful fallback/override/testing mode later,
not a one-off mechanic that disappears after three levels.

**Anti-goals.**

- Do not expose editable automation before the player has felt why it matters.
- Do not make manual combat feel broken, punitive or like a fake tutorial.
- Do not celebrate automation before a real story auto/script win without manual
  input.
- Do not make manual control deliberately boring just to force automation.
- Do not let manual controls become inaccessible forever once scripts unlock.

**Tuning surface.**

- Automation unlock timing and locked-state copy.
- Manual battle pressure, enemy behavior and skill cooldowns in Chapter 1.
- Availability and affordance of manual override after automation unlock.
- Whether manual mode is only fallback/testing, or also a deliberate advanced
  hybrid-control style in some encounters.
- First auto-win celebration trigger, wording and repetition policy.
- Tutorial overlays, disabled tabs and CTA placement.

**Feel regression scenarios.**

- Fresh profile completes L1/L2 manually with no editable script path.
- After unlock, the next automation step is visible and actionable.
- A later automated fight still lets the player pause/take over/test manually
  when they intentionally want direct control.
- First auto-win celebration fires once: story run, automation unlocked, script
  running, victory, no manual input, not skip/sandbox/endless.
- Old saves and debug paths do not regress into tutorial lock.

**Playtest brief.** Ask the player when they first wanted automation and whether
manual control still feels useful after scripts unlock. If the answer is "before
I understood combat", "manual was just busywork" or "manual disappeared and I
cannot test/take over", the manual layer needs design work.

## Arena Preparation

Sources: [arena-battle-prep](arena-battle-prep.md),
[arena-prep-shell-v2](arena-prep-shell-v2.md),
[arena-prep-layout-v3](arena-prep-layout-v3.md),
[prep-view-model](prep-view-model.md).

**Intended feel.** Preparation is a quick pre-flight on the actual battlefield:
the player sees the problem, chooses the party, adjusts tactics and starts.

**Anti-goals.**

- Do not send the player back to abstract text when the actual encounter can be
  shown.
- Do not make planning feel like a second game mode with its own hidden rules.
- Do not let battle simulation run behind planning UI.
- Do not duplicate enemy/script facts between prep and battle.

**Tuning surface.**

- Enemy hover/click card density.
- Party card size, selected/locked states and focus behavior.
- Manual vs auto prep surfaces and locked automation presentation.
- Panel widths, bottom-bar spacing and mobile layout.

**Feel regression scenarios.**

- Map -> arena planning shows enemies in place and paused.
- L2 clearly reveals the healer before battle starts.
- Clicking an ally opens relevant tactics/locked state without losing context.
- Workshop round-trip preserves party, focus and script state.

**Playtest brief.** Ask "what is the threat in this fight?" before the player
starts. If they cannot answer from the arena prep, threat readability is failing.

## Automation Editor And Target Priority

Sources: [target-priority-and-actions](target-priority-and-actions.md),
[script-editor-shared-ui](script-editor-shared-ui.md),
[parallel-default-rule-semantics](parallel-default-rule-semantics.md),
[editor-automation-trust](editor-automation-trust.md),
[editor-surface-contract](../active/editor-surface-contract.md).

Status: existing baseline for priority/actions; adopted direction for shared
Workshop/prep editor surface.

**Intended feel.** The editor reads like battle intent: first "who do we care
about", then "what should this hero do". Workshop and prep are two entrances to
one tactic, not separate editors.

**Anti-goals.**

- Do not make target selection depend on hidden "current target" state in the
  novice path.
- Do not split rule controls, labels, analyzer feedback or save behavior across
  surfaces.
- Do not expose script version labels or arbitration terminology to normal
  players.
- Do not require a perfect script before the player has seen a working one.

**Tuning surface.**

- Priority selector labels and ordering.
- Rule template defaults.
- Analyzer warnings, quick-fix copy and visibility.
- Locked/disabled editor surface before unlock.
- Immediate save feedback and dirty-state affordances if introduced later.

**Feel regression scenarios.**

- L2 can be expressed as `P1: Лекарь`, `P2: любой враг` without `switch_target`.
- A skill that attacks uses the priority target unless documented otherwise.
- Heal rules continue to choose allies independently of enemy priority.
- Workshop edit appears in prep; prep edit appears in Workshop.
- Analyzer copy explains a fallback in plain Russian without ids.

**Playtest brief.** Give a healer-first fight and ask the player to write the
intent aloud before editing. If the editor cannot mirror that sentence, it is
not yet at the intended feel.

## Battle Readability And Statuses

Sources: [status-visualization](status-visualization.md),
[combat-target-feedback-and-priority-regression](combat-target-feedback-and-priority-regression.md),
[combat-readability](combat-readability.md),
[combat-ui-redesign](combat-ui-redesign.md).

Status: existing baseline plus adopted direction for target readability
follow-ups.

**Intended feel.** Battle is a visual debugger for automation. The player can
watch target choice, statuses, shields, damage and deaths and connect them back
to rules and build decisions.

**Anti-goals.**

- Do not hide important script outcomes only in logs.
- Do not let target marker, active hero highlight and hover state share one
  ambiguous visual.
- Do not make status auras so loud that they obscure positions, HP or actions.
- Do not use raw status ids or technical names in player-facing explanations.
- Do not confuse the collapsible text combat log with the always-visible script
  flow: they serve different jobs.

**Tuning surface.**

- Target marker shape, opacity, layer and pulse timing.
- Status badge/aura visual intensity and stack/duration display.
- Damage/heal number duration and placement.
- Script flow reason visibility in the right-side flow panel.
- Text combat log collapsed/expanded state and density.
- Combat speed defaults and pause behavior.

**Feel regression scenarios.**

- `marked`, `shield`, `burn`, `stun` and Chapter 2 buffs are visible through both
  exact badges and peripheral auras.
- Shield absorb has visible feedback.
- Target marker remains stable while the target is alive and changes visibly on
  target switch.
- Script flow/reason remains visible in battle for target choice.
- Text combat log can be hidden/collapsed without hiding the live script flow.

**Playtest brief.** During a scripted fight, pause and ask "why did that happen?"
for a target switch, a status and a death. The player should be able to answer
from scene + visible reason, not source code vocabulary.

## Battle Tempo, Skip And Replay

Sources: [battle-speed-and-skip](battle-speed-and-skip.md),
[battle-speed-hotkeys](battle-speed-hotkeys.md),
[battle-replay](battle-replay.md).

Status: existing baseline for speed/replay; adopted direction says skip is
questionable and should not receive more prominence before validation.

**Intended feel.** The player controls tempo after they trust automation:
slow enough to learn, fast enough to repeat. Speed is a core comfort tool; skip
is optional and may be removed or hidden if it weakens the hook or adds UI noise.
Replay is diagnostic, not a pillar of the core loop.

**Anti-goals.**

- Do not let skip become the first way a player experiences automation.
- Do not let speed controls unpause planning or tutorial states accidentally.
- Do not route skip through a separate result/reward path.
- Do not promise cinematic replay if the replay is event/timeline based.
- Do not spend major product time on replay UX while replaying a deterministic
  short level is cheaper than inspecting a replay.

**Tuning surface.**

- Availability of skip by mode/tutorial state.
- Option to remove skip from primary battle UI entirely.
- Speed levels and hotkey copy.
- Timeout rules for bounded simulation.
- Replay event density, timeline markers and default speed.

**Feel regression scenarios.**

- Skip is either absent from primary UI or unavailable in first manual/tutorial
  fights; if present later, it appears only where it does not replace watching
  the first automation success.
- Skip result uses the same post-battle/reward path as normal battle.
- Speed controls do not start planning preview.
- Replay, if used, explains key events of the last fight and disappears after a
  new fight; it is not required for ordinary improvement.

**Playtest brief.** Ask if the player noticed skip at all and whether speed was
enough. If skip is unnoticed or used to avoid unreadable combat, prefer removing
or hiding it over teaching it more loudly.

## Rewards, Post-Battle And Loot

Sources: [post-battle-flow](post-battle-flow.md),
[post-battle-summary-redesign](post-battle-summary-redesign.md),
[rewards-postbattle-view-model](rewards-postbattle-view-model.md),
[trophy-choice-ux](trophy-choice-ux.md),
[post-battle-reward-slideshow](../active/post-battle-reward-slideshow.md).

Status: existing baseline plus adopted direction for reward slideshow.

**Intended feel.** Victory becomes clear payoff: the party grew, something was
earned, and the next step is obvious. It should invite "one more improvement",
not create a dense accounting chore.

**Anti-goals.**

- Do not add extra "claim reward" clicks for auto-grant rewards.
- Do not fake a choice when there is only one item.
- Do not hide XP/level-up or item fit in a compact summary.
- Do not recommend an exact hero recipient unless the system is truly making
  that decision.

**Tuning surface.**

- Slide/order density, XP animation timing and skip/advance policy.
- Trophy class/role fit copy.
- Next-step CTA priority.
- Detailed stats as secondary path.

**Feel regression scenarios.**

- Auto-grant loot is already granted but still visibly celebrated.
- Real loot choice is clearly a choice.
- Player can name who leveled and which classes/roles can use the item.
- Space/Enter accelerates current reward animation without skipping critical
  reward understanding.

**Playtest brief.** After the result, ask "what changed?" and "what are you
going to do next?" If the player cannot answer, payoff is not doing its job.

## Workshop, Skill Trees And Equipment

Sources: [workshop-fast-upgrades](workshop-fast-upgrades.md),
[workshop-build-hub-followup](workshop-build-hub-followup.md),
[skill-tree](skill-tree.md),
[skill-unlocks](skill-unlocks.md),
[equipment](equipment.md),
[hero-progression-depth](../active/hero-progression-depth.md).

Status: existing baseline plus adopted direction for deeper build identity.

**Intended feel.** Workshop is the build hub after payoff: notice available
growth, choose what to improve, make the hero more yours, then return to battle
with a changed script/action space. The UI should surface attention points
without deciding the build for the player.

**Anti-goals.**

- Do not turn Workshop into an inventory spreadsheet.
- Do not suggest "best" equipment or auto-jump to a specific upgrade when the
  choice depends on build.
- Do not let recruits feel like a separate menu unrelated to the party.
- Do not let skill trees become linear checklists.
- Do not hide the connection between upgrades and editor options.
- Do not make "glowing thing" the only reason a player upgrades.

**Tuning surface.**

- Attention badges: Workshop -> hero in roster -> section. Counts should show
  available skill points and equippable/new inventory without picking the
  player's build.
- Optional local highlight for currently affordable/available nodes/items, but
  not a prescriptive recommendation.
- Skill point and Essence costs.
- Tree branch depth, capstones and branch ascension.
- Equipment comparison thresholds and class/role fit labels.
- Hero action list and passive attribute display.

**Feel regression scenarios.**

- After battle, available skill points and relevant inventory are visible in the
  roster and hero sections without auto-navigating to a single "best" answer.
- `+ Добавить` opens roster-level recruit choice with visual preview and class
  role, not a nested current-hero section.
- A ★ skill-tree node visibly unlocks a new editor condition/action or battle
  action.
- Equipment shows class/role fit without forcing a prescriptive recipient.
- Branch ascension after capstone reinforces the chosen style without becoming a
  mandatory Chapter 2 grind gate.

**Playtest brief.** Ask the player why they chose a node/item and what they will
change in the next script or battle. If the answer is "it was the only glowing
thing" with no build intent, Workshop is over-directing or the choices are too
weak.

## World Map And Progression Context

Sources: [world-map](world-map.md), [world-map-persistence](world-map-persistence.md),
[level-objectives](level-objectives.md), [chapter1-linear-progression-gate](chapter1-linear-progression-gate.md),
[chapter2-balance-progression-pass](chapter2-balance-progression-pass.md).

Status: existing baseline for Chapter 1 funnel; adopted direction for a less
linear post-hook map.

**Intended feel.** The map is a clear set of meaningful options, not a menu of
chores. Chapter 1 teaches the hook; after that, branches, side quests and
alternate strengthening paths are welcome if the player always understands where
to go, what they can do, and how a detour may help.

**Anti-goals.**

- Do not offer broad side/farm content before the player catches automation.
- Do not hide why a node is locked.
- Do not make Chapter 2 easier than Chapter 1 mastery expectations.
- Do not require repeating the same level several times as the default answer to
  progression.
- Do not make non-linearity look like a pile of equivalent buttons with no
  learning or strengthening purpose.

**Tuning surface.**

- Node unlock order, labels and objective copy.
- Story vs optional node prominence.
- Recommended level/role hints.
- Branching paths, side quest rewards and comeback routes after losses.
- Chapter 2 encounter composition and rewards.
- Loss-streak CTA nudges toward Workshop.

**Feel regression scenarios.**

- Chapter 1 remains a linear automation funnel.
- Locked nodes explain requirements plainly.
- Chapter 2 story path requires build/script decisions but no mandatory side
  grind.
- After repeated loss, result/map points to a relevant improvement path: another
  quest, upgrade, item, composition or script change.
- A hard story node can send the player elsewhere to get stronger, but not to
  repeat the same solved level five times.

**Playtest brief.** On map, ask the player what they think the next node will
teach or test and what they could do if stuck. If the map reads like arbitrary
level buttons or mandatory grind, progression context is weak.

## Non-Feel Domains

Some domains are intentionally not feel owners. They still must not violate the
contracts above:

- Persistence and storage registry define durability, reset and migration.
- Analytics and feedback define measurement and intake.
- Domain guardrails, inventories and lint checks define process safety.
- Architecture splits and view-model extractions preserve behavior unless their
  design-doc explicitly changes player feel.

For these tasks, write `Feel Contract: not required` only when the task truly
does not change visible behavior. If it touches labels, timing, entrypoints,
reward routing or combat presentation, use the relevant section above.
