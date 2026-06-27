---
priority: P1
tags: [architecture, ux, text, tech-debt]
size: XL
status: ready
---

# text-copy-domain-registry — полный домен пользовательских текстов

## Контекст

Предыдущий slice [text-input-domain](../reference/text-input-domain.md) закрыл
только hotkey/action copy: активные подсказки про кнопки идут через
`src/core/hotkeys.ts`, а scanner ловит stale key literals. Это был осознанно
узкий слой, без общего реестра всех строк.

Задача [text-registry-and-plain-language](../backlog/text-registry-and-plain-language.md)
остаётся актуальной перед внешним показом: player-facing copy всё ещё разбросана
по `index.html`, `src/main.ts`, `src/core/*`, `src/ui/*` и частично в
view-model builders. Быстрый scan 2026-06-27 нашёл кириллицу в 40+ production
файлах; самые плотные зоны: `levelManager`, `scriptEngine`, `main`,
`uiManager`, `preparationScreen`, `battleSystem`, `skillTree`,
`arenaPrepScreen`, `roster`, `workshopScreen`, `narrativeManager`,
`scriptRuleAnalyzer`, `index.html`.

## Чего не хватает

- Нет отдельного `src/content/` или аналогичного Text/Copy domain entrypoint.
- Нет typed `TextId`/`text()`/`textf()` контракта для строк с параметрами.
- Нет словаря терминов: `skill` всё ещё местами "скилл", "навык" и "приём";
  raw statuses вроде `marked`/`poison` ещё могут попадать в описания.
- Нет `data-text-id` или устойчивого semantic hook для copy, которую будет
  редактировать PM без переписывания E2E.
- Нет `npm run lint:texts`: есть только hotkey scanner, который не ловит
  обычные пользовательские строки.
- Нет migration inventory по типам строк: shell/static UI, gameplay dictionaries,
  editor diagnostics, battle/result copy, narrative, dev/debug exceptions.
- Тесты местами ищут точные русские фразы. Перед массовой редактурой нужно
  отделить смысловые проверки от случайной формулировки.

## Цель

Сделать Text/Copy domain единственным владельцем player-facing строк, которые
могут повторяться, переводиться, редактироваться PM-ом или зависеть от терминов
игры. После миграции copy можно пройти единым редакторским взглядом перед
RU-показом и позже расширить до EN без поиска строк по коду.

## Решение

Ввести `src/content/texts.ts` как typed registry:

- `TEXTS` для статичных строк;
- `TextId = keyof typeof TEXTS`;
- `text(id: TextId): string`;
- `textf.*` для параметризованных строк с тем же id-основанием;
- optional `setText(el, id, params?)`/`data-text-id` helper для UI-контрактов.

`src/core/hotkeys.ts` не становится вторым реестром текстов. Он остаётся owner-ом
физических action bindings и может отдавать labels/fragments через Text/Copy
registry или через thin adapter, но долгосрочно player-facing фразы живут в
Text/Copy domain.

Миграция идёт не по принципу "заменить все литералы за один PR", а волнами:
сначала registry + scanner/report, затем shell/static UI, затем content
dictionaries, затем editor/battle/result copy, затем enforcement.

## Архитектурный план

- **Затронутые системы:** Text / Copy / Input Language, Content Catalog,
  Automation diagnostics, Rewards/Post-Battle view models, Planning/Preparation
  UI, Presentation/View Models, E2E selectors, process guardrails.
- **Границы:** Text/Copy domain владеет пользовательской формулировкой, но не
  боевой логикой, unlock rules, reward math, physical input routing или DOM
  layout. Content Catalog может владеть ids/archetypes, но display names и
  descriptions должны быть tokens/strings из Text/Copy registry, если они
  player-facing.
- **Новые/общие модули:** `src/content/texts.ts`,
  `src/content/textIds.ts` или внутренние splits только за barrel-контрактом,
  `scripts/domain-text-copy-report.mjs`, `scripts/domain-text-copy-scan.mjs`
  после стабилизации allowlist. При добавлении `src/content/` обновить
  `docs/ARCHITECTURE.md`.
