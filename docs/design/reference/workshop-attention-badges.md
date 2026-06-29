---
priority: P1
epic: core-loop-2
tags: [ui, workshop, progression]
size: M
status: done
---

# workshop-attention-badges — Мастерская показывает доступные действия без автоперехода

## Проблема

Сигналы [F-32](../../feedback-log.md), [F-43](../../feedback-log.md),
[F-44](../../feedback-log.md), [F-54](../../feedback-log.md) и user PM review
2026-06-28: после боя игроку нужно понимать, где он может усилиться, но
автоматический переход/подсветка "лучшего" решения спорны. Плейтесты делятся:
часть игроков не думает, что прокачивать, часть хочет самостоятельно выбирать
билд.

Нужен middle ground: Мастерская и post-battle CTA показывают **что требует
внимания**, но не решают за игрока.

## Гипотеза и success-метрика

Верим, что attention badges/counts помогут игроку не потерять доступные очки,
предметы и действия, сохранив авторство выбора билда.

Проверим:

- игрок после победы понимает, что у конкретных героев есть очки навыков или
  предметы, которые можно надеть;
- roster rail показывает counts per hero without recommending a build;
- экран героя подсвечивает разделы, где есть действие;
- UI не автопрыгает на "лучший" предмет/узел и не блокирует альтернативы;
- после использования очка/item badge исчезает.

## Решение

### 1. Badges in roster rail

У каждого героя в roster rail показываются компактные счётчики:

- нераспределённые очки навыков;
- количество предметов, которые этот герой может надеть;
- optional: новый доступный script/action после unlock, если это уже выражено
  в shared action contract.

Badge не говорит "качай Свет" или "надень меч". Он говорит "есть действие".

### 2. Badges on hero sections

На экране выбранного героя разделы получают attention state:

- `Умения` — есть очки навыков или новые доступные узлы;
- `Экипировка` — есть подходящие предметы;
- `Скрипт` — без badge в MVP; hint "новый навык не используется в правилах"
  остаётся analyzer/editor follow-up, чтобы не расширять этот scope в
  Automation;
- `Герой` — no badge unless new action/role info unlocked.

### 3. Post-battle next step

Финальный reward slide and map/workshop entry могут сказать "В мастерской есть
действия" и вести в Workshop. Они не deep-link-ят к выбранному узлу/предмету,
пока отдельное пользовательское решение не выбрало guided mode.

## Feel Contract

**Intended feel.** Игрок чувствует, что игра не теряет его прогресс: "у меня
есть чем заняться". При этом выбор билда остаётся его решением.

**Anti-goals.**

- Не автопрыгать к конкретному предмету/узлу как "лучшему выбору".
- Не подсвечивать recommended branch as required path.
- Не показывать false-positive badges for unusable items.
- Не превращать roster rail в шум из одинаковых красных точек.
- Не использовать в интерфейсе английский жаргон вроде `skill`, `payoff`,
  `APM`.

**Tuning surface.**

- Badge shapes/count thresholds and section ordering.
- Какие действия создают badge: очко навыка, предмет, который можно надеть,
  новое действие без analyzer-проверки правил.
- Post-battle CTA copy.
- Clear/read policy after viewing vs after acting.

**Feel regression scenarios.**

- Герой с 2 очками навыков показывает счётчик в roster и `Умения`.
- Герой с одним подходящим предметом показывает счётчик в roster and
  `Экипировка`.
- Неподходящий предмет не создаёт badge для героя.
- Потраченное очко/надетый предмет убирает или уменьшает badge.
- Игрок может выбрать любой доступный узел/предмет; auto-selection не происходит.

**Playtest brief.**

После победы спросить: "кого можно улучшить и как ты это понял?" Потом: "игра
выбрала билд за тебя?" Целевой ответ: "я вижу доступные действия, но выбираю
сам".

## Реализация

- `src/core/roster.ts` / `src/core/skillTree.ts` — existing points and
  unlockability facts.
- Inventory/equipment view-model — counts of compatible items per hero.
- `src/ui/workshopScreen.ts` — roster rail badges and section badges.
- `src/core/postBattleRewards.ts` / `src/ui/postBattleOverlay.ts` — next-step
  action summary if using reward slide CTA.
- Text/Copy registry for badge labels/tooltips.
- E2E Workshop/post-battle regression.

## Архитектурный план

- **Затронутые системы:** Progression/Profile, SkillTree, Equipment/Inventory,
  Workshop presentation, Rewards/Post-Battle next-step view-model, Text/Copy.
- **Границы:** Progression/Equipment own actionable facts; Workshop renders
  counts. UI must not recalculate unlockability or item compatibility locally.
  Recommended node remains hint only and cannot become badge source unless
  backed by `canUnlock`.
- **Новые/общие модули:** prefer a pure `getWorkshopAttentionState(profile,
  inventory)` helper near progression/workshop view-models if current code lacks
  one. It returns counts/reasons; it does not choose best item/node.
- **Последовательность:** define attention-state view-model/tests; render roster
  counts; render section badges; wire post-battle CTA summary; clear/decrement
  on actions; E2E.
- **Параллелить можно:** visual badge rendering and post-battle copy after
  view-model contract is fixed.
- **Нельзя делать:** no auto-upgrade, no recommended forced path, no new economy
  rules, no item stat comparison logic unless already available, no analyzer
  scope for "unused skill" in this MVP.
- **Tuning/feel guardrails:** badge means "available action", never "correct
  answer".
- **Документация:** update `ARCHITECTURE.md` if a new attention view-model module
  is added; after delivery move to reference with outcome.
- **Архитектурные тесты/guardrails:** unit tests for attention-state counts,
  compatibility filtering and badge clearing; E2E for roster + selected hero
  sections.

## Тест-кейсы

- [x] Roster hero shows count for unspent очки навыков.
- [x] Roster hero shows item count only for compatible items.
- [x] Selected hero sections show attention badges for `Умения` and
      `Экипировка`.
- [x] Spending/equipping updates counts.
- [x] UI does not auto-select or auto-recommend a specific node/item.
- [x] Post-battle CTA can route to Workshop when there are actions.

## Открытые вопросы

- Нужно ли показывать общий badge на кнопке `Мастерская` на карте?
- Hint "новый навык не используется в скрипте" не входит в MVP и ждёт
  отдельного analyzer/editor follow-up.

## Исход

Сработало для MVP: добавлен pure `workshopAttention` view-model, Workshop
рендерит per-hero/per-section counts, post-battle CTA говорит про доступные
действия в Мастерской без deep-link к герою, узлу или предмету. Success-метрика
по понятности выбора требует ручного playtest по brief.
