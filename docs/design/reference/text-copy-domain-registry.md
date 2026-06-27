---
priority: P1
tags: [architecture, ux, text, tech-debt]
size: XL
status: done
---

# text-copy-domain-registry — полный домен пользовательских текстов

**Итог:** Sprint 54-57 реализованы. `src/content/texts.ts`, typed `TextId`,
`text()`, `textf`, `data-text-id` helpers, `domain:text-copy-report` и
`lint:texts` подключены; `lint:texts` входит в `lint:process`. Этот документ
теперь reference-контракт, а follow-up scope после аудита 2026-06-27 живёт в
`active-sprint.md` как Sprint 58 Text/Copy report scope cleanup.

## Контекст

Предыдущий slice [text-input-domain](text-input-domain.md) закрыл
только hotkey/action copy: активные подсказки про кнопки идут через
`src/core/hotkeys.ts`, а scanner ловит stale key literals. Это был осознанно
узкий слой, без общего реестра всех строк.

Задача [text-registry-and-plain-language](../backlog/text-registry-and-plain-language.md)
осталась продуктовым контекстом и была superseded этим dev-контрактом. Sprint
54-57 перенесли player-facing copy в Text/Copy registry волнами: foundation,
static/content dictionaries, editor/battle copy, prep/result/workshop copy и
enforcement. Аудит 2026-06-27 подтвердил контракт, но также нашёл follow-up:
report-mode scanner видит active-looking literals за пределами текущего enforce
scope.

## Remaining debt

- Report-mode `npm run domain:text-copy-report` шире enforce-mode
  `npm run lint:texts` и всё ещё находит active-looking literals в отдельных
  runtime/dev/deprecated surfaces.
- Technical runtime ids могут протечь в UI как visible fallback, даже если
  строка не выглядит hardcoded copy. Пример: prep/workshop skills screen может
  показать `Активный герой archer`, если display lookup падает с русского имени
  на `charId`.
- Исключения должны иметь owner note, removal reason и критерий перевода в
  registry; нельзя чинить follow-up широким wildcard allowlist.
- Новые E2E для редактируемой copy должны по возможности использовать
  `data-text-id` или semantic selectors, а не случайную фразу.

## Цель

Сделать Text/Copy domain единственным владельцем player-facing строк, которые
могут повторяться, переводиться, редактироваться PM-ом или зависеть от терминов
игры. После миграции copy можно пройти единым редакторским взглядом перед
RU-показом и позже расширить до EN без поиска строк по коду.

## Решение

Введён `src/content/texts.ts` как typed registry:

- `TEXTS` для статичных строк;
- `TextId = keyof typeof TEXTS`;
- `text(id: TextId): string`;
- `textf.*` для параметризованных строк с тем же id-основанием;
- optional `setText(el, id, params?)`/`data-text-id` helper для UI-контрактов.

`src/core/hotkeys.ts` не становится вторым реестром текстов. Он остаётся owner-ом
физических action bindings и может отдавать labels/fragments через Text/Copy
registry или через thin adapter, но долгосрочно player-facing фразы живут в
Text/Copy domain.

Миграция шла не по принципу "заменить все литералы за один PR", а волнами:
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
  player-facing. `charId`, `skillId`, status ids and enum values are technical
  ids: они допустимы в `data-*`, storage, routing, tests and debug, but not as
  visible fallback text.
- **Новые/общие модули:** `src/content/texts.ts`,
  `src/content/textIds.ts` или внутренние splits только за barrel-контрактом,
  `scripts/domain-text-copy-report.mjs`, `scripts/domain-text-copy-scan.mjs`
  после стабилизации allowlist. `docs/ARCHITECTURE.md` обновлён для
  `src/content/`.
- **Последовательность:**
  1. Sprint 54: foundation, inventory и report-mode scanner.
  2. Sprint 55: shell/static UI + stable `data-text-id` для title/world map/top
     level controls.
  3. Sprint 56: gameplay dictionaries, editor diagnostics and battle copy.
  4. Sprint 57: prep/result/workshop copy, narrative tokens, E2E selector
     cleanup and enforce-mode scanner.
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
- **Документация:** `docs/ARCHITECTURE.md` обновлён при появлении
  `src/content/`; закрытый design-doc перенесён в `reference`; `docs/backlog.md`
  оставляет старую задачу только как superseded product context.
- **Архитектурные тесты/guardrails:** unit tests на `text()`/`textf()` и
  coverage ключевых ids; report-mode scanner с typed allowlist; `npm run
  lint:texts` подключён к `lint:process`; E2E не должен зависеть от точной
  редакторской фразы там, где есть `data-text-id` или semantic selector.

## План спринтов

### Sprint 54 — Text domain foundation

Создать доменный entrypoint, инвентарь строк и report-mode scanner. Мигрировать
только маленький shell/title/world-map slice, чтобы доказать контракт и не
разнести весь runtime одним изменением.

**Статус:** done.

### Sprint 55 — Static UI и content dictionaries

Перенести title, world map, top/bottom bars, stats/status/skill/equipment labels,
hero/enemy display names и короткие descriptions. Зафиксировать терминологию для
новичков: `приём`, `здоровье`, `урон`, `защита`, `восстановление`.

**Статус:** done.

### Sprint 56 — Editor, automation diagnostics и battle copy

Перенести analyzer warnings/suggestions, rule labels, flow reasons, manual battle
hints, combat log/result fragments. Не менять ScriptEngine semantics и
arbitration/debug contract.

**Статус:** done.

### Sprint 57 — Prep/result/workshop copy и enforcement

Закрыть оставшиеся active UI surfaces, перевести E2E с хрупких фраз на
`data-text-id`/semantic hooks, сузить allowlist и подключить `lint:texts`.

**Статус:** done.

## Тест-кейсы

- [x] `text()` типизирует существующие ids и падает на неизвестный id на этапе TS.
- [x] `textf` покрывает параметры без string assembly в UI.
- [x] На title, world map, prep/editor, battle, post-battle и workshop ключевые
      строки имеют owner в Text/Copy registry.
- [x] В player-facing UI нет `ATK/DEF/HP/CD`, raw `marked/poison/shield`,
      "скилл" без выбранного термина и внутренних labels вроде `v3`.
- [x] E2E для ключевого copy использует `data-text-id` или semantic selector,
      если точная формулировка не является смыслом теста.
- [x] `npm run lint:texts`, `npm run lint:process`, `npm run lint:docs`,
      `npm test`, `npm run build`, targeted E2E и полный E2E зелёные на
      enforcement-спринте.

## Follow-up после аудита 2026-06-27

- Sprint 58 должен расширять Text/Copy scope только через triage
  `domain:text-copy-report`, owner notes и узкое enforce-расширение.
- Sprint 58 должен отдельно обработать id leakage: active hero indicator,
  prep/workshop/replay screens, combat log/battle summary, skill tree,
  rule/editor labels and fallback names for enemy/status/skill ids.
- `lint:texts` не доказывает полный охват всех строк; он доказывает текущий
  enforced surface. `domain:text-copy-report` остаётся inventory tool для
  планирования следующего scope.
- Простой перенос строк в `src/content/texts.ts` не решает id leakage; нужны
  display adapters/helpers вроде `getCharacterDisplayName(charId)` and
  regressions for visible fallback behavior.
- Narrative/dev/debug/deprecated exceptions не считаются нарушением сами по
  себе, если у них есть owner/removal reason и они не попадают в активный
  player-facing UI.
