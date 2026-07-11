---
priority: P1
epic: core-loop-2
tags: [onboarding, editor, gameplay]
size: L
status: done
---

# automation-first-onboarding-pivot — скрипты с первого уровня вместо сложного ручного старта

Активный скоуп: Sprint 78.

## Проблема

Новый сигнал [F-94](../../feedback-log.md) из
[PT 2026-06-29 owner](../../playtests/2026-06-29-owner-pm-followup.md) #3:
ручное управление сейчас ощущается слишком сложным. Это конфликтует с прежней
baseline-моделью [manual-first-onboarding](../reference/manual-first-onboarding.md):
игрок должен сначала почувствовать бой руками, затем захотеть автоматизировать.

Если "руками" превращается в барьер до главной идеи игры, core loop может
ломаться раньше редактора. Пользователь выбрал гибридный пивот:
**manual-lite -> первый приказ/скрипт**. Первый уровень начинается с 1-2
простых ручных действий, затем игра предлагает записать это действие как
правило, и остаток боя идет через скрипт.

## Гипотеза и success-метрика

Гипотеза: для текущей версии игры старт через настройку простого скрипта может
быть понятнее, чем старт через микроконтроль, если первый скрипт выглядит как
человеческое боевое намерение, а не как полноценный редактор.

Проверим:

- игрок за первую минуту понимает, что игра про "настроил поведение -> бой сам
  идет";
- игрок может пройти L1 без знания всех ручных hotkeys;
- игрок понимает базовые verbs `цель`, `атака`, `прием` через готовое правило;
- игрок на отдельном L2 понимает, что приоритеты отвечают на вопрос "кого
  бить первым", и сам меняет порядок целей вместо нажатия готовой кнопки;
- первая auto/script win не выглядит незаслуженной, потому что игрок реально
  подтвердил/изменил правило;
- manual control остается доступным как "проверить действие", но не обязателен
  для раннего прохождения.

## Выбранное направление

**C -> A внутри первого уровня:** ручное действие как пример для первого
приказа.

1. L1 starts as manual-lite: один герой, один враг, большая кнопка `Атака`,
   один `Прием`, no hero switching and no hotkey legend.
2. Player performs 1-2 understandable manual actions.
3. Tutorial says: "Давай запишем это как приказ" and shows the first guided
   rule:

   `Если враг жив -> атаковать`

4. Player confirms the rule. The rest of L1 demonstrates that the script can
   continue the fight.
5. L2 is a separate priority tutorial level: enemy setup makes `Лекарь первым`
   visibly necessary, and the tutorial guides the player through changing
   target priority, similar to the current skill-rule setup tutorial.
6. L3 introduces second rule: `если союзник ранен -> лечить`.
7. L4 checks a tiny tactic that combines first order + priority + one reactive
   rule, not APM.

This preserves the useful part of manual control (learning battle verbs) while
moving the hook of automation into the first level.

### Guided teaching style

Every L1-L3 onboarding step should work like the current first-script lesson:

1. show one immediate goal;
2. highlight the exact UI area/control;
3. ask for one player action;
4. confirm visually that the action changed the script/priority;
5. run a short battle proof that the change mattered.

No step should rely only on explanatory text. The tutorial must point at the
thing to inspect or change, wait for the expected player action, then show that
the game accepted the change before advancing.

## Рассмотренные варианты

### Вариант A: Script-first guided rule

L1 сразу показывает один готовый rule card:

`Если есть враг -> атаковать`

Игрок не собирает редактор с нуля. Он подтверждает или слегка меняет готовое
правило, нажимает start and watches it work. L2 — отдельный guided priority
lesson: игрок видит лекаря, понимает что его надо бить первым, меняет target
priority and watches it work. L3 добавляет heal rule.

Плюс: главная фантазия видна с первого боя.
Риск: "автоматизация как награда за боль" исчезает, нужно заменить ее ощущением
"я дал приказ, и он сработал".

**Выбрано как вторая половина L1**, after a short manual-lite example.

### Вариант B: Automation cockpit

Первый экран боя — это "панель приказов": слева бой, снизу/справа один
читаемый script card. Ручные кнопки есть как `проверить сейчас`, но UI ведет к
записи этого действия в правило.

Плюс: manual verbs become automation verbs буквально.
Риск: больше UI на первом экране, нужен очень тихий layout.

### Вариант C: Manual-lite before scripts

Не отменять manual-first, но сократить его до одного героя и двух действий:
`Атака` + `Прием`, без переключения героев и без сложной панели до unlock.

Плюс: меньше продуктового риска, сохраняет current baseline.
Риск: если главная проблема именно "я не хочу руками", это только смягчает, но
не решает.

**Выбрано как первая половина L1**, before the first guided script rule.

## Feel Contract

