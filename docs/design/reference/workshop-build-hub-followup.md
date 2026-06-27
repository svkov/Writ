---
priority: P1
epic: core-loop-2
tags: [ui, workshop, progression, editor]
size: L
status: done
---

# workshop-build-hub-followup — Мастерская как место сборки билда

## Проблема

Сигналы [F-7](../../feedback-log.md), [F-32](../../feedback-log.md), [F-44](../../feedback-log.md), [F-85](../../feedback-log.md) и [PT 2026-06-27 lorwok](../../playtests/2026-06-27-lorwok.md) #3/#4/#8: Мастерская уже стала продолжением награды, но всё ещё не полностью читается как build hub.

`Добавить` сейчас ощущается как вложенный блок текущего героя, а не как отдельный экран найма. Рекрут покупается без визуального образа. У выбранного персонажа есть вкладки `Герой`, `Умения`, `Экипировка`, но нет `Скрипт`, хотя именно скрипт связывает прокачку и экипировку с поведением. Вкладка `Герой` не показывает полный список доступных боевых действий, включая авто-атаку.

## Гипотеза и success-метрика

Верим, что Мастерская с отдельным экраном рекрута, графикой персонажа, вкладкой `Скрипт` и полным списком действий героя даст игроку ощущение "я строю билд", а не "я кликаю разрозненные апгрейды".

Проверим:

- игрок понимает, что `Добавить` покупает нового героя, а не меняет текущего;
- до покупки рекрута видно его графику, роль и основные действия;
- после награды игрок может в Мастерской прокачать героя, посмотреть его действия и поправить скрипт без перехода в подготовку;
- вкладка `Герой` перечисляет авто-атаку и все доступные навыки так же, как подготовка к бою.

## Решение

### Отдельный экран/слой рекрута

`+ Добавить` в roster rail открывает отдельный recruit screen/modal:

- список доступных рекрутов;
- графика персонажа;
- имя, класс/роль;
- цена;
- стартовые действия и авто-атака;
- краткий стиль игры;
- CTA `Нанять`.

Экран не должен появляться внутри раздела текущего персонажа. После покупки герой добавляется в roster rail и становится выбранным.

### Графика рекрута до покупки

Использовать существующий CharacterRenderer/visual model, а не текстовую заглушку. Если у героя ещё нет финального арта, показать тот же процедурный силуэт, который будет виден после покупки.

### Вкладки персонажа

Для выбранного героя:

```text
Герой | Умения | Экипировка | Скрипт
```

- `Герой`: summary, статы, роль, все доступные действия, авто-атака.
- `Умения`: дерево/ветки и skill points.
- `Экипировка`: предметы и сравнение.
- `Скрипт`: текущий скрипт героя и редактирование тем же shared editor contract, что используется на подготовке.

### Вкладка "Герой": полный список действий

Список должен отвечать на вопрос "что этот персонаж может сделать в бою":

- авто-атака;
- активные навыки;
- условно доступные навыки, открытые деревом;
- пассивные эффекты отдельным блоком без лишних фэнтези-названий, если это просто атрибуты.

Формулировки должны совпадать с подготовкой/скриптом по player-facing copy.

## Реализация

- `src/ui/workshopScreen.ts` — IA: recruit screen/modal, вкладка `Скрипт`, вкладка `Герой` с action list.
- Existing character renderer/visual helper — показать рекрута до покупки.
- Shared script editor UI — переиспользовать production editor contract; не делать отдельный workshop-only editor.
- Character/action catalog — выбрать один источник для списка авто-атаки и навыков, чтобы подготовка и Мастерская не расходились.
- `src/tests/e2e/workshop-fast-upgrades.spec.ts` or new workshop spec — покрыть recruit screen, script tab, hero action list.

## Архитектурный план

- **Затронутые системы:** Workshop presentation (`src/ui/workshopScreen.ts`),
  shared script editor UI (`src/ui/scriptEditorControls.ts`,
  `src/ui/nodeEditor.ts` as an integration reference only), Automation storage
  (`src/core/scriptLibrary.ts`, `src/core/scriptEngine.ts` types), Progression /
  Profile (`src/core/roster.ts`, `src/core/skillTree.ts`), character action and
  skill display facts (`CHAR_SKILL_DEFS`, dynamic tree-granted skills and/or one
  new pure action view-model helper), Graphics / Visual Assets
  (`src/render/visualCatalog.ts`, existing portrait/preview helpers), Text/Copy
  registry for new labels, workshop E2E.
