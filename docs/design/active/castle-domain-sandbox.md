---
priority: P1
epic: campaign-to-sandbox
tags: [strategy, sandbox, progression, world]
size: XL
status: ready
---

# castle-domain-sandbox — стратегическая песочница после захвата замка

## Проблема

После часового обучения игроку нужен слой, где тактика имеет долгосрочные
последствия. Старые «Экспедиции» описывают один roguelike-забег и явно исключают
гарнизоны/территории. Новый замысел требует обратного: постоянный мир, несколько
отрядов, владение территориями и экономически развиваемые замки.

## Гипотеза и success-метрика

Если замок превращает боевые скрипты в доктрины автономных групп, а мир
понятно реагирует на их действия, игрок будет чередовать планирование,
наблюдение и перенастройку вместо линейного потребления уровней. Success для
MVP: за первые 20 минут игрок создаёт две разные группы, проводит разведку,
делает осмысленную вылазку, запускает улучшение и может объяснить одно изменение
мира как следствие своего решения.

## Кор-механики

### Группы, исследования и вылазки

- Группа = имя, состав, роли, экипировка, doctrine id, местоположение, статус.
- Приказ задаёт цель, подход, допустимый риск и условие отхода.
- Разведка постепенно открывает тип территории, угрозу, ресурсы и надёжность
  сведений; неизвестность показывается явно, а не скрывается за точным числом.
- Вылазка проходит как короткая цепочка событий/боёв; игрок видит журнал
  этапов, прогноз до старта и итог с причинами успеха/потерь.
- Операции в MVP разрешаются игровыми шагами после действия игрока, без
  real-time ожидания и офлайн-таймеров.

### Замок и экономика

Первый замок имеет четыре ветки, каждая открывает действие, а не только бонус:

| Ветка | Пример построек | Новое действие |
|------|------------------|----------------|
| Штаб | карта, разведцентр | больше сведений, параллельные приказы |
| Казармы | плац, учебный двор | рекрутинг, обучение, размер группы |
| Мастерские | кузница, арсенал | крафт, улучшение и ремонт экипировки |
| Хозяйство | склад, рынок | доход, обмен и снабжение операций |

Экономика MVP: три читаемых ресурса — припасы (операции), материалы (стройка и
крафт), влияние (рекрутинг и контроль). Новые ресурсы добавляются только если
создают новый тип решения.

### Реакция мира

`WorldEvent` всегда содержит причину, изменение и последствия. Лента объясняет
связь: «вы сняли гарнизон с брода → разбойники перекрыли торговый путь», а не
показывает случайный текст. Фракции MVP имеют отношение и уровень угрозы;
полноценная дипломатия отложена.

### Рекрутинг, прокачка и экипировка

- Рекруты приходят из освобождённых поселений/событий и имеют роль + одну
  тактическую особенность; именованные герои остаются редкими.
- Существующая прокачка, `CharacterScript` и equipment catalog сохраняются.
- Крафт в MVP улучшает/модифицирует существующий предмет по рецепту; не создаёт
  отдельную сетку инвентаря.
- Травмы/усталость могут временно менять доступность героя, но пермадэта нет.

### Территории, армии и замки

- Территория — узел seeded-графа с владельцем, связями, типом, ресурсом,
  угрозой и локальным модификатором.
- Захват обычной территории — операция группы; захват замка — `siege-mode`.
- Армия = несколько групп + снабжение + siege support; в бою группы остаются
  самостоятельными тактическими единицами.
- Замок хранит гарнизон, здания, очередь одного улучшения и зону контроля.

## Seeded-мир с фиксированными якорями

`WorldTemplate` задаёт фиксированные замки/боссов и диапазоны дистанции между
ними. `WorldGenerator(seed, template)` создаёт связный граф, гарантирует путь к
каждому якорю, размещает территории по бюджетам региона и возвращает
валидируемый `GeneratedWorld`. Сохранение хранит seed + версию генератора +
снимок изменённого мира; обновление генератора не перестраивает текущий save.

## Feel Contract

- **Ощущение:** живой штаб: решил → отправил → наблюдаешь понятный ход операции
  → мир отвечает → корректируешь доктрины и инфраструктуру.
- **Антицели:** spreadsheet ради spreadsheet; idle waiting; одинаковые группы;
  непрозрачный автобой; случайные наказания без читаемой причины.
