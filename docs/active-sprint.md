# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

### Sprint 80 — battle-session foundation for campaign and siege

**Статус:** ready for tech-lead. Architecture gate пройден 2026-07-11; новый product direction подтверждён
пользователем 2026-07-11. Master scope:
[campaign-to-castle-sandbox](design/active/campaign-to-castle-sandbox.md),
[siege-mode](design/active/siege-mode.md),
[castle-domain-sandbox](design/active/castle-domain-sandbox.md). Свежая
инвентаризация: [strategy-cycle audit](audits/codebase-inventory/2026-07-11-strategy-cycle.md).

**Цель спринта:** подготовить один расширяемый запуск/завершение боевой сессии и
data-driven authored campaign catalog, не меняя текущую семантику story,
sandbox и endless. Это первый обязательный срез перед контентом Главы 3 и новой
осадой; он не добавляет замковую экономику.

- [ ] Вынести authored level/enemy facts и preview metadata из
      `levelManager` в чистый Campaign/Encounter catalog без изменения id и
      баланса существующих уровней.
- [ ] Ввести discriminated `BattleSession`/mode contract для `story`,
      `sandbox`, `endless` и будущего `siege`: вход, reward policy, persistence
      policy, result route и telemetry mode.
- [ ] Перевести существующие три режима на контракт без второго battle runtime
      и без mode-specific ветвления в UI за пределами адаптера.
- [ ] Добавить чистые contract/regression tests и E2E smoke для story, sandbox,
      endless; `siege` в этом спринте представлен только compile/test fixture,
      не player-facing режимом.
- [ ] Обновить `ARCHITECTURE.md` и decision-log с инвариантами: один ECS,
      `battleSystem` и `scriptEngine`; campaign catalog не владеет mutable world
      state; mode policy не живёт в `main`/UI.

#### Порядок и зависимости

1. Зафиксировать characterization tests текущих mode/result/reward semantics.
2. Вынести catalog facts без изменения поведения.
3. Ввести pure `BattleSession` policy/contract и адаптировать story.
4. Адаптировать sandbox/endless, затем добавить siege fixture.
5. Прогнать unit/build/E2E и только после этого начинать Sprint 81 (Глава 3).

#### Общие файлы

| Поверхность | Почему общая |
|-------------|--------------|
| `src/core/levelManager.ts`, будущий campaign catalog | level facts сейчас смешаны с orchestration |
| `src/main.ts`, application shell | запуск и result routing разных режимов |
| `src/core/endlessModeManager.ts`, `src/ui/sandboxScreen.ts` | существующие mode adapters должны сохранить поведение |
| analytics/battle report | новый mode обязан быть явным и не загрязнять story balance |
| `src/tests/*`, `src/tests/e2e/*` | characterization и mode smoke |

#### Feel Contract

Это архитектурный спринт без нового player-facing ощущения. Guardrail — текущие
story/sandbox/endless проходят визуально и по результатам идентично baseline;
никаких новых экранов, задержек, наград или терминов игроку.

#### Тест-кейсы Sprint 80

- [ ] Existing story victory обновляет карту/ростер и выдаёт те же награды.
- [ ] Sandbox не меняет прогресс и возвращает в прежний маршрут.
- [ ] Endless сохраняет только собственный run/result contract.
- [ ] Каждый mode имеет явные reward/persistence/result/telemetry policies.
- [ ] Неизвестный mode и несовместимый result отклоняются типами/guard.
- [ ] Siege fixture может пройти start → battle → result без знания siege id в
      `battleSystem`, `main` и UI.
- [ ] Unit tests, build и fresh-Vite E2E зелёные.

### Roadmap нового цикла

