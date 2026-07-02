---
priority: P1
epic: core-loop-2
tags: [ui, onboarding, editor]
size: S
status: done
---

# first-automation-overlay-spotlight — подсветка обучения без затемнения цели

Активный скоуп: Sprint 78.

## Проблема

Сигнал [F-79](../../feedback-log.md), усиленный
[PT 2026-06-29 owner](../../playtests/2026-06-29-owner-pm-followup.md) #5:
в обучении скриптам затемняется весь экран, включая область, на которую
обучение должно обратить внимание. В результате "подсветка" работает наоборот:
игрок видит темную рамку/оверлей, но целевой UI не становится яснее.

Это бьёт по шагу `→редактор`: первый контакт со скриптами должен уменьшать
тревогу, а не заставлять искать затемненную панель.

## Гипотеза и success-метрика

Верим, что spotlight/cutout overlay, где фон затемнен, а выделенная область
остается светлой, сделает первый шаг обучения скриптам заметнее и спокойнее.

Проверим:

- highlighted target visibly brighter/clearer than the dimmed page;
- target area is scrolled into view before overlay is shown;
- overlay не блокирует чтение текста/controls внутри highlighted area;
- keyboard/mouse action suggested by tutorial can be performed without guessing.

## Решение

### 1. Spotlight cutout

Tutorial overlay должен затемнять всю страницу, кроме target rect with padding.
Target rect remains visually undimmed and gets a stable outline/ring.

MVP visual policy:

- dim layer: semi-transparent dark overlay around target;
- target cutout: actual UI remains visible, not covered by dim layer;
- outline: one clear neutral/gold ring outside target rect;
- padding: enough to include label and primary control, not just a tiny icon.

### 2. Scroll before dim

Если target не помещается in viewport or bottom panel collapsed/too small, UI
first scrolls/expands to bring target into view, then shows overlay. Не показывать
рамку на hidden/partially hidden control.

### 3. Same behavior for guided onboarding surfaces

Apply to first automation/script tutorial overlay and the Sprint 78 L2 priority
tutorial (`Лекарь` before `Громила`). If other tutorials use the same
component, keep compatibility; if they use separate ad hoc overlays, do not
expand scope beyond script/priority onboarding in this slice.

### 4. Step confirmation

Spotlight is not only a pointer. Each guided step needs an explicit completion
condition and a visible confirmation before the tutorial advances:

- selected control changed;
- priority order changed;
- rule card confirmed;
- script started and affected the battle.

For L2 priority, the confirmation is "Лекарь" visibly above "Громила" in the
target priority order before the proof fight continues.

## Feel Contract

**Intended feel.** Обучение как фонарик: всё лишнее приглушено, нужное место
остается ясным и кликабельным. Игрок должен сразу понять, куда смотреть.

**Anti-goals.**

- Не затемнять highlighted target.
- Не подсвечивать область, которая сейчас скрыта или наполовину вне экрана.
- Не добавлять пульс/анимацию настолько яркую, что она спорит с содержимым.
- Не чинить это copy-only подсказкой вроде "посмотри вниз".

**Tuning surface.**

- Dim opacity.
- Cutout padding and border radius.
- Outline color/thickness.
- Scroll/expand timing before overlay.
- Whether target content remains clickable during step.

**Feel regression scenarios.**

- First automation tutorial points to bottom/script area: target remains bright,
  surrounding UI dimmed.
- On small viewport, target is scrolled/expanded into view before overlay.
- Highlighted area includes the actual control/label, not only panel edge.
- Guided priority step highlights the priority row/order and confirms when
  `Лекарь` is above `Громила`.
- Closing or completing tutorial restores normal page without stale dim layer.

**Playtest brief.** На первом script tutorial спросить игрока: "куда сейчас
надо смотреть/нажать?" Если он ищет область под темным слоем, spotlight не
работает.

## Реализация

- Existing tutorial overlay / first automation lesson code: replace full-screen
  dim over target with cutout/spotlight geometry.
- Apply the same component to L2 priority lesson targets when Sprint 78 adds
  the separate healer-first tutorial.
- Prefer CSS/DOM mask or four overlay rectangles around target over hardcoded
  screenshots/canvas.
- Reuse existing target measurement and scroll helpers if present.
- Add a stable selector/state for E2E: overlay shown, target rect exists,
  target has spotlight class / dim is outside target.

## Тест-кейсы

- [ ] First script onboarding overlay leaves highlighted target undimmed.
- [ ] The rest of the screen is dimmed.
- [ ] Small viewport: target is visible before overlay appears.
- [ ] Highlight includes the actionable control, not only the panel container.
- [ ] Priority tutorial spotlight highlights the target-priority row/order and
      confirms the `Лекарь` before `Громила` state before advancing.
- [ ] Completing/dismissing tutorial removes dim and outline.

## Открытые вопросы

- Should the highlighted target remain clickable directly, or should the tutorial
  CTA advance the step? MVP can follow existing tutorial behavior; the important
  part is visual clarity.

## Исход

Delivered in Sprint 78.

- Added shared `createTutorialSpotlight()` for guided onboarding overlays. It
  draws four dim rectangles around the measured target, leaving the target DOM
  bright and readable, with a stable outline ring.
- Existing first automation prep lesson now uses the cutout spotlight.
- Sprint 78 L1 first-order prompt and L2/L3 guided lessons use the same
  spotlight helper.
- The target receives `tutorial-spotlight-target`, while overlays expose stable
  data attributes for E2E (`data-first-order-lesson`, `data-skill-automation-lesson`,
  dim/pointer/card hooks).

Verification:

- E2E checks L1 first-order spotlight has four dim regions and target class.
- E2E checks L2 priority and L3 heal lessons use spotlight targets and complete
  only after script state changes.
