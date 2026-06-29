# Технический бэклог — продукт и фичи

Идеи, фичи и дизайн-доки вне активного спринта. Не трогать без явного решения. Нетехническое (маркетинг, дистрибуция, комьюнити, рост) — в [growth-backlog.md](growth-backlog.md).

Активный спринт — [docs/active-sprint.md](active-sprint.md) · Визуальная доска — `npm run board`

Доставленные фичи живут в [docs/design/reference/](design/reference/) и [docs/completed-phases.md](completed-phases.md), на доске их нет.

---

## Текущий горизонт: вертикальный срез + валидация хука

**Источник истины приоритетов — [launch-plan.md](launch-plan.md)** (решение сессии 2026-06-12). Сначала тугой 30-минутный срез на базе **существующей Главы 1**, валидация хука на ~20 RU-игроках по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» — и **только потом** вложение в контент. 10ч-план глубины отложен (раздел «После валидации» ниже).

Ворота среза: **≥50%** ловят первую авто-победу · **≥30%** доходят до конца Гл.1. Стоп/пивот: массовый отвал **до** редактора → чинить хук, а не строить контент.

### Обновление горизонта 2026-06-20 — Core loop 2.0

После owner dogfooding стало ясно, что локальные улучшения текущих экранов не дадут скачок к «хочу ещё». Перед внешним показом нужен продуктовый слой [Core loop 2.0](design/epics/core-loop-2.md): подготовка прямо на арене, приоритет целей отдельно от действий, короткий post-battle summary и Мастерская быстрых апгрейдов.

Следующие спринты запланированы в [active-sprint.md](active-sprint.md):

| Спринт | Цель | Доки |
|--------|------|------|
| 34 | Приоритет целей вместо цепочек `сменить цель` | [target-priority-and-actions](design/reference/target-priority-and-actions.md) |
| 35 | Подготовка прямо на арене | [arena-battle-prep](design/reference/arena-battle-prep.md) |
| 36 | Награда -> быстрый апгрейд -> следующий бой | [post-battle-summary-redesign](design/reference/post-battle-summary-redesign.md), [workshop-fast-upgrades](design/reference/workshop-fast-upgrades.md) |

Старые доки про разгрузку подготовки, team tactics и Мастерскую 2.0 остаются историей/контекстом, но новые задачи брать из Core loop 2.0: они отражают текущую продуктовую модель после последних плейтестов.

### Технический ускоряющий бэклог — 2026-06-21

