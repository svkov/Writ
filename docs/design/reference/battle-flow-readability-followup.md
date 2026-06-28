---
priority: P1
epic: core-loop-2
tags: [combat, editor, ui]
size: M
status: done
---

# battle-flow-readability-followup — бой как читаемый flow скриптов

## Проблема

Сигналы [F-78](../../feedback-log.md), [F-86](../../feedback-log.md),
[F-87](../../feedback-log.md), [F-91](../../feedback-log.md) и
[F-93](../../feedback-log.md): игроку всё ещё трудно доверять автоматизации в
моменте боя. Маркер цели может моргать или дублироваться, flow-панель прыгает
от изменения высоты строк, tutorial по скорости появляется пока бой продолжает
идти, а объяснение "почему сработал этот скрипт" конкурирует с текстовым
debug-журналом.

Reference-док
[combat-target-feedback-and-priority-regression](../reference/combat-target-feedback-and-priority-regression.md)
уже закрывает engine regression и базовую стабильность цели. Этот follow-up
не переоткрывает target priority semantics; он берёт оставшийся feel/UI-долг:
бой должен быть спокойным визуальным отладчиком автоматизации.

## Гипотеза и success-метрика

Верим, что стабильный battle flow справа + минимальный target marker + чёткое
разделение flow/debug log вернут доверие к петле `скрипт работает -> хочу
улучшить`.

Проверим:

- игрок может сказать, кто сейчас выбран целью и почему;
- flow справа не прыгает от высоты строк и остаётся видимым во время боя;
- текстовый debug-журнал слева снизу можно свернуть, но script flow справа не
  исчезает;
- target marker не дублируется квадратом и кругом одновременно;
- tutorial по паузе/ускорению ставит бой на паузу до чтения подсказки.

## Решение

### 1. Два журнала, две роли

- **Script flow справа:** always-visible краткая лента решений скриптов. Это
  основной инструмент доверия к автоматизации; его нельзя скрывать вместе с
  текстовым debug-журналом.
- **Text combat log слева снизу:** подробный журнал событий "кто кого ударил".
  Его можно свернуть/развернуть; collapsed state не должен ломать бой и layout.

Flow не должен пересчитывать боевые факты. Он показывает данные, которые уже
пришли из ScriptEngine/BattleSummary/debug payload.

### 2. Стабильная правая flow-панель

Панель резервирует место под reason/reject notes, чтобы строки не меняли высоту
каждый тик. Если причина длинная, она обрезается или раскрывается вторично, но
не толкает соседние строки.

### 3. Один target marker

Оставить один спокойный marker текущей цели. Если текущий билд рисует и квадрат,
и круг, убрать один из них. Active hero highlight, hover target and priority
target должны визуально различаться.

### 4. Pause/speed tutorial

Перед показом tutorial по паузе/ускорению бой переводится в paused state. После
закрытия подсказки игрок явно продолжает бой или использует знакомый control.

## Feel Contract

**Intended feel.** Бой ощущается как live-debugger: не сухой лог и не хаос, а
спокойное наблюдение "скрипт подумал -> выбрал -> сделал". Игрок не обязан
раскрывать debug-журнал, чтобы понять основной flow автоматизации.

**Anti-goals.**

- Не прятать flow решений в сворачиваемый текстовый журнал.
- Не добавлять второй target marker или competing selection state.
- Не пересчитывать приоритет цели в UI.
- Не показывать `entityId`, `charId`, class ids, `arbitration`, `v3 script` или
  другие внутренние термины в player-facing reason.
- Не останавливать игрока tutorial-ом, пока бой продолжает наносить урон.

**Tuning surface.**

- Ширина flow-панели, количество видимых строк and reserved reason height.
- Copy и плотность reasons/reject notes.
- Opacity/shape/pulse target marker.
- Collapsed/expanded default для text combat log.
- Pause/resume policy вокруг speed tutorial.

**Feel regression scenarios.**