**Intended feel.** Первый уровень должен сразу продавать "я управляю логикой
боя", но не бросать игрока в сложный редактор. Ручное действие становится
примером для правила, а не отдельной игрой на скорость.

Обучение должно ощущаться как спокойный пошаговый проводник: показывает, куда
смотреть, просит один клик/выбор, подтверждает результат и только потом ведет
дальше.

**Anti-goals.**

- Не показывать полный мощный editor на первом экране без контекста.
- Не заставлять игрока помнить hotkeys до понимания core idea.
- Не делать first auto-win полностью пассивной: игрок должен совершить
  осмысленное настройочное действие.
- Не учить priority готовой кнопкой вроде "Лекарь выше Громилы": игрок должен
  сделать минимальное изменение сам и увидеть, как оно влияет на бой.
- Не ломать существующую возможность manual override после unlock.
- Не делать text-only tutorial steps там, где игрок должен найти конкретный
  control, row, priority item or confirmation state.

**Tuning surface.**

- Когда показывать первый editable rule.
- Количество ручных действий before "записать как приказ".
- Сколько rule controls открыто в L1/L2/L3.
- Насколько guided L2 priority editor ограничивает выбор: MVP открывает только
  нужный target priority row/order, not the full editor.
- Copy: `приказ` for first tutorial, then `правило`/`скрипт`/`тактика` only
  after [plain-Russian copy audit](plain-russian-copy-audit.md).
- Manual buttons as large primary controls before first rule and secondary
  "проверить действие" after scripts start.
- First auto-win celebration wording if scripts are present from L1.
- Per-step highlight target, helper copy, confirmation marker and advance
  condition for L1 first order, L2 priority and L3 reactive rule.

**Feel regression scenarios.**

- Fresh profile starts L1 and can begin without reading hotkey legend.
- After 1-2 manual actions, the game offers to record the action as the first
  rule in the same level.
- Player can explain the first rule as a sentence.
- Each L1/L2/L3 guided step highlights the relevant UI, waits for one expected
  player action and confirms the changed state before the next step.
- L2 healer-first is a separate level/tutorial step: player changes target
  priority and can explain "Лекаря бьём первым".
- Manual action after scripts still counts as manual input and prevents pure
  auto-win celebration for that run.

**Playtest brief.** Ask "when did you understand what this game is about?" and
"did the first script feel like your action continued, or like the game played
itself?" Healthy answer: player names the moment where their manual attack became
a rule.

## Реализация

Chosen scope likely touches:

- onboarding/progression flags in `roster`;
- arena prep / battle first-run UI;
- `scriptLibrary` starter templates;
- guided target-priority tutorial controls for L2;
- step-by-step tutorial state/copy for L1 first order, L2 priority and L3
  reactive rule;
- first-auto-win/session result policy;
- Text/Copy for first rule and tutorial hints;
- E2E fresh profile path.

## Исход

Delivered in Sprint 78.

- L1 fresh-profile path starts manual-lite: the first visible battle hint only asks
  for one attack, then the first successful manual action pauses the battle and
  asks the player to confirm a real persisted order.
- The first order uses canonical `CharacterScript` storage through
  `createFirstOrderAttackScript()` and `scriptLibrary`: `Если враг жив ->
  атаковать`.
- Confirming the first order marks profile onboarding state, opens automation,
  starts `ScriptEngine` in the same battle and keeps `manualInputUsed` true, so
  the L1 run cannot trigger pure first-auto-win celebration.
- L2 uses a separate guided target-priority lesson: the spotlight points at the
  shared priority row and completes only after P1 is changed to support/`Лекарь`.
- L3 uses a guided reactive heal lesson: the spotlight completes only after a
  real healer rule `ally hp_below -> ally_heal` exists.
- First-auto-win celebration now follows the first later qualifying story script
  win without manual input rather than the old L4-only gate.

Verification:

- Unit tests: `ruleTemplates.test.ts`, `roster.test.ts`, `firstAutoWin.test.ts`,
  `hotkeys.test.ts`.
- E2E: `src/tests/e2e/sprint78-automation-onboarding.spec.ts`.

## Архитектурный план

- **Затронутые системы:** Progression/Profile onboarding flags
  (`roster.isAutomationUnlocked()` and tutorial flags), first-run battle/prep
  orchestration (`main.ts`, `levelManager.ts`, `arenaPrepScreen.ts`,
  `uiManager.ts`), manual action controls (`inputSystem.ts`, `battleSystem.ts`),
  starter templates (`ruleTemplates.ts`, `scriptLibrary.ts`), ScriptEngine
  start/stop and v3 template normalization, first-auto-win/session result flags,
  Text/Copy registry, tutorial/spotlight overlay, fresh-profile E2E.