- **Последовательность:**
  1. Sprint 54: foundation, inventory и report-mode scanner.
  2. Sprint 55: shell/static UI + stable `data-text-id` для title/world map/top
     level controls.
  3. Sprint 56: gameplay dictionaries: stats/statuses/skills/equipment/heroes,
     enemies, world-map node copy и narrative tokens.
  4. Sprint 57: editor/battle/result/prep/workshop copy, E2E selector cleanup,
     enforce-mode scanner.
- **Параллелить можно:** inventory/report и терминологический словарь можно
  делать параллельно с первым registry PR. После Sprint 54 отдельные зоны можно
  делить между dev-агентами только если они не правят одни и те же общие файлы:
  `main.ts`, `levelManager.ts`, `uiManager.ts`, `arenaPrepScreen.ts`,
  `scriptEditorControls.ts`, `scriptRuleAnalyzer.ts`, `postBattleRewards.ts`.
- **Нельзя делать:** не заводить второй `texts`/`i18n` registry рядом; не менять
  баланс, unlock flow, script semantics, reward amounts или input routing; не
  чинить scanner широким `*` allowlist для активных production paths; не
  переносить test/dev/debug строки без пользы для игрока; не делать EN-язык и
  language switch в этом пакете.
- **Документация:** обновить `docs/ARCHITECTURE.md` при появлении `src/content/`;
  после каждого спринта переносить закрытый active/backlog doc в `reference`;
  `docs/backlog.md` оставить как продуктовый контекст, но source of truth для
  разработки — этот active design-doc и `active-sprint.md`.
- **Архитектурные тесты/guardrails:** unit tests на `text()`/`textf()` и
  coverage ключевых ids; report-mode scanner с typed allowlist; к Sprint 57
  `npm run lint:texts` в `lint:process`; E2E не должен зависеть от точной
  редакторской фразы там, где есть `data-text-id` или semantic selector.

## План спринтов

### Sprint 54 — Text domain foundation

Создать доменный entrypoint, инвентарь строк и report-mode scanner. Мигрировать
только маленький shell/title/world-map slice, чтобы доказать контракт и не
разнести весь runtime одним изменением.

### Sprint 55 — Static UI и content dictionaries

Перенести title, world map, top/bottom bars, stats/status/skill/equipment labels,
hero/enemy display names и короткие descriptions. Зафиксировать терминологию для
новичков: `приём`, `здоровье`, `урон`, `защита`, `восстановление`.

### Sprint 56 — Editor, automation diagnostics и battle copy

Перенести analyzer warnings/suggestions, rule labels, flow reasons, manual battle
hints, combat log/result fragments. Не менять ScriptEngine semantics и
arbitration/debug contract.

### Sprint 57 — Prep/result/workshop copy и enforcement

Закрыть оставшиеся active UI surfaces, перевести E2E с хрупких фраз на
`data-text-id`/semantic hooks, сузить allowlist и подключить `lint:texts`.

## Тест-кейсы

- [ ] `text()` типизирует существующие ids и падает на неизвестный id на этапе TS.
- [ ] `textf` покрывает параметры без string assembly в UI.
- [ ] На title, world map, prep/editor, battle, post-battle и workshop ключевые
      строки имеют owner в Text/Copy registry.
- [ ] В player-facing UI нет `ATK/DEF/HP/CD`, raw `marked/poison/shield`,
      "скилл" без выбранного термина и внутренних labels вроде `v3`.
- [ ] E2E для ключевого copy использует `data-text-id` или semantic selector,
      если точная формулировка не является смыслом теста.
- [ ] `npm run lint:texts`, `npm run lint:process`, `npm run lint:docs`,
      `npm test`, `npm run build`, targeted E2E и полный E2E зелёные на
      enforcement-спринте.

## Открытые решения перед Sprint 55

- Финальный термин для `skill`: предлагается `приём` в бою/editor copy и
  `умение` только там, где речь о дереве развития, если PM явно хочет различать.
- Narrative strings: переносить в Sprint 55 вместе с world/content copy или
  оставить на Sprint 57 как менее рискованную редакторскую волну. Предложение:
  завести tokens в Sprint 55, массовую редактуру оставить на Sprint 57.
- Сокращения в compact UI: полные слова по умолчанию, короткие формы только при
  стабильном tooltip/aria-label с полным термином.
