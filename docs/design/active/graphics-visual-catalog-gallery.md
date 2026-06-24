---
priority: P1
tags: [architecture, graphics, tooling]
size: M
status: needs-architecture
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

1. Завести `VisualAssetDefinition`: `visualId`, `charKind`, side, display name
   token/id, supported states, optional equipment/status variants.
2. Обернуть существующий `characterRenderer` adapter-ом, чтобы renderer
   продолжал рисовать по текущему production пути.
3. Добавить gallery/viewer как отдельный tool/screen поверх того же catalog.
4. Добавить completeness test: каждый production `charKind`/`visualId` есть в
   catalog и может быть отрендерен.
5. Добавить smoke/nonblank canvas проверку для gallery перед массовым art work.

## Что НЕ делаем

- Не перерисовываем всех персонажей в этом slice.
- Не создаём второй renderer для gallery.
- Не меняем боевые stats, enemy content или encounter setup.

## Проверка

- [ ] Unit test на полноту visual catalog.
- [ ] Gallery smoke рендерит всех героев и врагов без пустого canvas.
- [ ] Existing `characterRenderer`, `heroPortraits`, `characterAnimation`,
      `sceneLayout` tests зелёные.
- [ ] Manual QA: открыть gallery и визуально проверить героев/врагов/status
      variants.
