---
priority: P1
epic: core-loop-2
tags: [combat, onboarding, gameplay]
size: L
status: done
---

# manual-control-role-after-automation — ручное управление после unlock скриптов

> Исход: закрыто в Sprint 65. MVP оставил scripts default после unlock, добавил
> паузный ручной перехват одного действия активного героя, auto-resume к
> скриптам и явный учёт manual input для first-auto-win.

## Проблема

Сигналы [F-2](../../feedback-log.md), [F-56](../../feedback-log.md),
[F-60](../../feedback-log.md) и baseline
[game-feel-baseline](../reference/game-feel-baseline.md): ручной бой нужен для
петли "сначала почувствовал бой, потом захотел автоматизировать", но сейчас
его роль после первых уровней не определена. Если ручное управление просто
исчезает из игры после unlock, оно выглядит как отдельная tutorial-механика.
Если, наоборот, игрок вынужден дальше микрить, автоматизация теряет обещание.

## Гипотеза и success-метрика

Верим, что ручное управление должно остаться **перехватом и проверкой действия
внутри обычного боя**: игрок может взять управление для проверки, спасения
ситуации или понимания нового навыка, но основной путь после открытия
автоматизации поощряет скрипты.

Проверим:

- игрок после открытия автоматизации понимает, что скрипт — основной способ
  прохождения;
- игрок может временно взять героя вручную, не ломая скрипт и не теряя контекст;
- ручное действие использует те же боевые глаголы, что потом автоматизируются;
- первая авто-победа остаётся честной победой без ручного ввода;
- ручной режим не становится обязательным путём через микроконтроль.

## Решение

### 1. До unlock: manual как обучение verbs

Первые уровни учат атаковать, выбрать героя, использовать навык, увидеть
кулдаун, понять цель. Здесь manual должен быть приятным и честным, но с
постепенно растущим pressure.

### 2. После открытия автоматизации: скрипты по умолчанию, ручной перехват по намерению

После открытия автоматизации бой стартует в auto/script режиме. Ручное
управление остаётся доступным:

- через паузу / команду ручного перехвата;
- для выбранного героя через уже принятый active battle entity contract;
- как временный перехват, который явно считается ручным вводом для метрики
  первой авто-победы.

Перехват не должен тихо выключать скрипты навсегда. После действия игрока игра
возвращает управление скриптам или показывает понятный режим "сейчас вручную".

### 3. Проверка действия руками

Для новых навыков/билдов ручное действие полезно как быстрый способ понять
эффект: "нажал сам -> понял -> добавил в скрипт". Это не отдельный режим
прогрессии, а поведенческий контракт обычного боевого UI.

### 4. Где не использовать manual

Не строить ближайшие уровни вокруг обязательной гибридной игры на скорость
кликов. Гибридные encounters могут стать будущим контентом, но не являются
ответом на текущую проблему хука.

## Feel Contract

**Intended feel.** Ручной бой — это знакомый язык действий, который игрок потом
переводит в скрипты. После открытия автоматизации он не исчезает и не спорит с
ней: это перехват, спасение ситуации и проверка действия внутри той же боевой
модели.

**Anti-goals.**

- Не делать ручное управление намеренно скучным или наказующим.
- Не требовать ручной микроконтроль для обычного прохождения после открытия
  автоматизации.
- Не скрывать ручное управление навсегда после перехода к scripts.
- Не позволять ручному перехвату засчитаться как "первая авто-победа".
- Не вводить отдельную боевую модель, которую нельзя выразить скриптом.

**Tuning surface.**

- Время открытия автоматизации и давление в Главе 1.
- Affordance ручного перехвата: кнопка, хоткей, пауза, текст.
- Возврат к скриптам после ручного действия.
- MVP policy: перехват на одно действие активного героя из paused state; после
  действия бой возвращается к скриптам.
- Tutorial copy around "проверить руками" vs "автоматизировать".

**Feel regression scenarios.**

- Новый игрок проходит ранние ручные уровни и может назвать, что означают
  атака, навык и цель, до знакомства с editor.
- После открытия автоматизации бой можно выиграть полностью скриптами, а первая
  авто-победа срабатывает только если ручного ввода не было.
- Игрок может поставить бой на паузу, вручную применить навык активного героя,
  затем вернуть управление скриптам.
- Ручной ввод виден в flow/metrics enough to explain why авто-победа did not
  trigger.
- Ручное управление использует `e.code` hotkeys и работает для неосновных
  героев.

**Playtest brief.**

После открытия автоматизации спросить игрока: "Можешь ли ты взять управление,
если захочешь? Когда бы ты это сделал?" Healthy answer: "чтобы проверить навык
или спасти момент", а не "игра всё ещё ждёт, что я всё кликаю" или "я больше
ничем не могу управлять".

## Реализация

- `src/core/inputSystem.ts` — active battle entity input remains e.code-safe.
- `src/core/battleSystem.ts` — manual action execution and auto/manual input
  accounting.
- `src/core/firstAutoWin.ts` / session metrics — ручной перехват marks the run
  as not pure auto-win.
- `src/ui/uiManager.ts` / battle controls — visible ручной перехват / resume state.
- `src/ui/flowRenderer.ts` — optional human-readable indication that manual
  action happened.
- E2E manual-control and first-auto-win regressions.

## Архитектурный план

- **Затронутые системы:** InputSystem, BattleSystem manual execution,
  FirstAutoWin/session result flags, battle UI controls, flow/debug presentation.
- **Границы:** InputSystem owns physical inputs and active entity selection.
  BattleSystem executes manual actions. Automation/ScriptEngine remains default
  decision owner after unlock. FirstAutoWin owns "won without manual input";
  UI cannot patch this metric locally.
- **Новые/общие модули:** not required. If input accounting is scattered, add a
  small session-level manual-input flag in the existing battle/session result
  path rather than a new analytics store.
- **Последовательность:** characterize current manual input flags; add/confirm
  auto-win manual-input regression; expose override/resume affordance; ensure
  scripts resume predictably; update tutorial/copy; E2E manual non-main hero and
  auto-win negative cases.
- **Параллелить можно:** copy/UI affordance after result flag contract is fixed.
  Do not parallelize with major `levelManager` result orchestration changes.
- **Нельзя делать:** no second input router, no new save key for combat mode, no
  mandatory hybrid encounters in this slice, no ScriptEngine semantics change.
- **Tuning/feel guardrails:** ручное управление полезно как перехват/проверка,
  но не становится обязательным микроконтролем после открытия автоматизации и
  не исчезает как одноразовая tutorial-механика.
- **Документация:** update `ARCHITECTURE.md` only if result/session manual-input
  ownership changes; reference `game-feel-baseline` after delivery.
- **Архитектурные тесты/guardrails:** unit tests for first-auto-win with manual
  override, E2E for non-main hero manual skill, resume-to-auto, and no hotkey
  layout regression.

## Тест-кейсы

- [ ] Ручное управление доступно до открытия автоматизации и учит атаке, навыку
      и выбору цели.
- [ ] После открытия автоматизации скрипты остаются управлением по умолчанию.
- [ ] Игрок может поставить бой на паузу, перехватить одного героя, сделать
      действие и вернуть управление скриптам.
- [ ] Manual override prevents first-auto-win celebration for that run.
- [ ] Manual controls work for non-main heroes using `e.code`.

## Открытые вопросы

- Explicit toggle `Ручное/Авто` не входит в MVP. Текущий scope — пауза +
  разовый ручной перехват действия активного героя.
- После ручного действия управление возвращается скриптам. Если playtest
  покажет, что игрокам нужен длительный ручной режим, это отдельный follow-up.
