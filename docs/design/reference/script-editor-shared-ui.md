---
priority: P1
epic: core-loop-2
tags: [editor, ui, tech-debt]
size: L
status: done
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

- **Затронутые системы:** `src/core/scriptEngine.ts` как единственный источник типов/labels/семантики; `src/ui/arenaPrepScreen.ts`, `src/ui/preparationScreen.ts`, `src/ui/nodeEditor.ts`, `src/ui/flowRenderer.ts`, `src/ui/uiManager.ts` как потребители единого DOM-контракта; E2E `arena-battle-prep.spec.ts` и `target-priority-and-actions.spec.ts` как внешний контракт редактора.
- **Границы:** shared UI-слой владеет разметкой строк приоритетов, condition/action controls, label mapping и стабильными `data-*`. Контейнеры экранов владеют layout, навигацией, сохранением в свою модель и визуальной плотностью compact/full. `scriptEngine.ts` не получает DOM-зависимости и не меняет evaluation/save semantics.
- **Новые/общие модули:** создать `src/ui/scriptEditorControls.ts` как фасад для shared builders. Если файл начнёт смешивать независимые ответственности, внутри того же спринта разрешено разнести на `priorityEditorControls.ts`, `ruleEditorControls.ts`, `scriptFlowControls.ts`, сохранив публичный фасад.
- **DOM/data-attribute контракт:** priority rows получают общий класс `.script-priority-row` и совместимый read-only класс `.flow-priority`, `data-priority-id`, `data-priority-index`, `data-script-mode="editable|readonly"`. Rule rows сохраняют `.flow-rule`, `data-rule-id`; condition/action controls получают `data-control="condition-subject|condition-predicate|condition-param|action-type|action-param"`. Старые селекторы E2E можно сохранить как aliases на переходный период.
- **Последовательность:** сначала extracted pure/shared builders с тестом на опции и атрибуты; затем arena prep + full prep переходят на shared priority list; затем `preparationScreen` и `nodeEditor` переходят на shared condition/action controls; последним шагом flow/read-only highlight использует тот же `priorityId`/`ruleId` контракт.
- **Параллелить можно:** после появления фасада один dev может мигрировать priority editor, другой rule controls, третий read-only flow/highlight. До фасада параллелить нельзя: иначе снова появятся локальные реализации.
- **Нельзя делать:** менять `CharacterScript`, добавлять новые predicates/actions, переписывать редактор на framework/virtual DOM, переносить copy/text registry в этот спринт, чистить `levelManager` или `battleSystem` попутно.
- **Документация:** `docs/ARCHITECTURE.md` обновить новым `src/ui/scriptEditorControls.ts`; decision-log фиксирует invariant shared script editor DOM contract; после реализации перенести док в `docs/design/reference/`.
- **Архитектурные тесты/guardrails:** добавить unit/DOM-light тесты для builder output, если текущий тестовый стек позволяет без Canvas/Pixi; E2E обязан пройти оба editable пути и read-only highlight. Для будущего ускорения вынести отдельный backlog item на lint/contract guard, который ищет локальные priority/rule controls вне shared module.

## Что НЕ делаем

- Не добавляем новые типы условий, отрицание, фазы или командные тактики.
- Не переписываем редактор в framework/virtual DOM.
- Не меняем сохранения и формат `CharacterScript`.
- Не добиваем визуальный идеал всех экранов; цель — один источник UI-правды и сохранение поведения.

## Тест-кейсы

- [x] В arena prep inspector можно изменить `P1/P2` для Лиры и второго героя; DOM использует shared priority row contract.
- [x] В full preparation editor можно добавить, удалить и переставить приоритеты; результат совпадает с arena prep model.
- [x] В `nodeEditor` и full preparation editor список условий навыка показывает одинаковые predicates, включая «готов» и «перезаряжается».
- [x] Flow/read-only view показывает те же labels приоритетов, а подсветка выбранного `priorityId` в бою работает.
- [x] Полный `npm run test:e2e` остаётся зелёным после удаления дублированной разметки.

## Открытые вопросы

- Делать один большой `scriptEditorControls.ts` или разнести на `priorityEditor.ts`, `ruleEditorControls.ts`, `scriptFlowView.ts`? Стартовое предположение: один модуль быстрее для спринта, но если файл раздуется, разделить внутри спринта.
- Должен ли shared editable priority component поддерживать reorder кнопками в compact inspector-е или оставить compact mode без up/down? Для консистентности лучше поддержать, если это не ломает плотность.

**Исход:** сработало. Editable priority editor в arena prep и full preparation editor использует общий `createEditablePriorityList`; condition/action controls в `preparationScreen` и `nodeEditor` используют shared builders; read-only flow и summary получили общий `script-priority-row` / `flow-priority` DOM contract с `data-priority-id`, `data-priority-index` и `data-script-mode`.
