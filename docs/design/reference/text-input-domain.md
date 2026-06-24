---
priority: P1
tags: [architecture, ux, input, text]
size: M
status: done
---

# text-input-domain — Тексты управления через actionId

## Контекст

Sprint 48 уже выделил `src/core/hotkeys.ts`, но домен текстов ещё не существует:
часть player-facing copy по-прежнему может хранить конкретные кнопки в UI или
старых docs. Это опасно для будущей смены управления и локализации.

Related backlog: [`text-registry-and-plain-language`](../backlog/text-registry-and-plain-language.md).
Этот slice уже и должен закрыть только action/hotkey слой.

## Цель

Сделать так, чтобы production UI не хранил пользовательскую правду о кнопках.
Тексты должны ссылаться на `actionId`/slot, а presentation подставляет текущую
физическую клавишу и label.

## Архитектурный план

- **Затронутые системы:** Text / Copy / Input Language, физический ввод
  (`src/core/inputSystem.ts`), presentation UI (`src/main.ts`, `src/ui/uiManager.ts`,
  `src/ui/arenaPrepScreen.ts`, `src/ui/nodeEditor.ts`,
  `src/ui/scriptEditorControls.ts`, при наличии production copy также
  `src/ui/dialogueBox.ts` и `src/ui/postBattleOverlay.ts`), compatibility-only
  deprecated path `src/ui/preparationScreen.ts`, tests/guardrails
  (`src/tests/hotkeys.test.ts`, `src/tests/inputSystem.test.ts`,
  `src/tests/e2e/sprint43.spec.ts`, `src/tests/e2e/sprint48.spec.ts`,
  `scripts/domain-hotkey-copy-scan.mjs`, `scripts/check-process-guardrails.mjs`).
- **Owner/contract:** `src/core/inputSystem.ts` остаётся единственным owner-ом
  физических кодов (`e.code`, `HERO_SELECT_HOTKEYS`, `SKILL_SLOT_HOTKEYS`) и
  routing-а ручных действий. `src/core/hotkeys.ts` становится минимальным
  Text/Input contract для production copy: typed `actionId`/slot id,
  display label, short label, hint fragment и helper-ы для подстановки
  текущих bindings. UI получает готовые labels/fragments через helper calls и
  не читает `HERO_SELECT_HOTKEYS`/`SKILL_SLOT_HOTKEYS` напрямую ради текста.
- **Границы:** этот slice не создаёт общий i18n/text registry и не переносит все
  строки игры в новый каталог. Разрешён только маленький action/hotkey layer
  поверх существующего `hotkeys.ts`. Физическое поведение ввода, `e.code`
  routing, battle semantics, editor grammar, progression/tutorial flags и
  DOM layout не меняются.
- **Новые/общие модули:** предпочтительный путь — расширить
  `src/core/hotkeys.ts`. Новый файл допустим только если он является
  внутренним split-ом того же Text/Input contract, импортируется из
  `hotkeys.ts`/barrel-контракта и не становится вторым registry. При новом
  `src/`-файле dev обязан обновить `docs/ARCHITECTURE.md`.
- **Последовательность:** сначала в `hotkeys.ts` ввести typed action ids для
  battle basic attack, target switch/click, hero select slots, skill slots и
  prep/editor CTA, затем покрыть helper-ы unit tests, затем заменить production
  literals в активных UI-путях, затем сузить allowlist scanner-а. После этого
  прогнать targeted E2E/manual-control copy checks.
- **Параллелить можно:** только с slices, которые не трогают
  `src/core/hotkeys.ts`, `src/core/inputSystem.ts`, `src/main.ts`,
  `src/ui/uiManager.ts`, `src/ui/arenaPrepScreen.ts`,
  `src/ui/nodeEditor.ts`, `src/ui/scriptEditorControls.ts` и scanner allowlist.
  Graphics work можно вести параллельно, если он не меняет эти файлы.
- **Нельзя делать:** не заводить `src/content/texts.ts`,
  `src/i18n/*`, второй action registry или локальные helper-ы в отдельных
  UI-экранах; не хардкодить `Space`, `Tab`, `Q-T`, `1-5`, `Key*`, `Digit*`
  в production player-facing strings вне owner-а; не чинить scanner широким
  `*` allowlist для активного production path; не менять клавиши, routing,
  tutorial/progression flags или copy вне action/hotkey области.
- **Deletion criteria:** production allowlist в
  `scripts/domain-hotkey-copy-scan.mjs` должен остаться только для
  documented compatibility/deprecated paths или точечных non-control cases с
  owner-комментарием. Все активные player-facing hotkey/action strings в
  `main.ts`, `uiManager`, `arenaPrepScreen`, `nodeEditor`,
  `scriptEditorControls` и других production UI-путях должны идти через
  Text/Input helper. `preparationScreen` либо подключается к helper-ам, либо
  остаётся единственным явно документированным deprecated exception до prep
  retirement slice.
- **Документация:** `docs/ARCHITECTURE.md` обновлять только если появится новый
  `src/`-файл или изменится публичный owner contract. `decision-log.md` не
  требуется: действует уже принятый инвариант domain map про один owner
  cross-system facts и hotkey copy.
- **Архитектурные тесты/guardrails:** `hotkeys.test.ts` должен проверять
  action ids, display/short labels, slot labels и отсутствие stale labels
  (`Z/X`, `Q/W/E` как tabs). `inputSystem.test.ts` должен оставаться проверкой
  физического routing-а, а не текстов. `domain-hotkey-copy-scan` должен падать
  на новые forbidden production literals и быть частью `npm run lint:process`.
  E2E: `sprint43` или targeted manual-control spec защищает реальные клавиши;
  `sprint48` или targeted onboarding/copy spec защищает видимые hints.

## Что НЕ делаем

- Не переводим всю игру на text registry.
- Не меняем `e.code` routing и текущие хоткеи.
- Не переписываем терминологию навыков/статов, кроме строк, где есть кнопки или
  action labels.
- Не создаём второй text/i18n registry рядом с существующим `hotkeys.ts`.

## Проверка

- [x] `hotkeys.test.ts` покрывает все action labels, которые выводятся в UI.
- [x] Scanner не находит forbidden hotkey/action literals в production UI.
- [x] `sprint43`/targeted manual-control E2E остаётся зелёным.
- [x] `sprint48`/onboarding-copy E2E или targeted equivalent остаётся зелёным.
- [x] Manual QA: battle hint, skill slots, target switching and prep/editor CTA
      показывают те же кнопки, что реально работают.
- [x] `npm run lint:process` и `npm run lint:docs` зелёные после doc/code
      изменений.

## Исход:

Сработало: active production UI больше не хранит player-facing hotkey/action
truth. `src/core/hotkeys.ts` стал минимальным Text/Input contract для action
labels, binding labels и onboarding/result hints; `inputSystem` сохранил прежнее
`e.code` routing. Scanner сузился до одной compatibility-записи для deprecated
`preparationScreen`, а active paths проходят через helper-ы без нового i18n/text
registry.