| Sprint | Результат | Gate |
|--------|-----------|------|
| 80 | Campaign catalog + BattleSession/mode boundary | architecture + regression |
| 81 | Глава 3: три authored боя с комбинированными контрпланами | 12–15 min playtest |
| 82 | Глава 4: командные цели/события и подготовка к осаде | doctrine contract |
| 83 | Стартовая осада: две группы, три фазы, захват замка | reusable siege definition |
| 84 | Castle MVP: группы, разведка, вылазка, стройка, рекрут, крафт | save transition |
| 85 | Seeded-регион + фиксированный второй замок | generator invariants |
| 86 | Армия и повторная осада; реакции мира и economy tuning | end-to-end loop |

Не начинать Sprint 81 до закрытия Sprint 80. Roadmap после Sprint 83
перепроверяется по часовому playtest: если главы 1–4 выходят за 65 минут,
сжимать encounters/tutorial friction, а не переносить обучение в замковую мету.

Последний аудит — [codebase inventory 2026-06-27](audits/codebase-inventory/2026-06-27.md).
Sprint 54-57 Text/Copy package закрыт и переехал в
[completed-phases](completed-phases.md#sprint-54-57--textcopy-domain-registry).
Codebase audit follow-up 58-61 закрыт и убран с рабочей доски:
[completed-phases](completed-phases.md#sprint-58-61--codebase-audit-follow-up-closeout).
58-60 считаются закрытыми по user closeout 2026-06-28; 61 не стартовал как
dev-sprint и свернут в будущий graph/level boundary для новой карты.

Текущий рабочий фокус — Product package vNext ниже: core-loop ready задачи можно
отдавать tech-lead после короткого closeout/revalidate, а прогрессию героев и
новую карту обсуждать как отдельные параллельные product/design tracks.

### Sprint 67 — workshop-attention-badges

**Статус:** done. Design-doc:
[workshop-attention-badges](design/reference/workshop-attention-badges.md).

- [x] Pure attention-state view-model/tests for skill-point counts and
      compatible-equipment counts.
- [x] Roster rail badges/counts per hero.
- [x] Selected hero section badges for `Умения` and `Экипировка`.
- [x] Badge counts update after spending/equipping.
- [x] Post-battle final CTA/reason may say Workshop has actions, without
      deep-linking to a recommended node/item.
- [x] No auto-upgrade, no recommendation, no analyzer/script badge in MVP.
- [x] Player-facing copy through text registry, no raw ids.

#### Тест-кейсы Sprint 67

- [x] Roster hero shows count for unspent очки навыков.
- [x] Roster hero shows item count only for compatible items.
- [x] Selected hero sections show attention badges for `Умения` and
      `Экипировка`.
- [x] Spending/equipping updates counts.
- [x] UI does not auto-select or auto-recommend a specific node/item.
- [x] Post-battle CTA can route to Workshop when there are actions.

Post-merge owner follow-up 2026-06-28 по F-18/F-84/F-92 закрывается отдельным
dev worktree: raw playtest saved, Chapter 1 hero depth parity, late Chapter 2
density pass and Workshop/prep editor parity regression. Подробный closeout —
в [completed-phases](completed-phases.md#post-merge-playtest-follow-up--2026-06-28).

### Sprint 78 — automation-first onboarding pivot

**Статус:** ready for tech-lead. PM выбор подтверждён пользователем 2026-06-30:
следующий продуктовый срез — `manual-lite -> первый приказ/скрипт` плюс
пошаговый guided onboarding: `manual-lite -> first script -> target priority ->
reactive rule`, плюс spotlight/copy polish на том же пути `→редактор`. Не
добавлять enemy mechanics, reward rarity или новый контент в этот спринт: они
относятся к другим моментам core-loop.

- [x] [automation-first-onboarding-pivot](design/reference/automation-first-onboarding-pivot.md):
      свежий профиль начинает L1 с 1-2 простых ручных действий, затем записывает
      это действие как первый настоящий `CharacterScript`; L2 отдельным уровнем
      учит выставлять приоритет `Лекарь` перед `Громила`, по аналогии с текущим
      обучением настройке приёмов. Каждый шаг подсвечивает нужную область,
      ждёт одно действие игрока и визуально подтверждает результат перед
      продолжением.
- [x] [first-automation-overlay-spotlight](design/reference/first-automation-overlay-spotlight.md):
      first script/tutorial overlay оставляет целевую область светлой,
      прокручивает/раскрывает её перед показом и не подсвечивает скрытый UI.
- [x] [plain-russian-copy-audit](design/reference/plain-russian-copy-audit.md):
      player-facing путь title -> map -> prep -> battle -> editor ->
      post-battle -> Workshop не показывает `Ростер`, `skill`, `arbitration`,
      `v3` и другие внутренние/английские термины без объяснения.

#### Порядок и зависимости

1. Сначала `automation-first-onboarding-pivot`: он фиксирует state/template/
   first-auto-win contract, от которого зависят copy и overlay.
2. `first-automation-overlay-spotlight` можно вести после появления стабильного
   tutorial target/state; визуальный слой не должен менять tutorial semantics.
3. L2 priority tutorial делается после L1 first-order state/template path, но
   до L3 heal/reactive tutorial: это отдельный обучающий уровень, not a preset
   button.
4. `plain-russian-copy-audit` можно частично параллелить, но финальный проход
   делается после новых L1/L2/L3 onboarding строк.

#### Общие файлы

| Поверхность | Почему общая |
|-------------|--------------|
| `src/core/roster.ts`, `src/core/scriptLibrary.ts`, `src/core/ruleTemplates.ts`, `src/core/firstAutoWin.ts` | первый приказ, unlock/tutorial state, old-save and first-auto-win accounting |
| `src/core/levelManager.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/uiManager.ts` | first-run L1/L2/L3 orchestration and tutorial surfaces |
| `src/ui/scriptEditorControls.ts`, `src/core/scriptLibrary.ts` | guided priority editor must reuse shared priority controls and canonical script persistence |
| `src/content/texts.ts` | copy for first order, plain-Russian audit and hidden internal terms |
| `src/tests/e2e/*` | fresh-profile onboarding, spotlight and copy smoke can touch the same journey |

#### Тест-кейсы Sprint 78

- [x] Fresh profile: L1 starts without full hotkey legend and teaches one clear
      manual-lite action.
- [x] After 1-2 manual actions, player confirms the first guided order/rule.
- [x] Each guided step highlights the exact area/control and advances only
      after the expected player action plus visible confirmation.
- [x] The rest of L1 can continue through the persisted script rule.
- [x] L1 with manual input does not trigger pure first-auto-win celebration;
      a later qualifying story win without manual input still can.
- [x] L2 is a separate priority tutorial level and guides the player to put
      `Лекарь` before `Громила`, without using a one-click preset.
- [x] L2 verifies priority behavior: attacks target the healer while alive and
      then fall back to the next enemy.
- [x] L3 teaches the first heal/reactive rule without reintroducing
      micromanagement.
- [x] First script tutorial spotlight leaves the target bright and visible on
      desktop and small viewport.
- [x] Player-facing copy on the onboarding path contains no unexplained
      `Ростер`, `skill`, `arbitration`, `v3` or raw ids.

## Вне спринта

- [x] [Штурм Крома](design/reference/krom-siege.md) — ручная наводка катапульт, выбор фланга, три сюжетные сцены, пять боевых арен и музыка осады.
- [x] [Живые земли за Стылым морем](design/reference/north-expedition.md) — рельеф и жизнь северных зон, карта, путевые заметки, поручения, патрули и развитие двора Крома.
- [x] [Стылое море и четыре печати](design/reference/north-campaign.md) — тайники и дозоры Ардена, Ян в бою, погоня, штурм Крома, кузня, четыре рубежа и дракон.
- [x] [Пейзажи Ардена](design/reference/arden-landscape.md) — рельеф четырёх областей, ручей и мосты, живая природа, восемь мест с путевыми заметками Яна.

- [x] [Голоса Ардена](design/reference/arden-voices.md) — озвучка диалогов и сцен, новая реплика Тихона при сдаче маслёнки.

- [x] [Жизнь Ардена в WRIT 3D](design/reference/arden-life.md) — день и ночь, озвучка, свободные дозоры, причал Нелы, лавки Левона и Тихона, скидки за славу, возврат из лагеря, баланс щитов и финал у маяка.

- [x] [Открытый мир Ардена](design/reference/roaming.md) — четыре биома, движение и погоня, история гонца Яна Веля, пять поручений жителей и перенос старых походов.

- [x] [WRIT 3D](design/reference/writ-3d.md) — отдельная версия с общими сценариями и балансом, независимыми сохранениями и советником на подготовке.
- [x] [Быстрые приказы в WRIT 3D](design/reference/quick-orders.md) — карточки умений, выбор цели на арене, настройка условий и отмена правок в подготовке и мастерской.
- [x] [Вулканический пролом в WRIT 3D](design/reference/volcano-floor.md) — убраны оранжевые полосы на арене, лава собрана у скал.
- [x] [Арены и атаки в WRIT 3D](design/reference/arena-motion.md) — проверены все узлы, устранены перекрытия, выпуск снарядов и попадания согласованы с движениями оружия.
- [x] [Условия на карточках приказов](design/reference/order-conditions.md) — настройка нескольких проверок и смена действия в одном месте, управление запасными целями и перенос старых скриптов с отменой.
- [x] [Экипировка в WRIT 3D](design/reference/gear-3d.md) — рисованные значки, краткие свойства, примерка и изменения облика в бою.
- [x] [Граф навыков в WRIT 3D](design/reference/skill-graph.md) — ветви вокруг героя, стоимость пути, предпросмотр бонусов и возвышение.
- [x] [Ритм боя](design/reference/battle-rhythm.md) — подбегание к цели, синхронизация атак и блокировка повторного ввода на время действия в 3D.
- [x] [Звук WRIT 3D](design/reference/score.md) — оригинальные темы лагеря и боя, атаки и попадания, отдельные регуляторы громкости.
- [x] [Ледяной венец](design/reference/frost-crown.md) — третья глава из четырёх боёв, пять новых противников, завершение кампании вместо бесконечного режима.
- [x] [Свободное движение](design/reference/field-movement.md) — бойцы остаются рядом с целью, игрок может направить героя в любую свободную точку арены.
- [x] [Бой на всю арену](design/reference/battle-hud.md) — портреты отряда, приёмы над полем и журнал с разбором приказов по герою.
- [x] [Тактика второй главы](design/reference/chapter-two-tactics.md) — четыре усложнённых боя с проверкой на отрядах из трёх, четырёх, пяти и шести героев.
- [x] [Тексты игры](design/reference/game-copy.md) — вычитка подсказок, реплик и описаний с проверкой реальных эффектов.
- [x] [Знакомство с героями](design/reference/hero-arrivals.md) — пять коротких сцен после побед и при найме, просмотр из мастерской.
- [x] [Позиции и замахи](design/reference/field-orders.md) — таймеры ударов, выход из круга, прерывание, защита Эйтана и атаки со спины в WRIT 3D.
- [x] [Манёвры в редакторе приказов](design/reference/field-orders.md) — шесть готовых правил с настраиваемым союзником и порогом отступления.
- [x] [Грозовой рубеж](design/reference/storm-front.md) — глава IV на карте WRIT 3D с четырьмя боями и финалом у Чёрного маяка.
- [x] [Лук следопыта](design/reference/archer-bow.md) — вертикальные плечи, янтарные вставки и проверка момента выстрела в WRIT 3D.
- [x] [Мастерская и торговец](design/reference/forge-merchant.md) — профиль героя, торговля, примерка вещей, бонусы возвышений и шесть персональных реликвий.
- [x] [Личные испытания и приёмы боссов](design/reference/hero-trials.md) — два поединка на карте, именные награды и связанные атаки противников в главах III и IV.
- [x] [Подготовка к бою](design/reference/arena-briefing.md) — разведка, портреты и состав, приказы и награды на компьютере и телефоне.
- [x] [Живой лагерь](design/reference/living-camp.md) — разговоры со спутниками и Мироном, прямые переходы в лавку, мастерскую и на карту. Свободный бой убран из WRIT 3D.

## Roadmap

Доменная миграция A-K в основном закрыта и стала reference-контекстом:
[domain-migration-roadmap](architecture/domain-migration-roadmap.md) теперь
показывает implemented baseline и remaining debt. Технический пакет после
аудита 2026-06-27 закрыт closeout-ом Sprint 58-61; новые задачи брать из
Product package vNext ниже, а не из старой audit доски.

Следующий продуктовый пакет перед внешним показом должен пройти PM/architect
gate по конкретным ready-докам. Не возвращать старую audit follow-up доску без
нового сигнала: Text/Copy, storage and deprecated prep guardrails сейчас
считаются закрытыми для планирования ближайшего продукта.

### PM prioritization snapshot — post-sprints 58-60 playtest 2026-06-28

**Статус:** PM scope captured, not a dev-ready sprint. Это приоритетный снимок
для следующего продуктового пакета после закрытия или явной паузы audit
follow-up. Не добавлять задачи в текущий спринт без отдельного решения
пользователя.

**Источник:** [PT 2026-06-27 lorwok](playtests/2026-06-27-lorwok.md),
[PT 2026-06-28 owner](playtests/2026-06-28-owner-post-sprints58-60.md) и весь
[feedback-log](feedback-log.md).

#### Порядок проблем

| Приоритет | Пункты | Решение PM |
|-----------|--------|------------|
| P1 | F-89, F-92 + старый кластер F-63/F-72/F-46/F-47 | Сначала закрыть editor surface contract: Workshop не должен открывать/вести `Скрипт` раньше unlock, а настройка скриптов в Workshop и prep должна быть одним embeddable UI/logic contract. Нужен новый active design-doc или reopen существующего shared-editor контекста; статус по умолчанию `needs-architecture`. |
| P1 | F-87, F-86, F-93, F-80, F-57/F-28 | Доверие к автоматизации: target priority должен выбирать ожидаемую цель, marker не должен моргать/дублироваться, analyzer обязан давать рабочий fallback quick-fix. Это важнее нового контента, потому что ломает шаг `→авто-победа`. |
| P1 | F-3, F-43, F-88, F-90, F-54 | Payoff победы: `post-battle-reward-slideshow` остаётся ближайшим готовым UX-slice. Уточнить scope: трофей auto-grant без fake-choice, XP animation медленнее, предмет с картинкой/rarity/ролью и понятный next step. |
| P1 | F-79, F-70, F-91, F-67/F-83/F-81 | First automation/readability: overlay должен показывать реальную видимую область, бой ставится на паузу перед tutorial по паузе/ускорению, player-facing copy не содержит stale hotkeys, `v3 script` и `arbitration`. |
| P2 | F-84, F-1, F-53, F-61, F-27 | Баланс и pacing: Chapter 2 всё ещё слишком лёгкая на full roster, но перед новым broad balance pass надо перепроверить уже доставленные Гл.1/Крепость фиксы и не смешивать с editor-contract работой. |
| P2 | F-85, F-7, F-44, F-18, F-20 | Мастерская/мета как build hub: важна для удержания после хука, но идёт после trust/payoff. `hero-progression-depth` остаётся XL и не должен попадать в тот же пакет с post-battle/editor UI. |
| P3 / отложить | F-82, F-25, F-34, F-35, F-45, F-6, F-17, F-24 | Не блокирует текущую валидацию хука. Копить до пост-валидации или брать как мелкий polish только если попадает в тот же touched surface. |
| Revalidate before reopening | F-8/F-9/F-19/F-22/F-23/F-26/F-33/F-40/F-41/F-42/F-52/F-55/F-56/F-60/F-62/F-66/F-71/F-73/F-74/F-75/F-76/F-77/F-78 | Эти пункты уже имеют reference/done контекст или могли быть затронуты последними спринтами. Перед новой dev-задачей нужен короткий replay/dogfood check; если не воспроизводится, переводить в `проверено`, а не плодить дубли. |

| Док | Приоритет | Зачем |
|-----|-----------|-------|
| [editor-surface-contract](design/reference/editor-surface-contract.md) | P1 | Закрыто в Sprint 63: один embeddable editor contract для Workshop/prep и unlock gate. |
| [post-battle-reward-slideshow](design/reference/post-battle-reward-slideshow.md) | P1 | Delivered in Sprint 66: XP/trophy/summary reward slides and keyboard policy. |
| [combat-target-feedback-and-priority-regression](design/reference/combat-target-feedback-and-priority-regression.md) | P1 | Reopen/follow-up: стабильный marker без двойного выделения и regression на Эйтана `Лекарь -> минимум HP`. |
| [workshop-build-hub-followup](design/reference/workshop-build-hub-followup.md) | P2 | Мастерская как build hub остаётся важной, но `Скрипт`-gate/contract надо отделить от recruit/progression UI. |
| [chapter2-balance-progression-pass](design/reference/chapter2-balance-progression-pass.md) | P2 | Глава 2 должна стать сложнее, но проходимой, с плавной кривой вместо провала напряжения; брать после trust/payoff или отдельным targeted pass. |
| [hero-progression-depth](design/reference/hero-progression-depth.md) | P2 | Закрыто в Sprint 72: depth-5 ветки и post-capstone Essence sink. |
| [automation-first-onboarding-pivot](design/reference/automation-first-onboarding-pivot.md) | P1 | Новый подтверждённый pivot: ручной старт стал слишком сложным, поэтому L1 переводит игрока от `manual-lite` к первому настоящему приказу/скрипту. |

**Рекомендуемая резка после архитектора:** сначала P1 editor-contract + trust
pair (`editor surface contract` + `combat-target-feedback`), затем
`post-battle` payoff, затем targeted Chapter 2 balance. Workshop build hub и
`hero-progression-depth` не смешивать с post-battle/editor UI: это другой
progression/storage/script unlock scope.

### Product package vNext — семь направлений после game-feel baseline

**Статус:** PM scope сформирован 2026-06-28. Не запускать dev до architect gate
по задачам `needs-architecture`. User signal: Sprint 58-60, вероятно, уже
реализованы; перед сменой текущего dev-пакета нужен короткий closeout/revalidate,
а не новый design-scope по ним.

**Цель пакета:** усилить core loop `бой -> скрипт работает -> награда ->
осмысленное усиление -> следующий бой`, не смешивая кодовые зоны, которые можно
вести параллельно: core сценарии, прогрессия персонажей и карта.

#### Направления и design-docs

| # | Направление | Док | Статус PM |
|---|-------------|-----|-----------|
| 1 | Editor surface contract | [editor-surface-contract](design/reference/editor-surface-contract.md) | `done` в Sprint 63 |
| 2 | Battle flow/readability | [battle-flow-readability-followup](design/reference/battle-flow-readability-followup.md) | `done` в Sprint 64 |
| 3 | Post-battle reward slideshow | [post-battle-reward-slideshow](design/reference/post-battle-reward-slideshow.md) | `done` |
| 4 | Manual control role after automation | [manual-control-role-after-automation](design/reference/manual-control-role-after-automation.md) | `done` в Sprint 65 |
| 5 | Workshop attention badges | [workshop-attention-badges](design/reference/workshop-attention-badges.md) | `done` |
| 6 | Hero progression depth | [hero-progression-depth](design/reference/hero-progression-depth.md) | `done` in Sprint 72: depth-5 catalog/runtime and branch ascension sink |
| 7 | Map branching/comeback routes | [map-branching-comeback-routes](design/reference/map-branching-comeback-routes.md) + [map-side-route-content-comeback-regression](design/reference/map-side-route-content-comeback-regression.md) | Sprint 73 and Sprint 74 follow-up delivered |

#### Рекомендуемое количество спринтов

| Track | Спринт | Scope | Можно параллелить |
|-------|--------|-------|-------------------|
| Core | 63 | `editor-surface-contract`: Workshop/prep one editor surface and pre-unlock locked tab | закрыт; reference-контекст для 64/67 |
| Core | 64 | `battle-flow-readability-followup`: flow/log split, stable flow panel, one marker, pause speed tutorial | закрыт; reference-контекст для battle readability/manual-control follow-ups |
| Core | 65 | `manual-control-role-after-automation`: ручной перехват/проверка действия, учёт первой авто-победы | закрыт; reference-контекст для battle/manual follow-ups |
| Core | 66 | `post-battle-reward-slideshow`: XP/trophy/summary slides and keyboard policy | можно параллельно с 63/64, если result flow files are isolated |
| Core | 67 | `workshop-attention-badges`: roster/section actionable counts and post-battle Workshop reason | закрыт; reference-контекст для Workshop/post-battle attention follow-ups |
| Progression | 68 | Progression Catalog Sprint: exact node ids/costs/grants/copy/migration for all heroes, no code | закрыто в [hero-progression-depth](design/reference/hero-progression-depth.md#catalog-complete-gate--sprint-68) |
| Progression | 69 | Progression architecture + one hero vertical slice | закрыто: schema/migration + Лира vertical slice; см. [completed-phases](completed-phases.md#sprint-69--progression-architecture--lyra-vertical-slice) |
| Progression | 70 | Chapter 2 heroes depth-5 data slice: Зара/Кайос/Грим | закрыто; reference data inside hero-progression-depth |
| Progression | 71 | Chapter 1 hero parity + balance polish | закрыто post-merge follow-up 2026-06-28 |
| Progression | 72 | Branch ascension/Essence sink | закрыто; Progression/Profile branch ascension state and Workshop sink |
| Map | 73 | Map graph architecture + one optional branch vertical slice | закрыто; reference-контекст для Sprint 74 |
| Map | 74 | [Side-route content, comeback hints and no-grind regression](design/reference/map-side-route-content-comeback-regression.md) | закрыто; reference-контекст для future map/content tuning |

**Итого после закрытого 62-closeout:** 5 core-loop dev sprints + 5
progression/map development sprints + 1 no-code progression catalog sprint. Календарно
сокращается за счёт параллельной продуктовой проработки progression/map во
время core-loop dev, но кодовые worktrees должны быть разделены.

### Analytics/balance insight package — после закрытого progression track

**Статус:** architect gate пройден 2026-06-28, dev-ready после явного решения
пользователя стартовать этот пакет. Не запускать из Sprint 72 closeout:
телеметрия читает progression facts, но не меняет деревья, баланс или
сохранения.

**Цель пакета:** связать качественный сигнал игрока с реальными сессионными
данными. Пример: пользователь говорит "во второй части враги недостаточно
сложные" → агент читает battle/progression telemetry, проверяет winrate /
duration / HP / auto-win pressure and proposes a scoped balance follow-up with
regression anchors.

| Track | Спринт | Scope | Можно параллелить |
|-------|--------|-------|-------------------|
| Analytics | 75 | [battle-telemetry-ledger](design/reference/battle-telemetry-ledger.md): `BattleSummary -> battle_completed`, compact progression/script snapshots, receiver accepts typed facts | закрыто; capture contract/reference for Sprint 76 |
| Analytics | 76 | [battle-telemetry-ledger](design/reference/battle-telemetry-ledger.md) storage/report slice: direct NDJSON report, `server/battle-report.mjs`, Chapter/level metrics | закрыто; report contract/reference for Sprint 77 |
| Analytics | 77 | [agent-balance-review-loop](design/reference/agent-balance-review-loop.md): canonical report workflow, interpretation rules, balance-pass integration and agent handoff template | закрыто; balance claims now use report-backed agent handoff |

**Порядок:** 75 before 76 before 77. Сначала факты, потом queryable store,
потом агентный процесс. Не начинать balance number changes inside this package:
numeric fixes remain separate balance/content sprints driven by the reports.

#### Параллельные границы

- **Прогрессия персонажей:** Sprint 68 catalog-complete and architect gate
  закрыты для `hero-progression-depth`; код можно стартовать только как Sprint 69
  schema/migration + one-hero vertical slice. Broad hero data entry waits for
  that slice because `skillTree`, ScriptEngine unlocks, battle skills and save
  migration share ownership.
- **Расширение карты:** можно проектировать content/reward routes параллельно,
  но code slice лучше запускать после выбранного `levelManager` boundary или
  вместе с narrow graph/catalog extraction. Не смешивать with result/session
  orchestration.
- **Связь карты и прогрессии:** выбран смешанный вариант. Боковой маршрут учит
  боевую проблему, а награда связана с героем/веткой/предметом, который помогает
  решить похожую проблему на main path. Это обсуждать и каталогизировать
  параллельно, но кодовать только после graph/catalog and progression catalog
  gates.
- **Core сценарии:** `editor`, `battle flow`, `manual`, `post-battle`,
  `workshop badges` дают самый быстрый путь к RU hook validation. Они должны
  идти раньше broad Chapter 2 balance/content expansion.

#### Handoff gates

- `editor-surface-contract` закрыт в Sprint 63 and remains reference context.
  `battle-flow-readability-followup` закрыт в Sprint 64; `post-battle-reward-slideshow`
  закрыт в Sprint 66.
- `manual-control-role-after-automation` закрыт в Sprint 65: scripts остаются
  default после unlock, ручной перехват работает через паузу на одно действие,
  first-auto-win не засчитывает бои с manual input.
  `workshop-attention-badges` закрыт в Sprint 67: Workshop показывает
  neutral attention counts без deep-link recommendation.
- `hero-progression-depth` закрыт в Sprint 72: Sprint 68 catalog-complete,
  Sprint 69 architecture + Лира vertical slice, Sprint 70 Зара/Кайос/Грим data
  slice, Sprint 71 post-merge Chapter 1 parity and Sprint 72 branch ascension
  sink. Manual/product risk remains in subjective branch attractiveness and
  future runtime tuning, not in missing architecture/catalog.
- `map-branching-comeback-routes` delivered Sprint 73 graph/catalog split + one
  optional branch vertical slice. Sprint 74 delivered
  [map-side-route-content-comeback-regression](design/reference/map-side-route-content-comeback-regression.md):
  one more Chapter 2 side route, clearer comeback hints and no-grind
  regression. Runtime progression rewards from side routes remain blocked until
  the progression catalog/runtime gate is merged.
- `battle-telemetry-ledger` closed in Sprint 75/76: completed battles now emit
  compact `battle_completed` facts from `BattleSummary` plus owner snapshots,
  and `server/battle-report.mjs` is the canonical read-only report over the
  append-only NDJSON store.
- `agent-balance-review-loop` closed in Sprint 77: balance questions now use the
  report-backed `agent-workflow` template and route recommendations to
  `balance-pass` or targeted chapter docs instead of autonomous number edits.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Text/Copy follow-up** — registry уже реализован; перед широким RU-показом
  нужно пройти Sprint 58 triage/enforce expansion + id leakage pass и не
  принимать `lint:texts` за доказательство полного покрытия всех player-facing
  strings.
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
