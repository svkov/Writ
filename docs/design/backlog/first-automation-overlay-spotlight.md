---
priority: P1
epic: core-loop-2
tags: [ui, onboarding, editor]
size: S
status: ready
---

# first-automation-overlay-spotlight — подсветка обучения без затемнения цели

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

### 3. Same behavior for first script onboarding surfaces

Apply to first automation/script tutorial overlay. If other tutorials use the
same component, keep compatibility; if they use separate ad hoc overlays, do not
expand scope beyond script onboarding in this slice.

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
- Closing or completing tutorial restores normal page without stale dim layer.

**Playtest brief.** На первом script tutorial спросить игрока: "куда сейчас
надо смотреть/нажать?" Если он ищет область под темным слоем, spotlight не
работает.

## Реализация

- Existing tutorial overlay / first automation lesson code: replace full-screen
  dim over target with cutout/spotlight geometry.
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
- [ ] Completing/dismissing tutorial removes dim and outline.

## Открытые вопросы

- Should the highlighted target remain clickable directly, or should the tutorial
  CTA advance the step? MVP can follow existing tutorial behavior; the important
  part is visual clarity.
