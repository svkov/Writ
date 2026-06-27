---
priority: P1
epic: core-loop-2
tags: [combat, editor, ui]
size: L
status: needs-architecture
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

- **PM handoff:** архитектор проверяет ownership между ScriptEngine target priority, Combat Runtime action target and Presentation marker, чтобы маркер не стал вторым источником истины.
- **Системный риск:** visual marker bug и priority regression пересекают core/presentation boundary. UI должен читать selected target/debug trace, а не самостоятельно выбирать target.
- **Границы для разработки:** не менять semantics unrelated rules, Sprint 49 arbitration, save schema, level balance или enemy data. Regression должен сначала зафиксировать текущее поведение.
- **Ожидаемые решения архитектора:** canonical owner для "current target per hero", debug payload для flow/marker, stable selector strategy для E2E, разделение selected hero vs selected target vs hover target.
- **Тестовые ворота:** pure target priority regression + E2E marker visibility across target switches.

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
