---
priority: P1
epic: core-loop-2
tags: [onboarding, editor, gameplay]
size: L
status: needs-architecture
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

- **Затронутые системы:** onboarding/progression flags, first-run battle UI,
  manual action controls, starter script templates, ScriptEngine run state,
  first-auto-win/session result flags, Text/Copy, E2E fresh-profile path.
- **Границы:** manual-lite teaches combat verbs but does not become a separate
  combat mode. Script templates own the first rule shape; UI can present and
  confirm the rule but must not create a second script representation. First
  auto-win logic remains the owner of "won without manual input" and needs an
  explicit product decision for L1.
- **Новые/общие модули:** prefer reusing existing tutorial/onboarding flags and
  `scriptLibrary` templates. Add a tiny first-rule tutorial state only if
  existing flags cannot distinguish "manual example seen" from "automation
  unlocked".
- **Последовательность:** characterize current L1/L2 unlock flow; add product
  decision for first-auto-win timing; implement manual-lite L1 controls; add
  guided first-rule confirmation; ensure script takes over for rest of L1; move
  healer priority to L2 and heal rule to L3; update copy and E2E.
- **Параллелить можно:** copy naming and tutorial overlay visual polish after
  first-rule state contract is fixed. Do not parallelize with broad editor
  surface rewrites or first-auto-win changes.
- **Нельзя делать:** no full editor dump on first screen, no required hero
  switching/hotkey legend in L1, no passive "game plays itself" victory, no
  second script storage, no hidden manual input accounting.
- **Tuning/feel guardrails:** the first script must feel like the player's manual
  action was recorded as an order; manual remains a simple example/check, not
  the main early-game challenge.
- **Документация:** update `product-vision.md` only after delivery/validation if
  this replaces manual-first as the new baseline. Until then, this backlog doc
  records the proposed pivot.
- **Архитектурные тесты/guardrails:** unit/contract tests for starter template
  creation and first-auto-win flags; E2E for fresh L1 manual-lite -> first rule
  -> script continuation, L2 healer priority, and old saves bypassing the new
  first-run gate.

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

- Считать ли победу L1 первой auto-win, если игрок только подтвердил готовое
  правило, или праздник переносить на L2/L3 после самостоятельного изменения?
- Как назвать surface для новичка после copy audit: start with `приказ`, but
  decide whether later UI says `правило`, `скрипт` or `тактика`.