- Эйтан с `P1: Лекарь`, `P2: минимум HP` показывает marker и flow reason на
  Лекаре, пока тот жив.
- После смерти Лекаря marker и flow reason переключаются на minimum-HP врага.
- Text combat log свернут, но right-side script flow остаётся видимым.
- Reject reason появляется без скачка высоты панели.
- Speed tutorial появляется только после постановки боя на паузу.

**Playtest brief.**

Во время боя спросить игрока: "кого сейчас ударит герой и почему?" Затем
свернуть текстовый журнал и повторить вопрос. Если ответ возможен только через
левый debug log или игрок путает marker/hover/active hero, задача не закрыта.

## Реализация

- `src/ui/flowRenderer.ts` / `src/ui/uiManager.ts` — стабильный right-side flow
  layout and human-readable reasons.
- `src/ui/combatLogPanel.ts` — collapsed text combat log, independent from
  script flow.
- `src/render/renderSystem.ts` — one target marker and distinct highlight states.
- `src/core/levelManager.ts` or tutorial orchestration — pause before speed
  tutorial.
- `src/tests/e2e/target-priority-and-actions.spec.ts` and battle-speed/tutorial
  specs — visible flow/marker/pause regression.

## Архитектурный план

- **Затронутые системы:** Automation debug payload, battle flow presentation,
  text combat log presentation, render marker projection, tutorial/speed
  orchestration, Text/Copy registry.
- **Границы:** ScriptEngine and BattleSystem own facts; UI owns only projection.
  Flow panel consumes debug payload and must not rank enemies or infer selected
  priority locally. Combat log and script flow are separate presentation
  surfaces.
- **Новые/общие модули:** не требуются. Если нужен helper для flow row sizing,
  он остаётся presentation-only and data-free.
- **Последовательность:** first characterize existing debug payload and marker
  DOM/render hooks; then split log/flow visibility; then stabilize flow layout;
  then remove duplicate marker; then pause speed tutorial; then E2E/manual
  visual pass.
- **Параллелить можно:** flow panel CSS/layout and pause tutorial can proceed in
  parallel after payload boundaries are confirmed. Marker work should stay
  separate from target-priority engine work.
- **Нельзя делать:** no target priority semantics, no ScriptEngine arbitration
  changes, no save schema, no new battle log storage.
- **Tuning/feel guardrails:** keep flow visible, text log collapsible, one
  marker only, and plain Russian copy.
- **Документация:** update `ARCHITECTURE.md` only if public debug payload or new
  render helper file is introduced; reference this doc from target-feedback
  follow-up after delivery.
- **Архитектурные тесты/guardrails:** E2E should assert distinct visibility of
  flow vs combat log, stable marker presence, and paused state before speed
  tutorial; unit tests only if debug payload fields change.

## Тест-кейсы

- [ ] Right-side script flow виден во время боя независимо от text combat log.
- [ ] Text combat log слева снизу можно свернуть/развернуть.
- [ ] Flow rows keep stable height when reasons/reject notes update.
- [ ] Target marker is single, stable and visually distinct from active hero and hover.
- [ ] Speed tutorial pauses battle before showing copy.
- [ ] Player-facing reasons use plain Russian and no technical ids.

## Открытые вопросы

- Compact/expanded режим для flow-панели не входит в MVP. Сначала нужна одна
  стабильная плотная версия.
- MVP показывает последний выбор каждого героя и недавнюю причину отклонения,
  если она уже есть в debug payload. История за N тиков — follow-up после
  ручной проверки читаемости.

## Исход

Сработало для автоматизируемых regression scenarios: правый script flow остаётся
видимым независимо от свернутого/развернутого text combat log, reason/reject
области имеют зарезервированную высоту, target marker оставлен одним спокойным
угловым marker, а speed tutorial ставит бой на паузу перед показом. Читаемость
marker pulse и субъективное ощущение "live-debugger" требуют ручного playtest
по brief.
