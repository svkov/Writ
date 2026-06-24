---
priority: P1
epic: core-loop-2
tags: [editor, combat, tech-debt]
size: XL
status: needs-architecture
---

# parallel-default-rule-semantics — независимые if-then правила по умолчанию

## Проблема

После Sprint 46 UI стал показывать правила как независимые action cards, но runtime по-прежнему выбирает первое подходящее правило в порядке списка. Owner-плейтест подтвердил, что это всё ещё не совпадает с интуитивной моделью: "каждый если-то должен выполняться независимо от предыдущих инструкций".

Сигнал: [PT 2026-06-24 owner](../../playtests/2026-06-24-owner-sprints43-46.md) #7; F-66 в [feedback-log](../../feedback-log.md).

## Гипотеза и success-метрика

Верим, что parallel/default semantics сделает редактор ближе к ожиданию новичка: правила описывают поведение героя в разных ситуациях, а не программу сверху вниз. Это должно снизить количество "правило выглядит правильным, но не сработало" и лучше связать редактор с боем.

Success:

- игрок может добавить несколько независимых `если -> то` правил и каждое применимо без знания порядка строк;
- UI объясняет конфликт действий, если несколько правил хотят сделать несовместимые вещи за один тик;
- старые scripts сохраняют поведение или получают явную safe migration;
- target priorities продолжают отвечать за "кого", rules — за "что делать".

## Решение

Требуется architecture gate. Возможные варианты:

1. **True parallel evaluation + action arbitration.** Все условия оцениваются каждый tick; применимые actions собираются, затем resolver выбирает/комбинирует допустимые действия.
2. **Grouped semantics.** Rules независимы внутри групп типов действия, но итоговый action budget остаётся один активный skill/attack за tick.
3. **Presentation-only отказаться.** Если true parallel слишком дорогой, честно вернуться к UI "первое подходящее" и не называть это parallel.

## Реализация

Вероятные узлы:

- `src/core/scriptEngine.ts` — evaluation semantics, last path/active rule debug contract, migration.
- `src/core/scriptRuleAnalyzer.ts` — warnings for conflicts and unreachable rules under new semantics.
- `src/ui/flowRenderer.ts`, `src/ui/nodeEditor.ts`, `src/ui/uiManager.ts` — показывать несколько evaluated/fired rules или arbitration result.
- `src/ui/scriptEditorControls.ts` — action conflict copy.
- `src/tests/scriptEngine.test.ts`, `src/tests/e2e/` — semantics and regression coverage.

## Архитектурный план

TODO by architect before dev. Нужны:

- точное определение "independent" при одном action budget;
- какие actions можно комбинировать, а какие конфликтуют;
- миграция legacy v1/v2 scripts и saves;
- debug/flow contract: один active rule или несколько evaluated/fired rules;
- compatibility plan for existing E2E and design/reference docs.

## Тест-кейсы

- [ ] Два независимых правила с разными условиями оба оцениваются, даже если первое true.
- [ ] Если два правила хотят несовместимые active actions за один tick, UI показывает arbitration reason.
- [ ] Rule order больше не делает нижнее правило unreachable только потому, что верхнее true.
- [ ] Старый v1/v2 script либо сохраняет старое поведение в compat mode, либо получает явную миграцию с предупреждением.
- [ ] Flow view показывает, какие rules matched и какое действие реально применено.

## Открытые вопросы

- Что считать "параллельным" для `attack` + `use_skill`: skill заменяет attack или attack остаётся fallback?
- Нужен ли version bump script schema (`version: 3`) или достаточно режима в `version: 2`.
- Как объяснить action budget без возврата к программированию "сверху вниз".