- **Границы:** manual-lite is a short tutorial phase over the existing manual
  combat/input contract, not a new combat mode or save schema. The first order is
  a real `CharacterScript` built through canonical starter templates and
  persisted through `scriptLibrary`; UI may guide/confirm it but must not keep a
  tutorial-only script representation. `roster`/current tutorial state remains
  the source of automation availability. `ScriptEngine` remains the owner of
  script execution; onboarding UI only starts it after the confirmed first
  order. `firstAutoWin` remains the owner of "won without manual input".
- **Новые/общие модули:** no broad new module. Add at most one small
  first-automation tutorial state/helper near the existing onboarding/profile
  owner if current flags cannot distinguish `manualExampleSeen`,
  `firstOrderConfirmed` and `automationUnlocked`. Any new helper must expose
  state snapshots to UI and route durable script writes through
  `ruleTemplates`/`scriptLibrary`.
- **Последовательность:** first characterize current fresh-profile L1/L2 unlock,
  first-auto-win and old-save migrations with tests. Then add canonical starter
  template for the L1 order (`Если враг жив -> атаковать`) and the minimal state
  flags. Then implement L1 manual-lite controls and the guided confirmation that
  commits the real script. Then start ScriptEngine for the rest of L1 and keep
  manual input accounting intact. Then implement L2 as a separate guided target
  priority lesson (`Лекарь` before `Громила`) using the same shared priority
  controls as normal script editing. Then move heal/reactive rule to L3. Finish
  with Text/Copy, overlay hooks and E2E.
- **Параллелить можно:** copy terminology (`приказ` in L1, existing
  `правило`/`скрипт` after the bridge), overlay visual polish and E2E selector
  work after the state/template contract is fixed. Do not parallelize the state
  migration, script persistence and first-auto-win changes: they touch the same
  session/profile boundaries.
- **Нельзя делать:** no full editable editor dump on the first screen, no
  required hero switching or hotkey legend in L1, no passive victory without an
  explicit first-order confirmation, no second script storage, no second
  automation unlock flag, no local Workshop/prep editor fork, no silent v1/v2
  migration, no hidden manual-input reset when the script takes over, no
  one-click priority preset that bypasses the player's first priority edit.
- **Tuning/feel guardrails:** L1 has 1-2 manual actions before the order prompt;
  the confirmed first order must be explainable as one sentence and visibly
  continue the player's action. L2 must feel like a separate "кого бить первым"
  lesson: the player changes priority, sees the healer die first, and does not
  need hidden current-target knowledge. The L1 victory does **not** count as the
  first auto-win celebration if any manual combat input happened in that run;
  the celebration moves to the first later story win where scripts run without
  manual input. Manual controls remain available as check/override and still
  mark `manualInputUsed`.
- **Документация:** update `docs/ARCHITECTURE.md` if a new onboarding helper,
  public first-auto-win context field or tutorial state is added. Keep
  `manual-first-onboarding` as superseded reference context after delivery, but
  update `product-vision.md` only after validation confirms this becomes the new
  baseline. This gate adds a decision-log invariant for first-order onboarding
  ownership.
- **Архитектурные тесты/guardrails:** unit/contract tests for starter template
  shape, first-order state transitions, priority template/order shape, old-save
  migration and first-auto-win negative/positive cases. E2E fresh profile: L1
  manual-lite -> confirm first order -> script continuation; L1 with manual
  input does not celebrate pure auto-win; L2 opens guided priority tutorial and
  requires the player to put `Лекарь` before `Громила`; L3 teaches
  heal/reactive rule; old saves do not re-enter the first-order gate. Process
  guardrail: new editable rule/priority controls still go through shared editor
  surface modules.

## Тест-кейсы

- [ ] Fresh profile L1 teaches the selected start model without full manual
      hotkey load.
- [ ] The player performs 1-2 manual-lite actions, then records that action as
      the first guided rule.
- [ ] Every guided step highlights the exact area/control, waits for one player
      action and gives visible confirmation before advancing.
- [ ] The rest of L1 can continue through the confirmed script rule.
- [ ] L2 is a separate priority tutorial level: the player is guided to put
      `Лекарь` before `Громила`, similar to the current guided skill-rule setup.
- [ ] L2 proves priority visibly: with the configured priority, attacks go to
      the healer while he is alive, then fall back to the next enemy.
- [ ] L3 introduces the first heal/reactive rule without reintroducing manual
      micromanagement.
- [ ] Manual override remains possible and correctly affects first-auto-win.
- [ ] Old saves do not re-enter the new first-run gate unexpectedly.

## Открытые вопросы

- Решено архитектурным gate: победа L1 после manual-lite не считается первой
  pure auto-win, потому что в этом run уже был ручной боевой input. Праздник
  срабатывает на первом последующем story-run, где автоматизация была открыта,
  script engine работал и `manualInputUsed === false`.
- Как назвать surface для новичка после copy audit: start with `приказ`, but
  decide whether later UI says `правило`, `скрипт` or `тактика`.
