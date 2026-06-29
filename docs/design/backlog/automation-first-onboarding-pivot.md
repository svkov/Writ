---
priority: P1
epic: core-loop-2
tags: [onboarding, editor, gameplay]
size: L
status: ready
---

# automation-first-onboarding-pivot — скрипты с первого уровня вместо сложного ручного старта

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
5. L2 introduces script-first priority: `Лекарь первым`.
6. L3 introduces second rule: `если союзник ранен -> лечить`.
7. L4 checks a tiny tactic, not APM.

This preserves the useful part of manual control (learning battle verbs) while
moving the hook of automation into the first level.

## Рассмотренные варианты

### Вариант A: Script-first guided rule

L1 сразу показывает один готовый rule card:

`Если есть враг -> атаковать`

Игрок не собирает редактор с нуля. Он подтверждает или слегка меняет готовое
правило, нажимает start and watches it work. L2 добавляет priority `Лекарь
первым`, L3 добавляет heal rule.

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

**Anti-goals.**

- Не показывать полный мощный editor на первом экране без контекста.
- Не заставлять игрока помнить hotkeys до понимания core idea.
- Не делать first auto-win полностью пассивной: игрок должен совершить
  осмысленное настройочное действие.
- Не ломать существующую возможность manual override после unlock.

**Tuning surface.**

- Когда показывать первый editable rule.
- Количество ручных действий before "записать как приказ".
- Сколько rule controls открыто в L1/L2/L3.
- Copy: `приказ` for first tutorial, then `правило`/`скрипт`/`тактика` only
  after [plain-Russian copy audit](plain-russian-copy-audit.md).
- Manual buttons as large primary controls before first rule and secondary
  "проверить действие" after scripts start.
- First auto-win celebration wording if scripts are present from L1.

**Feel regression scenarios.**

- Fresh profile starts L1 and can begin without reading hotkey legend.
- After 1-2 manual actions, the game offers to record the action as the first
  rule in the same level.
- Player can explain the first rule as a sentence.
- L2 healer-first still teaches target priority, not hidden current target.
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
- first-auto-win/session result policy;
- Text/Copy for first rule and tutorial hints;
- E2E fresh profile path.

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
  manual input accounting intact. Then move healer priority teaching to L2 and
  heal/reactive rule to L3. Finish with Text/Copy, overlay hooks and E2E.
- **Параллелить можно:** copy terminology (`приказ` in L1, existing
  `правило`/`скрипт` after the bridge), overlay visual polish and E2E selector
  work after the state/template contract is fixed. Do not parallelize the state
  migration, script persistence and first-auto-win changes: they touch the same
  session/profile boundaries.
- **Нельзя делать:** no full editable editor dump on the first screen, no
  required hero switching or hotkey legend in L1, no passive victory without an
  explicit first-order confirmation, no second script storage, no second
  automation unlock flag, no local Workshop/prep editor fork, no silent v1/v2
  migration, no hidden manual-input reset when the script takes over.
- **Tuning/feel guardrails:** L1 has 1-2 manual actions before the order prompt;
  the confirmed first order must be explainable as one sentence and visibly
  continue the player's action. The L1 victory does **not** count as the first
  auto-win celebration if any manual combat input happened in that run; the
  celebration moves to the first later story win where scripts run without
  manual input. Manual controls remain available as check/override and still
  mark `manualInputUsed`.
- **Документация:** update `docs/ARCHITECTURE.md` if a new onboarding helper,
  public first-auto-win context field or tutorial state is added. Keep
  `manual-first-onboarding` as superseded reference context after delivery, but
  update `product-vision.md` only after validation confirms this becomes the new
  baseline. This gate adds a decision-log invariant for first-order onboarding
  ownership.
- **Архитектурные тесты/guardrails:** unit/contract tests for starter template
  shape, first-order state transitions, old-save migration and first-auto-win
  negative/positive cases. E2E fresh profile: L1 manual-lite -> confirm first
  order -> script continuation; L1 with manual input does not celebrate pure
  auto-win; L2 teaches healer priority; L3 teaches heal/reactive rule; old saves
  do not re-enter the first-order gate. Process guardrail: new editable
  rule/priority controls still go through shared editor surface modules.

## Тест-кейсы

- [ ] Fresh profile L1 teaches the selected start model without full manual
      hotkey load.
- [ ] The player performs 1-2 manual-lite actions, then records that action as
      the first guided rule.
- [ ] The rest of L1 can continue through the confirmed script rule.
- [ ] L2 introduces healer priority without requiring hidden target switching.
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
