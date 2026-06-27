---
priority: P1
epic: core-loop-2
tags: [combat, editor, ui]
size: L
status: done
---

# combat-target-feedback-and-priority-regression — видимая цель и проверка приоритетов

## Проблема

Сигналы [F-86](../../feedback-log.md), [F-87](../../feedback-log.md) и [PT 2026-06-27 lorwok](../../playtests/2026-06-27-lorwok.md) #9/#10: во время боя текущая цель выделяется жёлтым прямоугольником, который иногда пропадает, а один конкретный сценарий приоритетов Эйтана мог выбрать не ту цель.

Это доверительный риск для главной механики. Игрок должен видеть, что список приоритетов реально выбирает цель, а скрипт бьёт именно её. Если маркер моргает или `Лекарь -> минимум HP` приводит к атаке Громилы при живом Лекаре, игрок перестаёт верить редактору.

## Гипотеза и success-метрика

Верим, что стабильный маркер текущей цели + regression-тест приоритетов восстановят наблюдаемость правила "кого бьём первым".

Проверим:

- пока цель жива и валидна, её маркер не пропадает;
- при смене цели игрок видит короткую анимацию/переход;
- в тестовом бою Эйтан с priority list `Лекарь -> минимум HP` бьёт Лекаря, пока тот жив;
- после смерти Лекаря Эйтан переходит к врагу с минимальным HP;
- UI/flow показывает, почему выбрана цель, а не только финальный удар.

## Решение

### Стабильный target marker

Заменить или усилить жёлтый прямоугольник:

- устойчивый маркер под/над врагом, который не зависит от transient hover/selection state;
- визуально отличить `активный герой`, `текущая цель героя`, `цель под курсором`, `цель из priority`;
- цель не должна исчезать визуально, пока entity жива и target state валиден;
- при смене цели — короткий pulse/transition, чтобы игрок понял, что скрипт переключился.

MVP может оставить жёлтый стиль, но должен убрать исчезновение и неоднозначность. Если прямоугольник технически хрупкий, предпочтительнее кольцо/стрелка/target reticle.

### Priority regression: Эйтан

Канонический repro:

```text
Враги: Лекарь + 2 Громилы
Эйтан priorities:
P1: класс Лекарь
P2: враг с минимальным HP

Ожидание:
- пока Лекарь жив, Эйтан атакует Лекаря;
- после смерти Лекаря Эйтан атакует живого врага с минимальным HP;
- если Эйтан атакует Громилу при живом Лекаре, тест падает.
```

Важно отделить engine bug от UI bug:

- если `TargetComponent`/script debug показывает Лекаря, но marker/animation указывает Громилу — чинить presentation;
- если action target реально Громила при живом Лекаре — чинить priority resolution or action target plumbing;
- если Эйтан использует навык, который по правилам не наследует enemy priority, это должно быть явно отражено в flow/debug copy.

## Реализация

- `src/render/renderSystem.ts` / battle scene marker owner — стабильный target marker.
- `src/core/scriptEngine.ts` — priority selector resolution and selected target debug, если regression подтвердит engine path.
- `src/core/battleSystem.ts` — action target plumbing, если attack/use_skill получает не priority target.
- `src/ui/flowRenderer.ts` / `uiManager.ts` — показать выбранный priority/reason in flow without recomputing combat facts.
- `src/tests/scriptEngine.test.ts` or target priority tests — pure regression для `Healer -> min HP`.
- `src/tests/e2e/target-priority-and-actions.spec.ts` — browser regression на visible marker and Eytan priority path.

## Архитектурный план

- **Затронутые системы:** Automation target priority
  (`src/core/scriptEngine.ts`, existing `ScriptEvaluationDebug`,
  `resolvePriorityTarget`), Combat Runtime action execution
  (`src/core/battleSystem.ts`, `TargetComponent`), ECS components
  (`src/core/components.ts` if marker needs a render-only flag), battle renderer
  (`src/render/renderSystem.ts` and related entity/status layer), flow/debug
  presentation (`src/ui/flowRenderer.ts`, `src/ui/uiManager.ts`), Text/Copy
  labels for human-readable debug reasons, `scriptEngine` unit tests and
  `target-priority-and-actions` E2E.