- **Границы:** Workshop may host an editor surface, but it does not own script
  grammar, rule controls, priority controls, analyzer warnings or script
  persistence semantics. The `Скрипт` tab must use the existing
  `CharacterScript` + `scriptLibrary` path and shared editor controls; saving
  from Workshop must be equivalent to saving from prep/bottom script tab.
  Recruit preview is a roster-level layer opened from `+ Добавить`, not a tab of
  the currently selected hero. The `Герой` action list is a read-only
  view-model over canonical auto-attack/base skill/tree-granted active skill
  data, not a local workshop-only list. Graphics are referenced by
  `visualId`/existing preview helpers, not by local colors/SVG snippets.
- **Новые/общие модули:** add at most one pure shared helper if current modules
  cannot expose the action list without UI coupling, for example
  `src/core/heroActionCatalog.ts` or `src/core/heroActionViewModel.ts`. It must
  produce display facts for auto-attack, base skill, active skills, tree-granted
  skills and passive attribute effects from Progression/Automation sources.
  Prep, Workshop and script editor consumers should use the same helper or a
  shared facade. Do not add a workshop-only script editor, recruit renderer,
  skill-name table or action-name table.
- **Последовательность:** first define/fix the shared action display contract
  and tests for a locked hero, unlocked hero and tree-granted skill. Then
  implement the recruit layer from `+ Добавить` with visual preview via existing
  visual helpers and current purchase APIs. Then add the `Герой` action list as
  a consumer of the shared action contract. Then add the `Скрипт` tab using
  shared editor controls and existing script library save/load. Finish with
  E2E round-trip: edit in Workshop, open prep, same script and same action list.
- **Параллелить можно:** recruit preview UI and action-list contract tests can
  proceed in parallel after the helper API shape is fixed. The `Скрипт` tab
  must wait until the integration point with shared editor controls is chosen.
  Do not parallelize with tasks touching `scriptEditorControls.ts`,
  `scriptLibrary.ts`, `workshopScreen.ts` IA, or Text/Copy id-leakage cleanup
  unless ownership of exact files is split.
- **Нельзя делать:** do not create a second editor implementation, a second
  script save store, a workshop-local grammar/analyzer, a second recruit
  purchase system, or a local hero/action catalog in `workshopScreen.ts`. Do not
  change recruitment prices, essence economy, save keys, skill unlock rules,
  battle skill dispatch or ScriptEngine semantics. Do not expose technical
  `charId`/`skillId` as visible fallback text; use Content/Text display
  adapters.
- **Документация:** if a new shared action helper or visual preview module is
  added, update `docs/ARCHITECTURE.md`. The action-list owner invariant is
  recorded in `docs/architecture/decision-log.md` for this architecture pass.
  After implementation, move this doc to `docs/design/reference/` with
  `status: done` and an `Исход:` section.
- **Архитектурные тесты/guardrails:** unit tests for the action display contract
  must prove that Workshop and prep can show the same auto-attack/base
  skill/tree-granted skill/passive facts without raw ids. Script persistence
  tests must prove Workshop edits write the same `automate_rpg_script_library_v1`
  shape and preserve script versions. E2E must cover `+ Добавить` opening a
  roster-level recruit layer, recruit preview before purchase, purchase selects
  the new hero, `Герой` lists auto-attack and all available skills, `Скрипт`
  edits persist after leaving Workshop and are visible in prep. `lint:texts`
  and the future Sprint 58 id-leakage checks must remain green.

## Тест-кейсы

- [ ] `+ Добавить` открывает отдельный экран/слой рекрута, а не блок внутри текущего героя.
- [ ] До покупки рекрута видны его графика, класс/роль, цена и стартовые действия.
- [ ] После покупки рекрут появляется в roster rail и может быть выбран.
- [ ] Вкладка `Скрипт` в Мастерской открывает текущий скрипт выбранного героя.
- [ ] Изменение скрипта в Мастерской сохраняется и видно на подготовке к бою.
- [ ] Вкладка `Герой` показывает авто-атаку и все навыки, доступные этому персонажу в подготовке.
- [ ] Пассивные атрибутные эффекты показываются как атрибуты, без лишних названий.

## Открытые вопросы

- Должен ли recruit screen показывать будущие ветки навыков или только стартовый набор?
- Нужен ли быстрый переход из trophy slide прямо к вкладке `Экипировка` конкретного героя?

## Исход:

Сработало относительно success-метрики: `+ Добавить` стал roster-level recruit layer с графикой, ролью, ценой и стартовыми действиями; вкладка `Герой` показывает авто-атаку, активные навыки и passive attribute effects через общий Progression/Automation view-model; вкладка `Скрипт` редактирует активный скрипт через shared editor controls и сохраняет в `scriptLibrary`, а правка видна в prep.
