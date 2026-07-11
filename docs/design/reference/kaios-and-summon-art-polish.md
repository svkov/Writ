---
priority: P1
epic: core-loop-2
tags: [graphics, characters, combat, workshop]
size: M
status: done
---

# kaios-and-summon-art-polish — Кайос и призванные миньоны без заглушек

Доставлено в Sprint 79. Скоуп можно было вести параллельно со Sprint 78 в
отдельном graphics worktree: файлы renderer/catalog/test почти не пересекаются
с onboarding state/copy.

## Проблема

Новый owner-сигнал [F-96](../../feedback-log.md) и
[F-97](../../feedback-log.md) из
[PT 2026-07-02 owner](../../playtests/2026-07-02-owner-onboarding-art-followup.md):

- у Кайоса портрет и боевой образ выглядят неаккуратно;
- лицо Кайоса должно быть расположено по центру головы;
- топор Кайоса сейчас маленький и непримечательный, а должен быть крупным
  читаемым двуручным топором в обеих руках;
- призванные enemy minions используют стандартный skin/заглушку и не читаются
  как отдельные summon-юниты.

Существующие reference-доки уже фиксируют общее направление:
[character-art](../reference/character-art.md) описывает Кайоса как
forward-leaning берсерка, а summon silhouettes как `cave_minion` и
`bone_guard_minion`. Этот sprint не переделывает весь art direction, а
закрывает конкретный polish debt.

## Гипотеза и success-метрика

Верим, что если Кайос станет аккуратным берсерком с крупным двуручным топором,
а summon-юниты перестанут выглядеть как default-заглушки, игроку будет проще
читать роль новых рекрутов и призывов в бою.

Проверим:

- в Мастерской/ростере лицо Кайоса центрировано внутри головы и не выглядит
  съехавшим;
- в бою Кайос держит заметный двуручный топор обеими руками;
- топор читается как топор: длинная рукоять, крупная голова/лезвие,
  пропорционально больше текущего маленького оружия;
- `cave_minion` и `bone_guard_minion` используют собственные silhouettes, а не
  generic fallback/default skin;
- gallery/visual catalog smoke показывает Кайоса и summon visuals без fallback.

## Решение

### 1. Кайос: аккуратное лицо и двуручный топор

MVP visual policy:

- центрировать facial features relative to head shape;
- убрать ощущение "лицо съехало в сторону";
- сделать топор крупным и заметным, с длинной рукоятью и читаемой axe-head;
- руки должны поддерживать weapon pose как two-handed grip, not one-hand prop;
- сохранить образ берсерка/rush из
  [chapter2-and-recruits-art-pack](../reference/chapter2-and-recruits-art-pack.md),
  не превращать Кайоса в тяжёлого танка.

### 2. Summons: distinct secondary silhouettes

MVP:

- `cave_minion`: низкий stony skirmisher с cave-glow, не человек-заглушка;
- `bone_guard_minion`: компактный skeletal guard с маленьким щитом/копьём or
  bone-guard cue and mint/necrotic glow;
- оба остаются secondary silhouettes: меньше и проще основных героев/врагов,
  but clearly not fallback.

### 3. Проверка в реальных surfaces

Проверять не только isolated renderer:

- Workshop/roster preview for Kaios;
- battle scene with Kaios;
- battle scene where cave summoner or Grim summon creates minion;
- visual gallery/catalog inventory if available.

## Feel Contract

**Intended feel.** Кайос должен выглядеть как сильный, грубый берсерк с
опасным двуручным оружием, а призванные миньоны — как понятные временные
боевые сущности, не как недорисованный placeholder.

**Anti-goals.**

- Не делать полный редизайн всех Chapter 2 рекрутов/врагов.
- Не вводить новый rendering pipeline or bitmap assets.
- Не перегружать summon деталями до уровня полноценного героя.
- Не делать топор Кайоса маленьким icon-like prop; weapon должен влиять на
  силуэт.
- Не ломать existing `visualCatalog` ids or character renderer API.

**Tuning surface.**

