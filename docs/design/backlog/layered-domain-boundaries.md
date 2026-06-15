---
priority: P3
epic: game-feel
tags: [dx, architecture, tech-debt]
size: M
status: draft
---

# layered-domain-boundaries — Явные границы доменной логики

## Контекст

Проект уже разделён по назначению:

- `src/core/` — ECS, бой, скрипты, ростер, прогрессия, награды.
- `src/ui/` — DOM-экраны и панели.
- `src/render/` — Pixi-отрисовка.
- `src/analytics/` — трекинг и funnel-события.
- `src/main.ts` — сборка приложения, game loop и wiring.

Это рабочая архитектура для текущего размера игры. Проблема не в отсутствии слоёв, а в том, что границы местами протекают: `core` иногда импортирует UI, render-adjacent типы, analytics и browser-side effects напрямую. Пока это ускоряет разработку, но дальше будет мешать тестам, сохранениям, серверной симуляции и будущему шарингу/PvP.

## Цель

Постепенно прийти к правилу:

> `core/domain` сообщает факты и считает результат; `app/runtime` координирует сценарии; `ui/render/analytics/infra` выполняют побочные эффекты.

Это не задача на большой одномоментный рефакторинг. Внедрять только рядом с фичами, которые уже трогают соответствующую область.

## Целевая схема

```text
src/
  shared/
    types, config, utils

  core/                  # domain
    ecs, components
    battle rules
    script evaluation
    roster math
    rewards
    world-map rules

  app/
    use-cases / coordinators
    startLevel, finishBattle, resetProfile, unlockAutomation
    subscriptions to domain events

  infra/
    localStorage repositories
    feedback / analytics transport
    future server API adapters

  ui/
    DOM screens, panels, editor

  render/
    Pixi scene, character rendering, VFX

  runtime/
    game loop, input binding, time scale, Pixi ticker glue

  main.ts
    composition root: creates dependencies and wires callbacks
```

Названия папок можно вводить только когда появляется реальный код для них. Не нужно переименовывать `core` в `domain` ради схемы.

## Правила для новых изменений

### 1. Не добавлять новые импорты из `core` в `ui`, `render`, `analytics`

Нормальный поток:

```text
core emits event/result -> app/main handles it -> ui/render/analytics react
```

Допустимый быстрый путь для существующего кода — оставить как есть, если фича не трогает этот участок. Новые зависимости лучше делать через callbacks, events или маленький coordinator в `app/`.

### 2. Side effects прятать за ports/adapters

Когда код работает с `localStorage`, `fetch`, `sendBeacon`, временем, случайностью или сервером, у него должен быть понятный адаптер.

Примеры будущих интерфейсов:

```ts
interface WorldStateRepository {
  load(): WorldState | null;
  save(state: WorldState): void;
  clear(): void;
}

interface FeedbackClient {
  sendEvent(payload: AnalyticsEvent): Promise<void>;
  sendFeedback(payload: FeedbackPayload): Promise<void>;
}
```

Сначала можно сделать browser-реализацию поверх текущего `localStorage`/`fetch`, без смены формата данных.

### 3. `main.ts` остаётся composition root

`main.ts` может знать обо всех слоях и соединять их. Это нормально. Плохим сигналом будет не большой `main.ts` сам по себе, а когда доменная логика начинает жить только в callbacks внутри `main.ts`.

### 4. `levelManager` разгружать постепенно

`levelManager` сейчас одновременно:

- хранит определения уровней;
- материализует бой в ECS;
- управляет исходами боя;
- трогает ростер/карту/награды;
- запускает UI post-battle/replay/endless screens;
- отправляет funnel-события.

При ближайших правках выносить по одному направлению:

- post-battle orchestration -> `app/battleFlow.ts`;
- persistence -> `infra/*Repository.ts`;
- analytics reactions -> subscriber в `app/` или `main.ts`;
- чистые расчёты наград оставлять в `core/`.

### 5. Providers без DI-фреймворка

Не вводить тяжёлый dependency injection. Если нужен слой providers, пусть это будут простые фабрики:

```ts
createBrowserRepositories()
createAnalyticsClients()
createGameRuntime()
```

## Когда это делать

Хорошие моменты для внедрения:

- сохранение прогресса карты и ростера;
- серверный приём `/e` и `/feedback`;
- шаринг стратегий;
- подготовка к серверной симуляции/монорепо;
- крупные изменения `levelManager`;
- тестирование чистой логики, которая сейчас завязана на DOM/browser API.

Не делать во время:

- срочных UX-багфиксов;
- балансных правок;
- мелкого полиша перед плейтестом;
- задач, где рефакторинг увеличивает риск внешнего показа.

## Антицели

- Не превращать проект в enterprise-слоёный шаблон.
- Не переносить файлы пачкой без продуктовой причины.
- Не вводить абстракцию, если есть только одна реализация и она не мешает тестам.
- Не ломать текущий ECS-подход: доменная граница должна оборачивать ECS, а не заменять его.

## Первый безопасный шаг

Для спринта 31 самый полезный старт — persistence ports:

- `WorldStateRepository` для прогресса карты.
- `RosterRepository` или тонкая обёртка над текущим сохранением ростера.
- единый reset flow: новая игра очищает оба состояния через app-level сценарий.

Это даст архитектурную пользу прямо в текущей задаче и не потребует большой перестройки.

## Тест-кейсы для будущего рефакторинга

- [ ] Новые чистые модули в `core/` не импортируют `../ui`, `../render`, `../analytics`.
- [ ] Persistence можно протестировать через fake repository без `localStorage`.
- [ ] Reset profile очищает ростер и карту через один app-level сценарий.
- [ ] Существующие `npm test` и relevant e2e проходят без изменения поведения игрока.
