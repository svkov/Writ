---
priority: P1
epic: core-loop-2
tags: [onboarding, editor, gameplay]
size: L
status: draft
---

# automation-first-onboarding-pivot — скрипты с первого уровня вместо сложного ручного старта

## Проблема

Новый сигнал [F-94](../../feedback-log.md) из
[PT 2026-06-29 owner](../../playtests/2026-06-29-owner-pm-followup.md) #3:
ручное управление сейчас ощущается слишком сложным. Это конфликтует с прежней
baseline-моделью [manual-first-onboarding](../reference/manual-first-onboarding.md):
игрок должен сначала почувствовать бой руками, затем захотеть автоматизировать.

Если "руками" превращается в барьер до главной идеи игры, core loop может
ломаться раньше редактора. Нужно проверить пивот: показать скрипты с первого
уровня, а ручное управление оставить как проверку/перехват.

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

## Варианты решения

### Вариант A: Script-first guided rule

L1 сразу показывает один готовый rule card:

`Если есть враг -> атаковать`

Игрок не собирает редактор с нуля. Он подтверждает или слегка меняет готовое
правило, нажимает start and watches it work. L2 добавляет priority `Лекарь
первым`, L3 добавляет heal rule.

Плюс: главная фантазия видна с первого боя.
Риск: "автоматизация как награда за боль" исчезает, нужно заменить ее ощущением
"я дал приказ, и он сработал".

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
- Сколько rule controls открыто в L1/L2/L3.
- Copy: "приказ", "правило", "скрипт" or "тактика".
- Manual buttons as hidden, secondary or "try once" actions.
- First auto-win celebration wording if scripts are present from L1.

**Feel regression scenarios.**

- Fresh profile starts L1 and can begin without reading hotkey legend.
- Player can explain the first rule as a sentence.
- L2 healer-first still teaches target priority, not hidden current target.
- Manual action after scripts still counts as manual input and prevents pure
  auto-win celebration for that run.

**Playtest brief.** A/B test with one fresh player each if possible: ask "when
did you understand what this game is about?" and "did you feel you were playing
or watching?" The chosen version should beat current manual-first on clarity
without becoming passive.

## Реализация

Это draft, не dev-ready. После выбора варианта likely touched systems:

- onboarding/progression flags in `roster`;
- arena prep / battle first-run UI;
- `scriptLibrary` starter templates;
- first-auto-win/session result policy;
- Text/Copy for first rule and tutorial hints;
- E2E fresh profile path.

## Архитектурный план

Не готов без выбора варианта. Architect нужен только после PM choice, потому что
варианты по-разному трогают unlock flow, battle UI, script templates and
first-auto-win semantics.

## Тест-кейсы

- [ ] Fresh profile L1 teaches the selected start model without full manual
      hotkey load.
- [ ] The player performs one meaningful setup action before first script-run
      victory.
- [ ] L2 introduces healer priority without requiring hidden target switching.
- [ ] Manual override remains possible and correctly affects first-auto-win.
- [ ] Old saves do not re-enter the new first-run gate unexpectedly.

## Открытые вопросы

- Выбрать направление: A script-first, B automation cockpit, or C manual-lite.
- Считать ли победу L1 первой auto-win, если игрок только подтвердил готовое
  правило, или праздник переносить на L2/L3 после самостоятельного изменения?
- Как назвать surface для новичка: `скрипт`, `тактика`, `приказ` or another term
  from the copy audit?