Источник: [codebase inventory 2026-06-21](audits/codebase-inventory/2026-06-21.md) + architecture review [Sprint 39](completed-phases.md#спринт-39--единый-ui-компонент-редактора-скриптов). Цель не «навести красоту», а убрать узкие места, которые уже замедляют editor/dogfooding work. Эти спринты идут после закрытия worktree reconciliation и shared editor UI; если внешний dogfooding найдёт P0/P1 продуктовый разрыв, продуктовая правка имеет приоритет.

| Порядок | Спринт | Цель | Почему сейчас | Док/статус |
|---------|--------|------|---------------|------------|
| 39 | Единый UI-компонент редактора скриптов | Один DOM/data contract для priority/rule controls во всех редакторах и flow view | P1 из аудита: четыре реализации одного редактора уже расходятся | [script-editor-shared-ui](design/reference/script-editor-shared-ui.md) — `done` |
| 40 | Flow contract + process guardrails | Вынести shared flow/highlight helper и добавить guard, который не даёт стартовать спринту поверх незакрытых done-worktree | P2 из аудита + текущий процессный блокер повторится снова без машинной проверки | [script-flow-contract-and-worktree-guard](design/backlog/script-flow-contract-and-worktree-guard.md) — `draft` |
| 41 | Level/session orchestration split | Вынести level catalog/preview helpers и первый app-level battle/session coordinator из `levelManager` | `levelManager.ts` — 1662 строки и второй главный bottleneck после редактора; следующий post-battle/dogfooding polish будет снова упираться в него | [level-session-orchestration-split](design/backlog/level-session-orchestration-split.md) — `draft` |
| позже | Skill effect dispatch table | Инкрементально заменить ветвления `activateSkill` на registry/handler table | Нужно перед новыми героями/Гл.3, но рискованно до стабилизации UI и session flow | [battle-skill-dispatch-table](design/backlog/battle-skill-dispatch-table.md) — `draft` |

Недостающие компоненты для ускорения разработки:

- **`src/ui/scriptEditorControls.ts`** — shared builders и контракт `data-*` для editor UI; уже включён в Sprint 39.
- **`src/ui/scriptFlowContract.ts` или секция в shared editor controls** — один источник read-only flow rows/highlight selectors вместо копий в `uiManager` и `nodeEditor`; Sprint 40.
- **Process guard `npm run lint:worktrees` или расширение `lint:process`** — проверяет незакрытые worktree с `done`-работой и явно разрешённые exceptions; Sprint 40.
- **`src/core/levelCatalog.ts` + `src/app/battleFlow.ts`** — отделить static level data/preview от session orchestration и UI entrypoints; Sprint 41.
- **Script editor contract test** — быстрый тест shared builders без полного Playwright-прогона, чтобы грамматика/labels ломались ближе к месту изменения.

### Срез — что уже сделано

Боевая корректность и онбординг-плечо хука отгружены в спринтах 23–25 (живут в [reference/](design/reference/)): читаемость боя, визуализация статусов, раскладка/агро, онбординг «сначала руки», поток сессии, экран подготовки / инвентарь / мастерская.

### Срез — осталось (P1)

Плейтест ([PT 2026-06-14](playtests/2026-06-14-sprint25.md), разобран в [feedback-log](feedback-log.md)) показал: боевой/онбординг-UI отгружен, но **core-петля хука ещё не замкнута** — нет трения ручного боя, поэтому потребность в скриптах не возникает. Сначала — петля, потом инструментовка:

| Задача | Роль | Док |
|--------|------|-----|
| 🔴 **Челлендж Гл.1** | precondition хука: без трения ручного боя нет мотива к автоматизации (F-1); отгружено в спринте 26 | [chapter1-challenge](design/reference/chapter1-challenge.md) |
| **Аналитика воронки** | keystone: без неё метрики ворот непроверяемы; отгружено в спринте 30 | [analytics-funnel](design/reference/analytics-funnel.md) |
| Момент конверсии | явный праздник первой авто-победы = фиксация «ага»; отгружено в спринте 27 | [conversion-moment](design/reference/conversion-moment.md) |
| Кнопка фидбека | «20 игроков скажут, где отвалились»; отгружено в спринте 30 | [feedback-button](design/reference/feedback-button.md) |
| Имя + титульный экран | точка входа и первое впечатление | [title-screen](design/backlog/title-screen.md) |
| **Единый реестр текстов + язык для новичков** | delivered/superseded: pre-show copy gate реализован как Text/Copy domain registry; follow-up после аудита — расширение report/enforce scope | [text-copy-domain-registry](design/reference/text-copy-domain-registry.md), [text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md) |

⚠️ **Открытый риск хука (F-2):** скрипты предлагаются раньше, чем игрок ощутил боль ручного боя → автоматизация кажется навязанной. Завязан на «Челлендж Гл.1»: пейсинг unlock-а двигать вместе с кривой сложности, не отдельно.

**Слайс-смежное (P2), уже отгружено в спринтах 26–28:** [e2e-smoke-chapter1](design/reference/e2e-smoke-chapter1.md) (защищает кор-петлю Гл.1) · [post-battle-flow](design/reference/post-battle-flow.md) (F-3, лишний клик за трофеями) · [skill-copy-cleanup](design/reference/skill-copy-cleanup.md) (F-4 тех-id + F-6 дубль статов).

**Горизонт уточнён (сессия 2026-06-14): сначала dogfooding, потом внешний показ.** Билд «сырой даже для себя» → 26–29 доводят срез до «хорошо для меня» с собственными плейтестами как петлёй фидбека, 30 ставит аналитику+фидбек-кнопку, **внешние ворота (≈20 игроков) переезжают за горизонт 30**. Это сдвигает [analytics-funnel](design/reference/analytics-funnel.md)/[feedback-button](design/reference/feedback-button.md) вниз (инструмент для внешних) и поднимает полировку хаба/мастерской (F-5/F-6/F-7) из ⚪ внутрь окна. План спринтов 26–30 — в [active-sprint.md](active-sprint.md).

**Маркетинг-канал к запуску:** «Шаринг стратегий» (ссылка `#s=`) + экспорт GIF победы — вытащить из «Горизонта» ближе к показу (прямой указ launch-plan): для этого жанра шаринг решений — не фича, а канал роста.

### После валидации — глубина (10ч-план, отложен)

Расконсервируется **только если срез подтвердит хук**. Направление прежнее — «Одиночная глубина → ~10 часов»: 3 рукотворные главы как обучающая спина + Экспедиции как мета-драйвер (заменяют главы 4–6) + Натиск как хвост. Всё ниже — **P3 до валидации**.

| Тема | Доки |
|------|------|
| Глубина редактора | [editor-priority-groups](design/backlog/editor-priority-groups.md) |
| Глава 3 + сквозной баланс | [chapter-3](design/backlog/chapter-3.md) · [balance-pass](design/backlog/balance-pass.md) |
| Боевой джус и лицо меты | [combat-juice](design/backlog/combat-juice.md) · [meta-map-visuals](design/backlog/meta-map-visuals.md) · [art-direction](design/backlog/art-direction.md) |
| Экспедиции (XL, мета-драйвер) | [expeditions](design/backlog/expeditions.md) |
| Глубина прогрессии | [hero-progression-depth](design/active/hero-progression-depth.md) — PM/architect handoff после PT 2026-06-27 |
| QoL / инфра | [advanced-sandbox](design/backlog/advanced-sandbox.md) · [character-art-pass](design/backlog/character-art-pass.md) · [build-code-splitting](design/backlog/build-code-splitting.md) · [endless-mode-progression](design/backlog/endless-mode-progression.md) |
| Архитектурные границы | [layered-domain-boundaries](design/backlog/layered-domain-boundaries.md) |

### Идеи (не слотированы)

- 💡 **Холодный старт сразу в бой с пошаговым гейтом** — новая игра сразу в обучающем бою с пошаговым гейтом ввода. Онбординг «сначала руки» уже отгружен ([reference/onboarding](design/reference/onboarding.md)); это *альтернатива/усиление*, не дополнение. Решение — за пользователем
  → [design/backlog/cold-open-tutorial-battle.md](design/backlog/cold-open-tutorial-battle.md)

> ⚠️ **Рассинхрон:** [active-sprint.md](active-sprint.md) и каталог-секции ниже (UX/баги, Прогрессия) ещё ссылаются на доки, уехавшие в `reference/` после спринтов 23–25. Подчистить при следующей PM-сессии.

---

## UX / баги после прогона 18–22

- **Один клик на вход и выход из боя** ⚠️ UX debt — уменьшить количество модалок при старте/завершении уровня, унифицировать закрытие `Space/Enter`, собрать результат боя в один экран
  → [design/backlog/session-flow-simplification.md](design/backlog/session-flow-simplification.md)
- **Разгрузить экран подготовки** ⚠️ UX debt — оставить перед боем только состав, краткую угрозу и старт; инвентарь/деревья/рекрутов вынести в Мастерскую
  → [design/backlog/preparation-screen-simplification.md](design/backlog/preparation-screen-simplification.md)
- **Сначала ручной бой, потом автоматизация** — заблокировать скрипты в начале игры и открыть автоматизацию как обучающий unlock
  → [design/backlog/manual-first-onboarding.md](design/backlog/manual-first-onboarding.md)
- **Читаемость боя, лога и целей** ⚠️ багфикс — лог по умолчанию развёрнут, цели не перекрывают первого героя, slug-и скиллов заменены русскими названиями
  → [design/backlog/combat-readability.md](design/backlog/combat-readability.md)
- **Раскладка отряда, ряды и агр** ⚠️ багфикс — 4+ персонажа не накладываются, танки стоят в первом ряду, смерть основных героев при живых саммонах считается поражением
  → [design/backlog/party-formation-aggro.md](design/backlog/party-formation-aggro.md)
- **Выделение трофея без конфликта с редкостью** ⚠️ багфикс — выбранный/активный предмет показывается отдельной рамкой, а цвет редкости остаётся semantic rarity channel
  → [design/backlog/reward-rarity-selection-frame.md](design/backlog/reward-rarity-selection-frame.md)
- **Plain-Russian copy audit** ⚠️ UX debt — пройти все player-facing тексты перед RU-показом: убрать `Ростер`/англицизмы/внутренние слова, проверить формы `Лекарь`
  → [design/backlog/plain-russian-copy-audit.md](design/backlog/plain-russian-copy-audit.md)
- **Подсветка области обучения без затемнения цели** ⚠️ багфикс — tutorial overlay должен затемнять фон, но оставлять highlighted target светлым и читаемым
  → [design/backlog/first-automation-overlay-spotlight.md](design/backlog/first-automation-overlay-spotlight.md)
- **Скрипты с первого уровня вместо сложного ручного старта** 🧪 продуктовая гипотеза — выбран путь `manual-lite -> первый приказ`: 1-2 ручных действия становятся примером для готового правила
  → [design/backlog/automation-first-onboarding-pivot.md](design/backlog/automation-first-onboarding-pivot.md)

---

## Редактор скриптов

- **Отдельный экран обучения редактору** — экран из карты с подробными механиками, картинками и примерами: приоритеты целей, независимые правила, запасная атака, причины выбора/отклонения действий. Не ближайший unblock, а справка по запросу после стабилизации хука
  → [design/backlog/script-editor-reference-screen.md](design/backlog/script-editor-reference-screen.md)
- **Приоритетные группы (фазы)** — правила в три фазы (Экстренная / Основная / Завершающая); swim lanes во Flow View, drag & drop между ними. Группировка приоритета, семантика «первое истинное» сохраняется
  → [design/backlog/editor-priority-groups.md](design/backlog/editor-priority-groups.md)

---

## Геймплей и контент

- **Экспедиции** ⭐ мета-драйвер 10ч — освобождение мира, roguelike-забеги из узлов, скрипт-как-билд, реликвии забега, soft-fail с переносом прогрессии. Заменяет линейные главы 4–6
  → [design/backlog/expeditions.md](design/backlog/expeditions.md)
- **Глава 3** — уровни 9–12, связки механик врагов (поджигатель+лекарь, расщепляющийся, зеркальный страж, двухфазный архонт); финал обучающей спины
  → [design/backlog/chapter-3.md](design/backlog/chapter-3.md)
- **Ускорение и пропуск боя** — скорости выше текущего лимита и кнопка `Пропустить бой`, которая сразу симулирует результат
  → [design/backlog/battle-speed-and-skip.md](design/backlog/battle-speed-and-skip.md)
- **Продвинутая песочница** — отдельный экран выбора врагов, отряда, скриптов и быстрых симуляций без прогресса
  → [design/backlog/advanced-sandbox.md](design/backlog/advanced-sandbox.md)
- **Вражеская провокация и обезмолвливание** — enemy-side taunt уже опирается на существующий aggro/taunt baseline, silence проектируется как новый статус: блокирует приёмы, но не базовую атаку
  → [design/backlog/enemy-taunt-and-silence.md](design/backlog/enemy-taunt-and-silence.md)
- **Шаринг стратегий** — ссылка с hash `#s=<lz-string>`; импорт/экспорт; фундамент для async PvP
  → [design/backlog/strategy-sharing.md](design/backlog/strategy-sharing.md)
- **Улучшение Натиска** — чекпоинты/автопропуск ранних волн, награды и риск-награда для repeatable-режима
  → [design/backlog/endless-mode-progression.md](design/backlog/endless-mode-progression.md)

---

## Прогрессия

- **Ветки прокачки до глубины 5** — достроить деревья всех героев до реальных билдовых выборов; пассивные атрибутные эффекты показывать как атрибуты без лишних названий
  → [design/active/hero-progression-depth.md](design/active/hero-progression-depth.md)
- **Приятный инвентарь и экипировка** — карточки предметов, фильтры, иконки, owner badge и сравнение статов
  → [design/backlog/inventory-ui-redesign.md](design/backlog/inventory-ui-redesign.md)
- **Мастерская 2.0** — персонаж на экране, графичное дерево навыков, окно призывов/гача-рекрутов, глоссарий врагов
  → [design/backlog/workshop-ux-upgrade.md](design/backlog/workshop-ux-upgrade.md)
- Костюмы персонажей · Мобильный адаптив · Респек дерева (сброс очков)

---

## Баланс и шлифовка

- **Battle/progression telemetry ledger** — реальные завершённые бои и
  прогрессию сохранять как queryable facts для агентной проверки баланса:
  `BattleSummary -> battle_completed`, progression/script snapshots, затем
  SQLite/report layer
  → [design/active/battle-telemetry-ledger.md](design/active/battle-telemetry-ledger.md)
- **Agent balance review loop** — канонический процесс "claim -> report ->
  recommendation -> regression anchor" для вопросов вроде "Глава 2 слишком
  лёгкая"; агент предлагает scoped fix, но не правит числа без отдельного
  dev-среза
  → [design/active/agent-balance-review-loop.md](design/active/agent-balance-review-loop.md)
- **Сквозной баланс Глав 1–3** — sandbox как инструмент метрик, проход по кривой, регресс-якоря на seed, мелкий UX-полиш + **debug-API `window.__gameDebug` для агентной проверки решаемости/достижимости** (раздел E)
  → [design/backlog/balance-pass.md](design/backlog/balance-pass.md)
- **Регресс-сеть прохода Главы 1 (e2e)** `P2` `dx` — отгружено в спринте 26: e2e расширен от навигации до сквозного прохода Гл.1; без скриншот-диффов
  → [design/reference/e2e-smoke-chapter1.md](design/reference/e2e-smoke-chapter1.md)
- **Code splitting для production build** `P3` `dx/tech-debt` — убрать Vite warning про main chunk >500 kB без ухудшения первого запуска
  → [design/backlog/build-code-splitting.md](design/backlog/build-code-splitting.md)

---

## Графика и визуал

Отдельный трек, чередуется с контентом. Tier 1 — функциональная читаемость (влияет на понятность кор-петли); Tier 2 — идентичность и payoff меты. Рекомендуемый порядок — сверху вниз; `status-visualization` желательно рядом со спринтом 20 (шмот даёт статусы, которые надо видеть).

- **Визуализация статусов** ⭐ Tier 1 — ауры/иконки над персонажами для marked/shield/burn/rallied/regen/stun. Визуальный отладчик скрипта; нужен всем статус-механикам роадмапа
  → [design/backlog/status-visualization.md](design/backlog/status-visualization.md)
- **Боевой джус** — Tier 1 — телеграфы атак врага, импакт (hit-stop/shake), снаряды, VFX скиллов по архетипу
  → [design/backlog/combat-juice.md](design/backlog/combat-juice.md)
- **Звуковая обратная связь** — P3 после стабилизации Core loop 2.0: короткие SFX для удара, лечения, навыка, победы и первой авто-победы; не музыка и не замена визуальной читаемости
  → [design/backlog/audio-feedback-mvp.md](design/backlog/audio-feedback-mvp.md)
- **Лицо меты: карта мира + карта экспедиции** — Tier 2 — регионы захвачен→освобождён, граф узлов забега; payoff глобальной цели
  → [design/backlog/meta-map-visuals.md](design/backlog/meta-map-visuals.md)
- **Арт-дирекция и идентичность** — Tier 2 — титульный экран, единая палитра (`theme.ts`), цельный стиль UI, переходы, логотип
  → [design/backlog/art-direction.md](design/backlog/art-direction.md)
- **Экипировка в визуале** — Tier 3 — overlay-слои на CharacterRenderer (оружие/броня/шлем); тестируется заодно со снаряжением (спринт 20)
  → [design/reference/graphics.md](design/reference/graphics.md)
- **Отрисовать всех персонажей и выделить саммонов** — убрать серые заглушки у врагов/рекрутов, сделать костяного стража заметным
  → [design/backlog/character-art-pass.md](design/backlog/character-art-pass.md)
- Спеки новых героев/врагов Гл.2–3 (через skill `design_character`) · Фоны новых биомов · Web Worker для логики боя

---

## Дистрибуция и упаковка

- **Electron-обёртка для Steam** `P3` — нативная оболочка вокруг существующего web-билда для релиза в Steam. Тот же код, что и в браузере (демо на itch), без форка кодовой базы. **Electron, не Tauri**: бандлит свой Chromium → WebGL/Pixi рендерится одинаково на всех машинах; системный webview Tauri рискует «глючит у каждого десятого». `electron-builder` собирает Win/macOS/Linux. Интеграция Steam (ачивки, облачные сейвы, плейтайм) через `steamworks.js`. Подводные камни: подпись кода (macOS обязательна, Apple Developer $99/год; Windows опц., иначе SmartScreen), Steam Direct $100/игра. Делать только после решения по монетизации
  → модель и обоснование: [growth/backlog/monetization.md](growth/backlog/monetization.md)

---

## Горизонт — эпик «Сообщество и сеть» (отложен)

Большая архитектурная ставка после «одиночной глубины». Строгий порядок ввода — каждый шаг переиспользует предыдущий:

1. **Шаринг стратегий** — клиентский, lz-string-ссылка `#s=…` + код; фундамент сериализации для PvP
   → [design/backlog/strategy-sharing.md](design/backlog/strategy-sharing.md)
2. **Монорепо** — вынести shared-логику (`scriptEngine`/`battleSystem`/ECS) в `packages/shared`; пререквизит серверной симуляции
   → [design/backlog/backend.md](design/backlog/backend.md)
3. **Сервер** — Hono + Drizzle + SQLite; гость + опц. регистрация; облачный save/load
   → [design/backlog/backend.md](design/backlog/backend.md)
4. **Async PvP** — защитная команда-снапшот = `SharedStrategy`, симуляция на сервере shared-кодом, рейтинг
   → [design/backlog/multiplayer.md](design/backlog/multiplayer.md)
5. **Гильдии** — создать/вступить/чат/рейтинг/набеги на босса
   → [design/backlog/multiplayer.md](design/backlog/multiplayer.md)
