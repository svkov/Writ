---
priority: P2
epic: core-loop-2
tags: [gameplay, progression, ui]
size: XL
status: needs-architecture
---

# map-branching-comeback-routes — разветвление карты без обязательного гринда

## Проблема

Сигналы [F-38](../../feedback-log.md), [F-53](../../feedback-log.md),
[F-54](../../feedback-log.md), [F-84](../../feedback-log.md) и user PM review
2026-06-28: после Главы 1 игра должна стать менее линейной и давать понятные
варианты "куда пойти, чем заняться, как усилиться". Но обязательный повтор
одного и того же уровня пять раз — плохой паттерн. Если игрок упёрся в сложный
момент, здоровая петля — пойти в другое место, получить новый инструмент, вернуться.

## Гипотеза и success-метрика

Верим, что карта с боковыми маршрутами и подсказками возврата увеличит
ощущение выбора и сохранит честность прогрессии без обязательного фарма. Для
MVP выбран смешанный вариант: маршрут учит конкретной боевой проблеме, а
награда превращает это понимание в инструмент героя или ветки.

Проверим:

- на карте после core hook есть минимум одно осмысленное ответвление, а не
  только линейный следующий узел;
- при поражении/стене игрок понимает 1-2 альтернативных маршрута усиления;
- повтор одного уровня не является mandatory requirement for main path;
- награда бокового маршрута меняет следующий скрипт, билд или боевое решение,
  а не только увеличивает число XP;
- карта ясно показывает основной путь, optional route and comeback target.

## Решение

### 1. Main spine + optional side routes

Сохранить читаемый main path, но добавить боковые узлы:

- main story nodes continue chapter/tutorial progression;
- боковые узлы учат или награждают конкретным инструментом билда;
- боковые узлы могут быть проще или просто другими, а не "тем же фармом с
  меньшим числом";
- completed side route visibly connects back to blocked main node.

### 2. Comeback hints after loss

При поражении или сложной стене post-battle/map hint предлагает:

- "Можно усилиться в Мастерской";
- "Можно пройти боковой узел X";
- "Можно вернуться к этому бою позже".

Hint не блокирует повтор и не заставляет идти только по боковому маршруту.

### 3. Reward identity over grind

Выбранная модель награды: **механика на карте -> инструмент в билде**.

Боковой маршрут должен иметь тему:

- enemy lesson: игрок видит проблему, например щит, лечение, контроль, ожог,
  саммон или риск низкого HP;
- tactical constraint: бой заставляет попробовать другой приоритет, защиту,
  добивание, очищение или удержание фронта;
- comeback purpose: после прохождения игрок понимает, почему этот инструмент
  поможет вернуться к сложному main node.

Награда должна переводить урок в build-инструмент:

- предмет под роль/класс, который решает похожую проблему;
- материал или очко для конкретной ветки героя;
- ★-unlock / новый action/condition, если progression catalog already defines it;
- recruit context только если маршрут действительно раскрывает роль нового героя;
- небольшие XP/Essence как поддержка, а не единственная причина идти в route.

Антипример: боковой узел "просто бой полегче" и награда `+20 XP`. Это снова
читается как фарм, а не как выбор пути.

### 4. First mixed-route candidate

MVP candidate для Главы 2:

```text
Main wall: враги с лечением/затяжной дракой.
Side route: учит быстро выключать лекаря или перебивать sustain.
Reward: предмет/материал для ветки focus-fire / anti-heal / burst window.
Comeback hint: "Если бой затягивается, сходи к <side node>: там можно получить
инструмент против лечения".
Acceptance: после side route игрок меняет приоритет цели или прокачивает ветку,
и это заметно помогает на main wall.
```

### 5. Scope boundary

This is not Expeditions. It is map branching for handcrafted campaign nodes and
near-term Chapter 2/3 structure.

## Feel Contract

**Intended feel.** Игрок не идёт по рельсам, но и не теряется. Если он упёрся,
карта подсказывает честные альтернативы: "пойду туда, стану сильнее/умнее,
вернусь".

**Anti-goals.**

- Не требовать повтор одного и того же уровня N times for progress.
- Не превращать карту в grind checklist.
- Не скрывать main path under optional clutter.
- Не давать side routes that reward only invisible stats.
- Не разрывать тему маршрута и награду: если маршрут учит counter-play против
  лечения, награда не должна быть случайной бронёй без связи с задачей.
