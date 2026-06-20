---
priority: P1
epic: core-loop-2
tags: [editor, ui, tech-debt]
size: L
status: needs-architecture
---

# Script editor shared UI

## Проблема

После спринта 38 настройка скриптов стала доступнее, но UI редактора распался на несколько самостоятельных реализаций. Модель скрипта и словари опций уже общие в `src/core/scriptEngine.ts`, но разметка, обработчики и стили для приоритетов/правил дублируются минимум в четырёх местах:

- `src/ui/arenaPrepScreen.ts` — компактный inspector героя в arena prep.
- `src/ui/preparationScreen.ts` — старый/full editor подготовки.
- `src/ui/nodeEditor.ts` — редактор/summary во вкладке скрипта.
- `src/ui/flowRenderer.ts` + подсветка в `src/ui/uiManager.ts` — read-only flow view в бою.

Из-за этого любое новое условие, тип приоритета или визуальная правка требует править несколько веток UI. Уже сейчас `arenaPrepScreen` и `preparationScreen` руками собирают почти одинаковые строки `P1/P2/P3`, а rule rows в `preparationScreen` и `nodeEditor` имеют отдельные реализации condition/action controls.

Сигнал: техническая приёмка после [script-editor-prep-ux](../reference/script-editor-prep-ux.md) и ручное наблюдение owner-а 2026-06-21: «не хватает единого UI-компонента для настройки приоритетов атаки и скриптов».

## Гипотеза и success-метрика

Верим, что общий UI-слой для приоритетов и rule controls снизит риск расхождения редакторов и позволит быстрее полировать dogfooding-UX без каскада мелких регрессий.

Проверяем так: после спринта один и тот же shared code рендерит editable priority editor в arena prep и full preparation editor; rule condition/action selects в `nodeEditor` и `preparationScreen` используют общие builders; read-only priority/flow view получает общую разметку/атрибуты для подсветки. E2E спринта 38 остаются зелёными и защищают оба пути.

## Решение

1. **Вынести shared UI helpers/components.** Создать модуль вроде `src/ui/scriptEditorControls.ts` или `src/ui/scriptEditorShared.ts`, который строит:
   - value select для `TargetPrioritySelector`;
   - editable priority row/list с add/remove/reorder callbacks;
   - condition controls для subject/predicate/param;
   - action controls для action type/param;
   - read-only priority row, совместимый с flow highlight.
2. **Сохранить разные контейнеры, унифицировать ядро.** Arena prep может оставаться компактным inspector-ом, full preparation editor — широким редактором, battle flow — read-only view. Но строки приоритета, selects, labels, data-attributes и mutation callbacks должны идти из одного места.
3. **Стабилизировать DOM-контракт.** Единые `data-*` для тестов и подсветки: priority id, priority row index, rule id, flow/read-only mode. Старые E2E либо продолжают работать через совместимые атрибуты, либо обновляются на новый стабильный контракт.
4. **Не менять семантику ScriptEngine.** Это тех/UX-спринт про UI слой; правила выбора цели, условия и действия должны работать как в спринте 38.

## Реализация

Вероятные узлы:

- `src/ui/scriptEditorControls.ts` — новый shared модуль для priority/rule UI builders.
- `src/ui/arenaPrepScreen.ts` — заменить локальный `createPriorityValueSelect` и ручной priority list на shared editable component.
- `src/ui/preparationScreen.ts` — заменить дубли priority editor и rule condition/action controls на shared builders.
- `src/ui/nodeEditor.ts` — переиспользовать shared condition/action controls; priority summary/read-only блок привести к тем же labels/data-attributes.
- `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts` — использовать общий read-only priority row/атрибуты, оставить подсветку по `priorityId`.
- `src/tests/e2e/arena-battle-prep.spec.ts`, `src/tests/e2e/target-priority-and-actions.spec.ts` — закрепить оба UI-пути и отсутствие регрессии в flow highlight.

## Архитектурный план

Ждёт архитектора. До статуса `ready` нужно явно определить boundary shared UI-слоя, DOM/data-attribute контракт, последовательность миграции `arenaPrepScreen`/`preparationScreen`/`nodeEditor`/`flowRenderer` и записи в `docs/architecture/decision-log.md`.

## Что НЕ делаем

- Не добавляем новые типы условий, отрицание, фазы или командные тактики.
- Не переписываем редактор в framework/virtual DOM.
- Не меняем сохранения и формат `CharacterScript`.
- Не добиваем визуальный идеал всех экранов; цель — один источник UI-правды и сохранение поведения.

## Тест-кейсы

- [ ] В arena prep inspector можно изменить `P1/P2` для Лиры и второго героя; DOM использует shared priority row contract.
- [ ] В full preparation editor можно добавить, удалить и переставить приоритеты; результат совпадает с arena prep model.
- [ ] В `nodeEditor` и full preparation editor список условий навыка показывает одинаковые predicates, включая «готов» и «перезаряжается».
- [ ] Flow/read-only view показывает те же labels приоритетов, а подсветка выбранного `priorityId` в бою работает.
- [ ] Полный `npm run test:e2e` остаётся зелёным после удаления дублированной разметки.

## Открытые вопросы

- Делать один большой `scriptEditorControls.ts` или разнести на `priorityEditor.ts`, `ruleEditorControls.ts`, `scriptFlowView.ts`? Стартовое предположение: один модуль быстрее для спринта, но если файл раздуется, разделить внутри спринта.
- Должен ли shared editable priority component поддерживать reorder кнопками в compact inspector-е или оставить compact mode без up/down? Для консистентности лучше поддержать, если это не ломает плотность.
