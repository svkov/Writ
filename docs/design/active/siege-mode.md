---
priority: P1
epic: campaign-to-sandbox
tags: [gameplay, siege, tactics]
size: XL
status: ready
---

# siege-mode — переиспользуемая осада замка

## Проблема

Захват замка должен стать кульминацией часовой кампании и позднее повторяться
для других крепостей. Обычный бой с большим запасом HP не создаёт ощущения
плана операции и не учит координировать несколько групп.

## Гипотеза и success-метрика

Если осада состоит из коротких связанных фаз с видимыми целями и общей ценой
ошибок, игрок применит освоенные приоритеты, реакции и ролевое разделение как
единый план. Success: большинство побед требует хотя бы одной корректировки
доктрины после разведданных/первой попытки; 80% тестеров могут объяснить, почему
ворота были взяты или осада провалилась.

## Решение

`SiegeDefinition` описывает крепость данными: доступные подходы, цели, фазы,
подкрепления, оборонительные объекты, гарнизон, условия победы/поражения и
награду-захват. `SiegeRunState` хранит текущую попытку. Боевые столкновения
исполняются существующим battle runtime.

MVP стартового замка:

1. **Планирование:** разведданные показывают ворота, стену и две угрозы;
   игрок собирает штурмовую и поддерживающую группы, назначает им цели.
2. **Подход:** удержать сапёров или уничтожить дальнюю позицию до таймера.
3. **Пролом:** прочность ворот — objective, а не персонаж; подкрепления входят
   по событию, доктрина может переключиться на их перехват.
4. **Двор:** обе выжившие группы сходятся против командира гарнизона.
5. **Итог:** потери/ресурсы и выполненные цели образуют `SiegeOutcome`; первая
   сюжетная победа передаёт замок игроку.

Повторные осады используют тот же pipeline, меняя `SiegeDefinition`: несколько
подходов, осадные сооружения, вылазка защитников, погодный модификатор, иной
фиксированный босс.

## Feel Contract

- **Ощущение:** подготовленная операция, где план переживает несколько фаз.
- **Антицели:** один 15-минутный HP-мешок; скрытые скриптовые поражения; RTS с
  постоянным перетаскиванием юнитов; обязательное ожидание таймеров.
- **Tuning surface:** HP objectives, временные окна, состав волн, качество
  разведданных, стоимость поддержки и последствия потерь.
- **Регрессии:** одна универсальная группа лучше разделения; фазы не меняют
  приоритеты; игрок не понимает активную цель; restart требует проходить главу.
- **Плейтест:** дать угрозы без подсказки решения; записать план до запуска,
  изменение после поражения и пересказ причин результата.

## Что не делаем в MVP

- свободную физику разрушения стен;
- ручное управление каждым солдатом;
- отдельные ECS/формулы урона;
- строительство осадного лагеря на глобальной карте.

## Архитектурный план

- **Затронутые системы:** `BattleSession`, existing ECS/`battleSystem`, combat
  objectives/events, squad/doctrine, encounter catalog/composition,
  BattleSummary/telemetry, application result routing и Castle capture port.
- **Границы:** Siege domain владеет `SiegeDefinition`, phase graph,
  `SiegeRunState` и свёрткой `SiegeOutcome`. Battle Runtime исполняет один
  encounter и публикует typed objective/events; session adapter запускает фазы
  и применяет siege policy. Оборонительные цели — objective entities/data, но
  не новые персонажи и не особая формула урона. Castle domain принимает только
  успешный idempotent capture command.
- **Новые/общие модули:** pure Siege definition/state reducer, siege session
  adapter и objective-event adapter; encounter materialization переиспользует
  общий enemy/catalog boundary. UI — projection активной фазы и целей через
  общий application shell, без orchestration state в DOM.
- **Последовательность:** после Sprint 80 зафиксировать squad/doctrine contract;
  затем pure reducer + две fixture definitions; затем objective adapter;
  planning/result projections; только после regression — стартовая осада и
  Castle capture integration.
- **Параллелить можно:** definition fixtures/balance data и UI read-model после
  стабилизации reducer events. Capture integration идёт после готового
  `SiegeOutcome` и strategy-save command.
- **Нельзя делать:** второй ECS/tick/script evaluator; `if (siegeId)` в
  `battleSystem`, `main` или UI; переносить mutable run state между фазами через
  singletons/DOM; начислять story reward через siege adapter.
- **Tuning/feel guardrails:** phase windows, objective HP, waves, intel and
  support costs живут в `SiegeDefinition`; reducer детерминирован входными
  событиями. Restart сохраняет возможность быстро вернуться к planning и не
  переигрывает Главу 4.
- **Документация:** новые Siege modules и event ports добавить в
  `ARCHITECTURE.md`; reusable siege + idempotent capture invariant — в
  decision-log.
- **Архитектурные тесты/guardrails:** reducer transition table; invalid/stale
  event rejection; phase carry-over snapshots; two definitions through one
  adapter; mode policy matrix; capture exactly-once; E2E planning→phases→result
  без raw siege-id branches.

## Тест-кейсы

- [ ] Siege запускается отдельным mode и не начисляет обычные story-награды.
- [ ] Фазы переходят только по явным objective/event условиям.
- [ ] Две группы имеют разные цели и используют общий doctrine contract.
- [ ] Потери и выполненные secondary objectives переходят между фазами.
- [ ] Defeat позволяет поменять состав/доктрину и повторить осаду.
- [ ] Victory создаёт один идемпотентный castle-capture outcome.
- [ ] Вторая тестовая `SiegeDefinition` проходит тем же runtime без ветки по id.
