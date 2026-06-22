---
priority: P1
epic: core-loop-2
tags: [progression, onboarding, balance]
size: L
status: done
---

# chapter1-linear-progression-gate — Линейная Глава 1 и честные ветки навыков

## Проблема

lorwok застрял на Крепости: после сложного второго уровня несколько боёв проходятся легко, затем Крепость резко убивает отряд, а игра не объясняет, как усилиться. При этом арена воспринимается как сайд-квест, и идти гриндить на ранних уровнях кажется странным.

Отдельно экран навыков показывает ветки как выбор билда, но фактически ведёт игрока по линейному recommended path. Это баг UX/прогрессии: ветки должны быть настоящим выбором.

Сигналы: [PT 2026-06-22 lorwok](../../playtests/2026-06-22-lorwok.md) #1, #2, #3; `F-18`, `F-32`, `F-53`, `F-54`.

## Гипотеза и success-метрика

Верим, что до конца Главы 1 игроку нужен почти линейный путь без обязательной арены: бой -> награда -> понятный апгрейд -> следующий бой. Если ветки навыков реально выбираются, а next action явно ведёт по основной линии, Крепость станет проверкой освоенных действий, а не стеной с требованием скрытого гринда.

Success:

- до Главы 2 игрок проходит main path без обязательного захода на арену;
- допускается максимум один явно помеченный side quest;
- перед сложным боем игра показывает понятный следующий апгрейд или подготовку;
- кнопка "К следующему бою" читается как primary CTA;
- в skill tree можно выбрать доступную ветку, например у Фреи "Природа" вместо "Свет".

## Решение

1. **Глава 1 максимально линейна.** До второй главы не требовать арену как progression gate. Арена может остаться как один optional side quest, но не как обязательный источник уровня для прохождения Крепости.
2. **Recommended next action.** После боя и в хабе явно показывать основной следующий шаг: следующий бой, доступный апгрейд, важная прокачка или предупреждение о сложном бое.
3. **Крепость балансируется под main path.** Если игрок сделал обязательные апгрейды и прошёл линейные уровни, Крепость должна быть сложной, но честной без гринда.
4. **Настоящие ветки навыков.** Если UI показывает несколько веток, игрок может вложить очко в любой доступный узел первого/следующего уровня при выполнении prerequisites. Recommended node может подсвечиваться, но не блокировать альтернативы.
5. **Primary CTA.** "К следующему бою" визуально и иерархически становится главным действием экрана.

## Реализация

Вероятные узлы:

- `src/core/levelManager.ts` / level catalog — порядок Главы 1, Крепость, optional side quest.
- `src/core/skillTree.ts` / progression helpers — правила доступности узлов и unlock branch choice.
- `src/ui/workshopScreen.ts` / skill tree UI — selectable branch nodes, recommended highlight as hint only.
- `src/ui/postBattleScreen.ts` / workshop CTA — primary next action.
- `src/core/roster.ts` — skill point state and migration if current saves assumed linear unlock.
- `src/tests/e2e/` — chapter 1 main path without arena; skill branch choice.

## Архитектурный план

Architect gate пройден. Sprint 44 готов к dev после Sprint 43 и после codebase-auditor cadence check.

### Затронутые системы

- `src/core/levelManager.ts` / level catalog — порядок Главы 1, optional side quest, Крепость как main-path check.
- `src/core/roster.ts` — существующие actionable helpers, включая `getNextWorkshopActionable()` или ближайший эквивалент.
- `src/core/skillTree.ts` — `canUnlock` остаётся source of truth для доступности узлов.
- `src/ui/workshopScreen.ts` / skill tree UI — recommended node как hint, не gate.
- `src/ui/postBattleOverlay` / `src/ui/workshopScreen.ts` — primary CTA и next action без новой CTA-системы.
- `src/tests/e2e/` — main path Гл.1 без обязательной арены и выбор ветки навыков.

### Boundaries

- `recommendedNextAction` нельзя делать UI-only строкой. Он должен быть derived из существующих источников: workshop actionable state, world-map availability и level catalog.
- Не заводить второй список доступных уровней/арены. Level availability остаётся у текущего level/world-map source of truth.
- `canUnlock` в skill tree — единственный источник истины для кликабельности узла. Recommended/actionable UI может советовать, но не блокировать доступный узел.
- Primary CTA продолжает существующие post-battle/workshop пути; не добавлять отдельную CTA-систему.

### Последовательность работ

1. Проверить codebase-auditor cadence перед стартом Sprint 44: inventory требует запуск не позднее этого спринта или явное решение о переносе.
2. Зафиксировать main path Главы 1 после изменений Sprint 43.
3. Исправить skill tree recommendation/actionable UI так, чтобы доступные ветки были кликабельны.
4. Добавить/уточнить `recommendedNextAction` как derived helper без нового source of truth.
5. Перебалансировать Крепость под no-arena main path и покрыть E2E.

### Что можно параллелить

- Skill tree UI bug можно делать параллельно с CTA/next-action helper, если оба используют существующий `canUnlock`.
- Баланс Крепости делать после фикса main path и unlock timing из Sprint 43.

### Нельзя делать

- не делаем полноценный 10h progression pass;
- не достраиваем деревья Главы 2 из `hero-progression-depth`;
- не делаем арену обязательным гриндом до Главы 2;
- не добавляем экономику покупки автоматизации в этот спринт.
- не менять save schema ради ветвления, если `canUnlock` уже поддерживает tier-1 разных веток.

### Ненадёжные механизмы, которые dev должен проверить

- Архитектор ожидает, что `canUnlock` уже разрешает tier-1 любой ветки; баг, вероятно, в recommended/actionable UI, который берёт первый unlockable node. Сначала проверить это, а не переписывать skill tree storage.
- Если optional arena видна до Крепости, она должна быть явно optional. Скрытый requirement на арену до Главы 2 запрещён.

## Тест-кейсы

- [x] Новый профиль проходит Гл.1 main path до Крепости без обязательной арены.
- [x] Optional side quest явно выглядит необязательным и не блокирует основной путь.
- [x] После боя главный CTA ведёт к следующему осмысленному шагу.
- [x] У Фреи при наличии очка навыка можно выбрать доступный узел "Природа", а не только recommended "Свет".
- [x] Recommended node подсвечивается как совет, но альтернативная доступная ветка кликабельна.
- [x] `canUnlock` и UI recommendation не расходятся: доступный узел любой ветки кликабелен.
- [x] Крепость сложная, но достижима после линейных обязательных апгрейдов.

**Исход:** сработало по авто-проверкам: Chapter 1 main path идёт до Крепости/Командира без Арены, optional ветки помечены как необязательные, post-battle CTA выводится из workshop/world-map source of truth, а skill tree позволяет Фрее выбрать "Природу" через `canUnlock`. Субъективная честность сложности Крепости остаётся кандидатом для ручного dogfooding.

## Открытые вопросы

- Оставляем ли арену как один side quest до Главы 2 или переносим её после первого auto-success?
- Нужно ли явно назвать main path и side quest на карте?
- Какой минимальный баланс-порог для Крепости считать честным без гринда?