- **Границы:** `resolvePriorityTarget` remains the canonical owner of default
  enemy target selection and writes canonical target/debug state. Presentation
  may read `TargetComponent.targetId`, selected active hero and
  `ScriptEvaluationDebug.selectedTargetId/selectedPriorityId`, but must not
  rank enemies or re-run target priority selectors. The marker is a read-only
  projection of target/debug state, separate from hover target and manual active
  hero selection. If the Eytan regression shows an engine bug, fix the
  ScriptEngine/action plumbing inside the accepted condition-matched-target
  invariant; if it shows a renderer bug, fix only projection/animation.
- **Новые/общие модули:** no new target-resolution module. A tiny render helper
  for marker geometry/animation is acceptable inside `renderSystem.ts` or a
  render-owned helper only if it consumes `{ entityId, markerKind, pulseState }`
  snapshots. Do not introduce `targetManager`, `combatTargetService`,
  UI-local selector helpers or a second debug model. Reuse existing flow/debug
  contracts; extend `ScriptEvaluationDebug` only if tests prove missing data.
- **Последовательность:** first write pure regression coverage for Eytan with
  priorities `P1: class healer`, `P2: lowest HP`: assert selected priority,
  selected target/action target while healer is alive, and fallback after healer
  death. Then characterize current marker projection with E2E/debug assertions
  before visual changes. Then fix engine/action plumbing only if the pure
  regression fails. Then implement stable marker rendering and target-change
  pulse from canonical state. Finish by updating flow/debug copy to explain the
  selected priority without technical ids and by adding E2E coverage for marker
  persistence across ticks and target switch.
- **Параллелить можно:** marker visual polish can run after the canonical
  read-only marker input is fixed. Pure engine regression and flow/debug copy
  can be split only if the debug payload shape is stable. Do not run in
  parallel with ScriptEngine semantics, parallel-rule arbitration,
  condition-matched-target, combat render rewrite or Text/Copy id-leakage work
  on the same files.
- **Нельзя делать:** do not change Sprint 49 v3 one-action arbitration,
  resolver rank, script versions, save schema, level balance, enemy definitions
  or action budget. Do not mutate `TargetComponent.targetId` from renderer or
  flow UI. Do not make hover, selected ally and priority target share one CSS or
  render state. Do not show raw `entityId`, `charId`, class ids or skill ids in
  player-facing debug.
- **Документация:** update `docs/ARCHITECTURE.md` only if dev changes public
  ScriptEngine debug fields, target component semantics, or adds a render
  helper file. No new decision-log entry is required: the accepted
  2026-06-25 condition-matched-target invariant and Domain Map already define
  owner boundaries for target selection vs presentation.
- **Архитектурные тесты/guardrails:** `scriptEngine.test.ts` must include the
  Eytan healer-then-lowest-HP regression and a guard that `TargetComponent`
  canonical target is not recomputed by UI. If action target plumbing changes,
  retain tests for condition-matched target not mutating canonical target and
  Sprint 49 arbitration rank/tie-breaker. E2E must verify a visible marker is
  present while the target is alive, changes after healer death, active-hero
  highlight is visually/DOM-distinct from target marker, and flow/debug reports
  a human-readable selected priority/reason.

## Тест-кейсы

- [ ] В бою с Лекарем и Громилами Эйтан с `P1: Лекарь`, `P2: минимум HP` атакует Лекаря, пока он жив.
- [ ] После смерти Лекаря Эйтан атакует живого врага с минимальным HP.
- [ ] Маркер текущей цели не пропадает между тиками, пока цель жива.
- [ ] При смене цели marker pulse/transition делает смену заметной.
- [ ] Выделение активного героя визуально не путается с выделением текущей цели.
- [ ] Flow/debug показывает выбранный priority или причину выбора без технических id.

## Открытые вопросы

- Нужен ли marker per active hero only или per-party target summary для нескольких героев?
- Должна ли авто-атака всегда использовать priority target, или есть исключения у отдельных классов/навыков?

## Исход

Сработало для доверия к target priority в автоматическом regression-срезе: Эйтан с `P1: Лекарь`, `P2: минимум HP` выбирает Лекаря, после его смерти переходит к живому врагу с минимальным HP, marker текущей цели стабилен между тиками и flow/debug показывает человеко-понятную причину без raw ids. Визуальную заметность pulse/transition нужно подтвердить глазами на ручной приёмке.