- Не ломать Chapter 1 linear hook invariant.

**Tuning surface.**

- Number and placement of side routes.
- Unlock conditions and recommended power hints.
- Тип связи route lesson -> hero/branch reward.
- Сила награды and whether it is item, branch material, ★-unlock or recruit context.
- Loss/comeback copy and map marker intensity.
- Whether branch appears in Chapter 2 or after external hook validation.

**Feel regression scenarios.**

- Player loses to a hard node and sees a clear alternative route without being
  forced.
- Player completes side route, receives a tool connected to the route lesson,
  and map shows return path.
- После бокового маршрута игрок меняет скрипт, ветку или экипировку и понимает,
  почему это поможет в main wall.
- Main path remains understandable if player ignores optional route.
- Replaying same node repeatedly is never required by availability rules.
- Chapter 1 remains linear enough for first hook validation.

**Playtest brief.**

When the player loses or sees two map routes, ask "where would you go next and
why?" Healthy answer names a path/tool, not "I guess I farm this same fight".

## Реализация

- `src/core/levelManager.ts` / level catalog — branching node graph and
  availability.
- World map view-model/UI — main/side/comeback visual states.
- `src/core/postBattleRewards.ts` / next-step policy — hints after loss or side
  reward.
- Progression/Profile save — completed side nodes and unlock state using
  existing world-map persistence.
- Content catalog for side-route lessons and hero/branch-linked rewards.
- E2E map progression and no-mandatory-repeat regressions.

## Архитектурный план

- **Затронутые системы:** Level catalog/session orchestration, World Map
  persistence and presentation, Rewards/Post-Battle next-step policy,
  Progression/Profile, Content Catalog, Text/Copy.
- **Границы:** level catalog owns graph topology and availability; world map UI
  renders graph states; reward pipeline owns reward facts; progression profile
  owns completed/unlocked route state. UI cannot infer route availability from
  DOM or local labels.
- **Новые/общие модули:** this should likely wait for or align with the narrow
  `level-session-orchestration-split`: extract graph/catalog facts before broad
  content branching. If a pure `levelGraph`/`worldMapGraph` module is introduced,
  it must be catalog-only and not own session runtime.
- **Последовательность:** first architecture split for level graph/catalog if
  needed; then one branch vertical slice with a single side node and comeback
  hint; then side reward contract that links route lesson to hero/branch reward;
  then visual states; then broader Chapter 2 content.
- **Параллелить можно:** content design for side nodes and map visual copy can
  run in parallel with hero progression, after graph schema is fixed. Do not
  parallelize code with `levelManager` cleanup in another worktree.
- **Нельзя делать:** no procedural expedition system, no new save key if existing
  world map persistence can represent node state, no mandatory repeat count, no
  Chapter 1 main-path mandatory repeat gate.
- **Tuning/feel guardrails:** optional routes are alternatives and learning
  opportunities, not hidden requirements.
- **Документация:** update `ARCHITECTURE.md` and `decision-log.md` if level graph
  ownership changes. Keep this doc separate from future Expeditions.
- **Архитектурные тесты/guardrails:** unit tests for graph availability and
  no-repeat requirements; E2E story path, side route completion, loss hint and
  comeback marker.

## Тест-кейсы

- [ ] Map shows main path plus at least one optional branch after selected gate.
- [ ] Loss on a hard node suggests Workshop or side route without blocking retry.
- [ ] Side route completion grants a qualitative reward tied to the route lesson
      and marks return path.
- [ ] После side route игрок может назвать, какой скрипт, ветка or item now
      helps with the blocked main node.
- [ ] Main path remains visible if optional branch is ignored.
- [ ] Availability rules never require completing the same level multiple times.
- [ ] Chapter 1 linear flow remains unchanged unless explicitly re-scoped.

## Открытые вопросы

- MVP branching starts in Chapter 2. Chapter 1 linear hook invariant stays
  unchanged unless user explicitly re-scopes it.
- Chosen reward model: mixed route. Боковой маршрут учит боевую проблему, а
  награда связана с героем/веткой/предметом, который помогает решить похожую
  проблему на main path.