- **Tuning surface:** стоимость/доход зданий, бюджеты генерации, длительность в
  шагах, риск, качество разведки, частота реакций и сила гарнизонов.
- **Регрессии:** доминирует один ресурс/билд; разведка не меняет решение;
  оптимально всегда отправлять всех; мир реагирует несвязанными событиями.
- **Плейтест:** первые 20 минут после захвата без инструкции решения; фиксировать
  разные группы, прогноз/факт вылазки, понятность ленты и первый план развития.

## MVP вертикального среза

- один стартовый замок и одна ветка улучшения каждого типа;
- 6–8 generated territories, один фиксированный вражеский замок;
- две одновременные группы, разведка и один тип вылазки;
- один пул рекрутов, один рецепт улучшения предмета;
- три причинных world events;
- одна сборка армии и осада второго замка тем же siege runtime.

## Что не делаем в MVP

- real-time/offline timers, multiplayer, торговые караваны на карте;
- глубокую дипломатию, наследование/династии, пермадэт;
- свободное строительство на тайловой сетке;
- второй combat runtime или отдельную модель персонажей.

## Архитектурный план

- **Затронутые системы:** separate Castle, Operations, World and Economy
  domains; canonical Progression/Profile roster/equipment/scripts; Persistence;
  application shell; UI projections; Siege session port и analytics ledger.
- **Границы:** Castle владеет buildings, resource ledger, one-slot queue,
  recruit/craft services and castle facts. World владеет territory graph,
  ownership/threat and causal domain-event ledger. Operations владеет squad
  assignment/progress/seeded resolution. `SquadDefinition` хранит только hero
  ids и doctrine/script references; сами герои, предметы и scripts остаются у
  существующих owners. UI/Workshop вызывают commands и читают projections, но
  не мутируют несколько singleton-ов транзакцией.
- **Новые/общие модули:** versioned `StrategySave` aggregate/repository;
  Castle/Economy command reducers; Squad/Operation model; WorldTemplate + pure
  seeded generator + mutable WorldState; append-only causal DomainEvent ledger
  и read-model projections. Capture bootstrap создаёт aggregate exactly once.
- **Последовательность:** schema + capture migration → squad invariants →
  resource/building ledger → operation reducer/intel → recruit/craft ports →
  causal event projections → generator/versioning → army composition and
  repeated siege. Sprint 84 не ждёт генератор: он работает на fixed tiny world
  fixture с тем же WorldState contract.
- **Параллелить можно:** Economy pure reducers, operation resolution и UI
  projections после фиксации `StrategySave`/command/event schemas; generator
  можно вести параллельно Castle UI только после фиксации World ports.
- **Нельзя делать:** добавлять castle/world поля в campaign `WorldMapManager`;
  превращать `roster.ts`/Workshop в castle aggregate; копировать inventory,
  characters or scripts в squads; использовать wall-clock/offline timers;
  генерировать без явного seed/version; показывать world reaction без causal
  event id/source action.
- **Tuning/feel guardrails:** costs, yields, step durations, risk/intel quality,
  generator budgets and garrison strength — catalog/config data. Operations
  продвигаются дискретными player-visible steps; forecast и outcome читаются из
  одного snapshot/seed contract, без скрытой UI-рандомизации.
- **Документация:** после появления модулей расширить `ARCHITECTURE.md` owner
  map и persistence keys/migrations; strategy-save, ownership and causal-event
  invariants зафиксировать в decision-log.
- **Архитектурные тесты/guardrails:** command/reducer tables; non-negative and
  atomic resource ledger; exclusive hero assignment; deterministic operation;
  item/recruit identity preservation; causal event references; generator
  determinism/connectivity/anchors; save version pinning and migration;
  second-castle route through the same siege adapter.

## Тест-кейсы

- [ ] Castle capture создаёт валидный domain state ровно один раз.
- [ ] Группа не может одновременно находиться в двух операциях.
- [ ] Разведка меняет доступные сведения и прогноз вылазки.
- [ ] Результат вылазки детерминирован seed + snapshot входного состояния.
- [ ] Строительство атомарно списывает ресурсы и открывает действие/эффект.
- [ ] Рекрут использует общий roster/equipment/script contract.
- [ ] World event содержит ссылку на породившее его действие/изменение.
- [ ] Generated world связен, достижим и сохраняет фиксированные якоря.
- [ ] Save хранит generator version и не меняется после обновления алгоритма.
- [ ] Армия собирается из групп, а замок запускает общий siege runtime.
