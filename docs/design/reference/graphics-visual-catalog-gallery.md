---
priority: P1
tags: [architecture, graphics, tooling]
size: M
status: done
---

# graphics-visual-catalog-gallery — Visual catalog и gallery

## Контекст

Графика сейчас процедурная и рабочая, но `charKind` + switch в renderer являются
каталогом по факту. Это блокирует отдельного art-agent-а: чтобы проверить нового
героя или врага, нужно собирать gameplay-сценарий.

## Цель

Ввести Graphics / Visual Assets domain contract и viewer, который показывает те
же production render recipes без необходимости проходить игру.

## Архитектурный план

- **Затронутые системы:** Graphics / Visual Assets, production Pixi renderer,
  character/portrait preview surfaces и Presentation / View Models для
  dev-gallery. Рабочие файлы dev-slice: `src/render/characterRenderer.ts`,
  `src/render/renderSystem.ts` только если нужен adapter к catalog,
  `src/render/characterAnimation.ts`, `src/render/statusVisuals.ts`,
  `src/ui/heroPortraits.ts`, `src/ui/characterPreview.ts`, новый
  catalog-module в `src/render/` или `src/core/` по выбранному owner boundary,
  новый gallery/viewer entrypoint или tool, tests рядом с существующими
  `characterRenderer`, `heroPortraits`, `characterAnimation`, `sceneLayout` и
  targeted E2E/smoke для gallery. Если появляется новый `src/`-файл, dev
  обязан обновить `docs/ARCHITECTURE.md`.
- **Owner/contract:** Graphics / Visual Assets владеет `VisualAssetDefinition`.
  Минимальный contract: `visualId`, production `charKind`/render kind, side
  applicability, display token/id or stable display label source, supported
  animation states, optional status/equipment variants and preview metadata.
  Content/encounters/profile могут ссылаться только на `visualId`/`charKind` и
  не получают права хранить colors, shapes, SVG snippets or Pixi drawing steps.
  Gallery читает тот же catalog contract, что и production renderer.
- **Границы:** этот slice вводит catalog и review surface, но не меняет combat,
  content или progression. Нельзя менять HP/ATK/DEF, skill definitions, enemy
  names/roles/tactics/weaknesses, encounter counts, reward tables, unlocks,
  world-map progression or save schema. `VisualAssetDefinition` не становится
  Content Catalog и не дублирует enemy view-model facts из
  `src/core/enemyViewModel.ts`.
- **Новые/общие модули:** нужен один общий visual catalog module и тонкий
  adapter к существующему production renderer. Допустимы внутренние helpers для
  normalization/completeness, если они импортируются только через catalog
  contract. Не добавлять второй `galleryRenderer`, отдельные canvas/SVG recipes
  for viewer-only rendering или локальные switch-таблицы в gallery.
- **Последовательность:** сначала описать текущие production `charKind`/visual
  ids в `VisualAssetDefinition` без visual redesign. Затем перевести
  `characterRenderer`/portrait preview на чтение catalog through adapter while
  preserving output behavior. После этого добавить gallery/viewer, который
  строит сцены из catalog и вызывает production render path. В конце добавить
  completeness tests, gallery smoke/nonblank canvas и сузить временные aliases,
  если они понадобились при миграции.
- **Параллелить можно:** с Combat trace или Text/Input work только если не
  трогаются одни и те же `uiManager`/shell файлы и не меняются content ids.
  Нельзя параллелить с задачей, которая переносит enemy content, `charKind`,
  `levelManager` encounter definitions or shared visual ids без явной
  очередности.
- **Нельзя делать:** не перерисовывать всех персонажей в этом slice; не
  создавать второй renderer path для gallery; не менять combat
  stats/content/encounters; не встраивать art-production bulk work; не чинить
  визуальные тесты сменой контента; не заводить локальный catalog в gallery
  рядом с production catalog.
- **Deletion criteria:** все production `charKind`/`visualId`, которые может
  породить gameplay/content path, перечислены в `VisualAssetDefinition`
  catalog. Старые renderer switch cases либо читают catalog через adapter, либо
  остаются thin compatibility layer без собственной новой таблицы visual facts.
  Gallery не содержит viewer-only recipes и рендерит каждую карточку через тот
  же renderer/adapter path, что battle/previews. У нового врага/героя нет
  acceptance без catalog entry и gallery visibility.
- **Документация:** `docs/ARCHITECTURE.md` обновить при любом новом `src/`-файле
  или переносе owner contract. `docs/architecture/domain-map.md` и
  `docs/architecture/decision-log.md` не трогать, если dev только реализует уже
  принятый invariant Graphics / Visual Assets из domain map. Новый
  decision-log нужен только если появится долгоживущая смена owner-а или
  renderer contract-а сверх текущего правила "gallery uses production renderer
  path".
- **Архитектурные тесты/guardrails:** unit/contract test проверяет completeness:
  каждый production `charKind`/`visualId` имеет ровно одну catalog entry,
  поддерживаемые states валидны, required variants не ссылаются на неизвестные
  ids. Existing `characterRenderer`, `heroPortraits`, `characterAnimation`,
  `sceneLayout` tests должны остаться зелёными. Gallery E2E/smoke должен
  открыть viewer, отрендерить всех героев и врагов через production path и
  проверить nonblank canvas/preview. Manual QA: открыть gallery, пройти heroes,
  enemies, status/equipment variants and one battle/prep smoke to confirm the
  production renderer still matches baseline.

## Что НЕ делаем

- Не перерисовываем всех персонажей в этом slice.
- Не создаём второй renderer для gallery.
- Не меняем боевые stats, enemy content или encounter setup.

## Проверка

- [x] Unit test на полноту visual catalog.
- [x] Gallery smoke рендерит всех героев и врагов без пустого canvas.
- [x] Existing `characterRenderer`, `heroPortraits`, `characterAnimation`,
      `sceneLayout` tests зелёные.
- [x] `docs/ARCHITECTURE.md` обновлён, если dev добавил новый `src/`-файл.
- [x] `npm run lint:process` и `npm run lint:docs` зелёные после doc/code
      изменений.
- [ ] Manual QA: открыть gallery и визуально проверить героев/врагов/status
      variants; затем пройти один prep/battle smoke и убедиться, что production
      visuals не ушли на отдельный path.

## Исход

Сработало: добавлен `VisualAssetDefinition` catalog в `src/render/visualCatalog.ts`,
production `CharacterRenderer`/`RenderSystem`/`characterPreview` резолвят
`visualId -> renderKind` через catalog adapter, а `?gallery=visuals` показывает
все catalog entries и preview variants через тот же Pixi `CharacterRenderer`
path без gameplay flow. Unit completeness и gallery E2E smoke закрывают
готовность новых visual ids к art-review.