- Face anchor offsets for Kaios head.
- Axe handle length, blade size and hand positions.
- Kaios body lean and weapon depth/order.
- Summon body size, glow intensity and accessory shape.

**Feel regression scenarios.**

- В Мастерской игрок узнаёт Кайоса как берсерка с двуручным топором.
- В бою топор заметен даже при стандартном масштабе.
- `cave_minion` читается как каменный/пещерный призыв.
- `bone_guard_minion` читается как костяной страж, а не как обычный враг.
- Summons не конкурируют с основными героями по visual weight.

**Playtest brief.** Показать Кайоса и два summon-юнита без подписи и спросить:
"кто выглядит как берсерк с топором?" и "кто из них призванный миньон?" Если
ответ требует чтения текста, art polish не сработал.

## Реализация

- `src/render/characterRenderer.ts`: polish `drawKaios`; проверить/draw summon
  variants for `cave_minion` and `bone_guard_minion`.
- `src/render/visualCatalog.ts`: убедиться, что summon visual ids point to
  specific render kinds and no fallback.
- `src/ui/heroPortraits.ts` or character preview path: only if Kaios portrait
  still uses a separate face preset that needs centering.
- `src/tests/characterRenderer.test.ts`, `src/tests/visualCatalog.test.ts`:
  keep/extend no-fallback coverage for Kaios and summon visuals.
- Optional E2E/manual QA: Workshop Kaios preview and battle summon scene.

## Архитектурный план

- **Затронутые системы:** Graphics / Visual Assets domain:
  `characterRenderer`, visual catalog/gallery, hero preview/portrait surface and
  renderer tests.
- **Границы:** keep all art facts in the existing procedural renderer/catalog.
  UI surfaces consume preview/render output; they do not keep local Kaios or
  summon drawing snippets. No gameplay, summon mechanics, stats or save data
  change in this sprint.
- **Новые/общие модули:** none expected. If repeated summon drawing helpers are
  extracted, keep them private to `characterRenderer` unless a broader graphics
  refactor is explicitly planned.
- **Последовательность:** first characterize current Kaios/summon visual ids in
  tests/gallery; polish Kaios face/weapon; then polish summon silhouettes; then
  verify Workshop/battle/gallery surfaces.
- **Параллелить можно:** Kaios polish and summon polish can be split between
  two devs after agreeing on renderer helper ownership.
- **Нельзя делать:** no new art pipeline, no broad Chapter 2 art rewrite, no
  gameplay changes to summon skills, no local UI fallback art.
- **Tuning/feel guardrails:** weapon and summon silhouettes must be readable at
  battle scale, not only in zoomed preview.
- **Документация:** update [character-art](../reference/character-art.md) or
  [chapter2-and-recruits-art-pack](../reference/chapter2-and-recruits-art-pack.md)
  outcome notes if the accepted Kaios/summon art notes change.
- **Архитектурные тесты/guardrails:** no-fallback tests for `kaios`,
  `cave_minion`, `bone_guard_minion`; visual catalog completeness remains green.

## Тест-кейсы

- [x] Kaios Workshop/roster preview has centered facial features.
- [x] Kaios battle sprite shows a large two-handed axe held with both hands.
- [x] Axe reads as an axe: handle + head/blade visible at battle scale.
- [x] Cave minion uses a distinct cave/stony summon silhouette, not default.
- [x] Bone guard minion uses a distinct skeletal guard silhouette, not default.
- [x] Visual catalog/renderer tests cover Kaios and summon ids without fallback.

## Исход

Сработало по автоматизируемым проверкам: visual catalog/gallery smoke рендерит
`kaios`, `cave_minion` и `bone_guard_minion` через production preview path, а
renderer/catalog unit tests явно проверяют resolution этих ids без `default`
fallback. Визуальная читаемость "берсерк с топором" и "призванный миньон" всё
ещё требует ручного взгляда по Playtest brief.

## Открытые вопросы

- Older SVG portrait preset не трогали: Kaios Workshop/roster preview идёт
  через production character preview renderer, а отдельный `heroPortraits`
  preset не участвует в целевых Sprint 79 surfaces.
