---
priority: P2
epic: core-loop-2
tags: [progression]
size: XL
status: done
---

# hero-progression-depth — Ветки прокачки до глубины 5

Глава 2 ввела Зару/Кайоса/Грима с **усечёнными** деревьями (2 ветки × 2 уровня + 1 ★ — явно помечено как MVP в [chapter-2.md](../reference/chapter-2.md)). Ранние плейтесты уже фиксировали, что игроки быстро упираются в потолок прокачки и видят "выбор без выбора" ([F-18](../../feedback-log.md)). Follow-up [PT 2026-06-27 lorwok](../../playtests/2026-06-27-lorwok.md) #6 усиливает сигнал: сейчас игрок не выбирает ветку и билд, а просто прокачивает всё по порядку.

Follow-up [PT 2026-06-28 owner](../../playtests/2026-06-28-owner-post-product-package.md)
#1 нашёл оставшуюся parity-дыру после Sprint 70: ветки Фреи и Эйтана всё ещё
заканчивались на depth 2. В post-merge follow-up они доведены до depth 5; тест
`skillTree.test.ts` теперь проверяет depth `[1,2,3,4,5]` для каждой ветки всех
шести героев.

## Исход

Delivered through Sprints 68-72. `skillTree.ts` owns the depth-5 catalog,
stable node ids, prerequisites, unlock grants, branch ascension metadata and
normalizers; `roster.ts` owns Profile state in the existing
`automate_rpg_roster_v1` payload. Sprint 72 added `Возвышение ветки` as a
post-capstone Essence sink with costs `80/120/180`, max 3 steps per branch and
no Chapter 2 completion requirement. The MVP effect is progression-visible
catalog metadata only: Workshop shows the branch-style effect and stores the
step, while combat balance/runtime semantics remain unchanged.

## Проблема

- Новые герои упираются в потолок дерева к середине Главы 2 — качать нечего, очки копятся вхолостую.
- Даже у героев Главы 1 дерево выглядит как набор веток, но фактически игрок часто берёт доступные узлы по порядку, а не строит билд.
- У героев Главы 1 (Лира/Фрея/Эйтан) деревья на 3–5 веток с ★-узлами, открывающими условия редактора; у героев Главы 2 — обрубки. Тактическая глубина асимметрична: купил нового героя — играешь беднее.
- Эссенция после покупки всех троих больше некуда девать.
- Пассивные эффекты с отдельными названиями добавляют шум, когда их суть — простой атрибутный бонус.

## Гипотеза и success-метрика

Верим, что ветки глубиной 5 дадут игроку настоящий выбор направления билда: он будет вкладываться в стиль персонажа, а не просто забирать ближайший доступный бонус.

Проверим:

- у каждого персонажа есть минимум 2 осмысленных маршрута прокачки, которые нельзя быстро закрыть все сразу;
- игрок может объяснить, почему качает одну ветку раньше другой;
- новые активные/★-узлы меняют скрипт или состав действий;
- пассивные узлы читаются как атрибуты без лишней терминологии;
- старые сейвы мигрируют без потери вложенных очков.

## Решение: глубина 5 + реальные ветки

### A. Достроить деревья всех героев до глубины 5

Цель — не только паритет новых героев с Главой 1, а единый стандарт: ветка должна иметь 5 уровней глубины. Не каждый уровень обязан быть новым активным скиллом; часть узлов может быть атрибутным усилением, если оно поддерживает стиль ветки.

Базовый паттерн ветки:

| Глубина | Тип узла | Роль |
|---------|----------|------|
| 1 | атрибут / улучшение базового действия | быстрый вход в стиль |
| 2 | усиление ключевого навыка или пассив | первое различие билдов |
| 3 | ★ активное действие / условие редактора | новый способ писать скрипт |
| 4 | синергия с условиями, статусом или экипировкой | билд начинает требовать решений |
| 5 | capstone | сильная идентичность ветки, но не обязательный автопик |

Пассивным атрибутным узлам можно не давать отдельные фэнтези-названия. Если узел просто даёт `ATK +5`, `DEF +10`, `КД -1с`, UI показывает атрибут напрямую. Именовать стоит только capstone, новые активные навыки и пассивы, которые меняют стиль боя.

### B. Достроить Зару/Кайоса/Грима

| Герой | Ветки | Профильные ★-разблокировки |
|-------|-------|----------------------------|
| Зара (mage) | Пламя / Тлен / Контроль | условие `enemy.hasStatus('burn')`, действие AoE-залп |
| Кайос (warrior) | Ярость / Кровь / Стойкость | условие `self.hp < X%`, действие вампирический удар |
| Грим (support) | Некрос / Порча / Связь | действие «призвать миньона», условие `summon.alive` |

Каждая ветка получает глубину 5, минимум один ★-узел и один late-node, который меняет приоритеты или поведение скрипта.

### C. Проверить героев Главы 1

Лира/Фрея/Эйтан уже имеют более богатые деревья, но их нужно привести к той же глубине 5 и убрать "линейность по факту":

- если ветка заканчивается на глубине 3, добавить late-node/capstone;
- если ветка очевидно доминирует, ослабить или сделать альтернативу привлекательнее;
- если узел только атрибутный, не перегружать названием;
- если ★-узел открывает editor option, явно показать это на карточке.

### D. Сток Эссенции: докачка после полного дерева

Когда ветка доведена до capstone, открывается простой sink «Возвышение ветки»:
дальнейшие вложения Эссенции усиливают именно выбранный стиль героя, а не дают
безликий глобальный `+stat`. Это должно поддерживать билдовую идентичность и
не ломать баланс Главы 2.

MVP должен заложить этот sink, но держать его простым: один повторяемый или
ступенчатый upgrade после capstone с растущей ценой, без новых runtime semantics.
Если числа начинают ломать Chapter 2 anchors, силу эффекта снижать, а не
расширять систему.

## Feel Contract

**Intended feel.** Прокачка даёт билдовую идентичность: игрок выбирает ветку не
потому, что это следующая доступная кнопка, а потому что она меняет стиль героя,
доступные automation options и дальнейшее вложение Эссенции. Capstone должен
быть заметным "вау"-узлом, после которого `Возвышение ветки` продолжает этот
стиль.

**Anti-goals.**

- Не делать дерево, которое игрок просто выкупает слева направо без выбора.
- Не оставлять новых героев беднее старых по automation/build возможностям.
- Не перегружать простые пассивки фэнтези-названиями вместо понятных атрибутов.
- Не превращать capstone в обязательный auto-pick для всех билдов.
- Не добавлять скрытый grind или бесконечный power creep через Возвышение.
- Не ломать старые сейвы и не переименовывать node ids без migration mapping.

**Tuning surface.**

- Количество веток, глубина и prerequisites.
- Costs, Essence income and branch ascension price scaling.
- ★ unlock cadence: какие условия/действия/активные навыки открываются на ветке.
- Capstone power/utility ratio and branch identity copy.
- Passive display: простые passive nodes показываются как атрибуты, а не как
  лишние именованные эффекты.
- Migration mapping for old truncated trees.

**Feel regression scenarios.**

- Для каждого героя есть минимум два маршрута, и игрок может объяснить, почему
  он выбрал один раньше другого.
- ★-узел открывает заметную новую automation option в редакторе или действие в
  бою.
- Capstone ощущается как сильная идентичность ветки, но не делает остальные
  ветки бесполезными.
- `Возвышение ветки` после capstone усиливает выбранный стиль, а не становится
  обязательным фармом для прохождения Главы 2.
- Старый save с усечёнными деревьями мигрирует без потери вложенных очков.
- Passive attribute node читается как атрибут без raw ids and noisy fantasy name.

**Playtest brief.**

Дать игроку ограниченные очки/Эссенцию и попросить выбрать развитие для героя:
какую ветку он берёт, почему, что ждёт от capstone и куда вложит Эссенцию после
него. После выбора проверить, поменялись ли script/action decisions. Если ответ
"просто купил всё доступное" или Возвышение выглядит как обязательный фарм,
contract не выполнен.

## Затронутые файлы

- `src/core/skillTree.ts` — полные каталоги узлов Зары/Кайоса/Грима; ★-разблокировки
- `src/core/scriptEngine.ts` — новые условия/действия из их ★-узлов в `CHAR_SKILL_DEFS` (динамический, как в спринте 19 — не затереть)
- `src/core/battleSystem.ts` — материализация новых активных скиллов
- `src/ui/workshopScreen.ts` — секция «Возвышение» (сток Эссенции после полного дерева)
- `src/core/roster.ts` — потолки статов под «Возвышение»; (опц.) новый герой

## Зависимости

- **[chapter-2.md](../reference/chapter-2.md)** — сами герои и валюта
- **[skill-unlocks.md](../reference/skill-unlocks.md)** — модель ★-узлов и динамического `CHAR_SKILL_DEFS`
- **[skill-tree.md](../reference/skill-tree.md)** — исходная концепция веток
- **[chapter2-balance-progression-pass](../reference/chapter2-balance-progression-pass.md)** — числа и pacing веток должны проверяться вместе с балансом Главы 2

## Что НЕ делаем в MVP

- Респек дерева (сброс очков) — отдельная фича бэклога
- Числовой баланс новых веток сверх плейтеста — правим в [balance-pass](../backlog/balance-pass.md)
- Новые герои Главы 3 — отдельный контентный пакет
- Полный redesign экрана дерева, если можно расширить существующий layout

## Архитектурный план

- **Статус gate:** catalog-complete по Sprint 68. Задачу можно отдавать в
  Sprint 69 как `ready`: ниже зафиксированы stable node ids, branch ids,
  costs/prerequisites, grants, player-facing copy и migration rules для всех
  существующих героев. Sprint 69 не должен начинать broad data entry: первый
  dev-срез — schema/migration + один герой vertical slice по этому каталогу.
- **Затронутые системы:** Progression/Profile (`src/core/skillTree.ts`,
  `src/core/roster.ts`, save payload `automate_rpg_roster_v1`), Automation
  unlock surface (`src/core/scriptEngine.ts` dynamic `CHAR_SKILL_DEFS`,
  conditions/actions gated by ★-nodes, `src/core/scriptRuleAnalyzer.ts` if new
  warnings/suggestions are needed), Combat Runtime skill dispatch
  (`src/core/battleSystem.ts`, active skill materialization in
  `src/core/levelManager.ts`), Workshop presentation (`src/ui/workshopScreen.ts`
  plus shared editor/action display contracts), Text/Copy registry for node and
  skill labels, Chapter 2 balance pass as downstream tuning context.
- **Границы:** skill tree owns node availability, prerequisites, stable node ids
  and unlock grants. ScriptEngine exposes only the conditions/actions/skills
  granted by skill-tree/profile state and must not keep a separate unlock list.
  BattleSystem executes materialized skills but does not decide unlockability.
  Workshop renders tree/action facts and passive attribute display, but does not
  own node schema or migrate saves. Existing save keys stay; old
  `unlockedNodes` normalize through Progression/Profile migration. Depth 5 must
  not silently remove purchased nodes or reinterpret existing node ids without a
  migration map.
- **Новые/общие модули:** a new module is not required if `skillTree.ts` can
  remain the catalog owner. If the catalog becomes too large, split only pure
  data from behavior, for example `src/core/skillTreeCatalog.ts`, with
  `skillTree.ts` remaining the public facade. Reuse the shared hero action
  display contract planned in `workshop-build-hub-followup`; do not create
  separate Workshop/prep lists. The long-term Essence sink (`Возвышение`) is a
  follow-up module/slice unless PM explicitly narrows it into this MVP.
- **Последовательность:** before dev, PM/architect must add a concrete node
  catalog appendix: all heroes, all branches to depth 5, ids, prerequisites,
  grants, passive stat effects, display tokens and migration mapping. Then
  implement migration/normalization tests first. Then extend catalog data for
  one hero as a vertical slice and prove editor unlock, battle materialization
  and Workshop rendering. Then expand remaining heroes, keeping Chapter 2
  balance tests in sync. `Возвышение` starts only after full-tree behavior is
  stable or becomes a separate backlog doc.
- **Параллелить можно:** after the concrete catalog and node schema are fixed,
  individual hero data entry can be split by hero. Shared schema, migration,
  ScriptEngine unlock plumbing, battle dispatch and Workshop rendering are
  sequential and must land before broad data entry. Do not parallelize with
  Chapter 2 balance tuning until new skill availability is either excluded from
  balance anchors or merged.
- **Нельзя делать:** do not rename existing node ids without migration, do not
  change localStorage key names, do not auto-unlock new ★ skills for old saves
  except through documented migration rules, do not add local Workshop-only
  passive/action labels, do not add new ScriptEngine semantics as part of a
  skill tree data pass, do not make `Возвышение` required for Chapter 2
  completion, and do not include Chapter 3 heroes/content in this MVP.
- **Документация:** Sprint 69 обязан обновить `docs/ARCHITECTURE.md`, если
  появится новый public catalog module/schema (`skillTreeCatalog.ts`,
  `SkillNode.depth`, `cost`, migration normalizer, ascension data). Sprint 68
  добавляет decision-log invariant: depth-5 progression catalog is a versioned
  Progression/Profile data contract, старые node ids сохраняются или явно
  мигрируют, а broad hero data entry нельзя делать до schema/migration vertical
  slice.
- **Архитектурные тесты/guardrails:** required before any data rollout:
  migration tests for old saves with truncated Zара/Кайос/Грим trees and
  Chapter 1 hero trees; `canUnlock`/prerequisite tests for depth 5; editor
  availability tests proving ★-unlocked conditions/actions appear only from
  profile state; battle materialization tests for every new active skill; action
  display tests proving passive attribute nodes render as attributes rather than
  raw ids/names; E2E Workshop coverage for a depth-5 branch and locked/unlocked
  ★ node. `lint:texts`, `lint:process`, `npm test`, targeted Workshop/prep E2E
  and Chapter 2 balance anchors must stay green.

## Catalog-complete gate — Sprint 68

### Catalog rules

- **Node cost:** каждый depth node стоит `1 skillPoint`. В кодовой схеме можно
  хранить это как default `cost: { skillPoints: 1 }`; UI обязан показывать цену,
  но migration не списывает очки повторно за уже открытые node ids.
- **Prerequisite:** depth 1 не имеет prerequisite; depth 2-5 требует предыдущий
  node той же ветки. `canUnlock` остаётся source of truth, recommendation/highlight
  не блокирует доступные ветки.
- **Branch ids:** existing branch ids сохраняются (`accuracy`, `volley`,
  `shadow`, `light`, `nature`, `dark`, `shield`, `wrath`, `command`, `guard`,
  `embers`, `venom`, `rage`, `feral`, `grave`, `bone`). Новые branch ids:
  `zara_control`, `kaios_stalwart`, `grim_bond`.
- **Stable node ids:** existing ids сохраняются как canonical. Новые ids строятся
  `<charId>_<branchId>_<depth>`. Нельзя переименовать id без migration test.
- **Grant vocabulary:** `stat` grants используют существующие поля
  `hp/atk/def/cd`; `skill` grants добавляют active skill в
  `getCharacterSkillDefs`/battle materialization; `condition`/`action` grants
  идут через `SKILL_UNLOCK_KEYS` или его расширение; `status` использует
  существующие statuses, если явно не указан новый runtime contract.
- **Copy tokens:** Sprint 69 может завести Text/Copy ids вида
  `skilltree.node.<nodeId>.name` и `.desc`. Таблицы ниже фиксируют player-facing
  copy; runtime ids не являются visible fallback.
- **Migration default:** `preserve` для existing ids, `new locked` для новых ids.
  Если old save содержит неизвестный node id, нормализатор не удаляет молча:
  пишет node в `orphanedUnlockedNodes` или refund-ит `1 skillPoint` по
  documented rule и покрывается тестом.
- **Ascension:** не входит в Sprint 69 runtime. Catalog ниже задаёт
  post-capstone contract for Sprint 72: unlocked only after branch depth 5,
  Essence costs `80/120/180`, max 3 steps per branch, branch-style effect only.
  Это не requirement для прохождения Главы 2.

### Sprint 69-72 split

1. **Sprint 69 — architecture + Лира vertical slice:** добавить depth/cost schema,
   migration normalizer, Text/Copy tokens, tests, затем реализовать все ветки
   Лиры как proof that Workshop, ScriptEngine, BattleSystem and action view-model
   consume one catalog. No broad Chapter 2 data entry. **Delivered in Sprint 69**
   as schema/migration + Lyra-only vertical slice; doc remains active for
   Sprint 70+ data/runtime work.
2. **Sprint 70 — Chapter 2 hero data slice:** Зара/Кайос/Грим depth 5 after
   schema is stable. Any new `summon_alive`/low-HP action contracts land through
   shared ScriptEngine/Analyzer tests, not hero-local branches.
3. **Sprint 71 — Chapter 1 parity and balance polish:** Фрея/Эйтан plus
   recheck Лира numbers against Chapter 1/2 anchors. This can split by hero only
   after Sprint 69 schema and migration are merged.
4. **Sprint 72 — branch ascension / Essence sink:** implement `Возвышение ветки`
   as post-capstone Progression/Profile data, with no hidden Chapter 2 grind gate.

### Лира / `archer`

| Branch | Depth | Node id | Cost / prerequisite | Grant | Copy | Migration |
|--------|-------|---------|---------------------|-------|------|-----------|
| `accuracy` | 1 | `archer_accuracy_1` | 1 SP / none | stat `atk +2` | `+2 Урон` | preserve existing |
| `accuracy` | 2 | `archer_accuracy_2` | 1 SP / `archer_accuracy_1` | stat `cd -0.2` | `-0.2с КД атаки` | preserve existing |
| `accuracy` | 3 | `archer_accuracy_3` | 1 SP / `archer_accuracy_2` | skill `piercing_shot`; action `action:piercing_shot` | `★ Пронзающий выстрел — удар по текущей цели игнорирует часть защиты` | new locked |
| `accuracy` | 4 | `archer_accuracy_4` | 1 SP / `archer_accuracy_3` | condition `condition:enemy_hp_below_35`; stat `atk +2` | `Прицел добивания — открой условие "враг ранен"` | new locked |
| `accuracy` | 5 | `archer_accuracy_5` | 1 SP / `archer_accuracy_4` | capstone: `piercing_shot` cooldown -2s and +damage vs wounded target | `Глаз охотника — Лира добивает опасную цель быстрее` | new locked |
| `volley` | 1 | `archer_volley_1` | 1 SP / none | stat `atk +2` | `+2 Урон` | preserve existing |
| `volley` | 2 | `archer_volley_2` | 1 SP / `archer_volley_1` | skill `shrapnel`; action `action:shrapnel` | `★ Осколки — удар по врагу с высокой защитой` | preserve existing |
| `volley` | 3 | `archer_volley_3` | 1 SP / `archer_volley_2` | skill modifier: `volley` applies `marked` for 4s on main target | `Пристрелка залпом — Залп помогает команде выбрать цель` | new locked |
| `volley` | 4 | `archer_volley_4` | 1 SP / `archer_volley_3` | stat `cd -0.2` | `-0.2с КД атаки` | new locked |
| `volley` | 5 | `archer_volley_5` | 1 SP / `archer_volley_4` | capstone: `shrapnel` also hits marked enemies for splash damage | `Каскад осколков — отмеченные цели ловят разлёт` | new locked |
| `shadow` | 1 | `archer_shadow_1` | 1 SP / none | stat `def +2` | `+2 Защита` | preserve existing |
| `shadow` | 2 | `archer_shadow_2` | 1 SP / `archer_shadow_1` | skill `mark`; condition `condition:marked`; status `marked` | `★ Отметить цель — команда видит приоритетную цель` | preserve existing |
| `shadow` | 3 | `archer_shadow_3` | 1 SP / `archer_shadow_2` | condition `condition:enemy_has_no_mark`; stat `cd -0.1` | `Смена позиции — можно искать цель без метки` | new locked |
| `shadow` | 4 | `archer_shadow_4` | 1 SP / `archer_shadow_3` | skill `pinning_shot`; status `stun`; action `action:pinning_shot` | `★ Прижать — коротко оглушает опасного врага` | new locked |
| `shadow` | 5 | `archer_shadow_5` | 1 SP / `archer_shadow_4` | capstone: attacks against `marked` reduce `mark` cooldown | `Теневая охота — метка поддерживает контроль цели` | new locked |

Ascension: `accuracy` +2% wounded damage per step; `volley` +2% splash damage;
`shadow` +0.5s mark duration. Migration: old `archer_*_1/2` stay canonical.

### Фрея / `healer`

| Branch | Depth | Node id | Cost / prerequisite | Grant | Copy | Migration |
|--------|-------|---------|---------------------|-------|------|-----------|
| `light` | 1 | `healer_light_1` | 1 SP / none | stat `atk +2` | `+2 Урон` | preserve existing |
| `light` | 2 | `healer_light_2` | 1 SP / `healer_light_1` | skill `faith_shield`; condition `condition:shielded_ally`; status `shield` | `★ Щит веры — прикрыть союзника перед ударом` | preserve existing |
| `light` | 3 | `healer_light_3` | 1 SP / `healer_light_2` | condition `condition:ally_hp_above_70`; skill modifier: shield target also gets small heal | `Светлая передышка — щит полезен до критического HP` | new locked |
| `light` | 4 | `healer_light_4` | 1 SP / `healer_light_3` | stat `cd -0.2` | `-0.2с КД атаки` | new locked |
| `light` | 5 | `healer_light_5` | 1 SP / `healer_light_4` | capstone: `faith_shield` shields two lowest-HP allies at reduced power | `Обет защиты — Свет удерживает две цели` | new locked |
| `nature` | 1 | `healer_nature_1` | 1 SP / none | stat `hp +15` | `+15 Здоровье` | preserve existing |
| `nature` | 2 | `healer_nature_2` | 1 SP / `healer_nature_1` | condition `condition:regeneration`; status `regeneration` | `★ Регенерация — лечение оставляет восстановление` | preserve existing |
| `nature` | 3 | `healer_nature_3` | 1 SP / `healer_nature_2` | skill `renewal`; action `action:renewal` | `★ Обновление — продлить восстановление союзника` | new locked |
| `nature` | 4 | `healer_nature_4` | 1 SP / `healer_nature_3` | stat `hp +15`; regeneration power +small | `+15 Здоровье; регенерация сильнее` | new locked |
| `nature` | 5 | `healer_nature_5` | 1 SP / `healer_nature_4` | capstone: first overheal converts to `shield` once per battle | `Живой круг — лишнее лечение становится защитой` | new locked |
| `dark` | 1 | `healer_dark_1` | 1 SP / none | stat `atk +2` | `+2 Урон` | preserve existing |
| `dark` | 2 | `healer_dark_2` | 1 SP / `healer_dark_1` | stat `cd -0.3` | `-0.3с КД атаки` | preserve existing |
| `dark` | 3 | `healer_dark_3` | 1 SP / `healer_dark_2` | skill `drain_life`; action `action:drain_life` | `★ Вытянуть жизнь — ударить врага и подлечить слабого союзника` | new locked |
| `dark` | 4 | `healer_dark_4` | 1 SP / `healer_dark_3` | condition `condition:enemy_weakened`; status `weakened` on attack | `Истощение — можно проверять ослабленную цель` | new locked |
| `dark` | 5 | `healer_dark_5` | 1 SP / `healer_dark_4` | capstone: `drain_life` prioritizes weakened enemies and heals more | `Тёмная милость — вред врагу становится спасением союзника` | new locked |

Ascension: `light` +2% shield value; `nature` +1 regeneration tick power;
`dark` +2% drain heal. Migration: old `healer_*_1/2` stay canonical.

### Эйтан / `paladin`

| Branch | Depth | Node id | Cost / prerequisite | Grant | Copy | Migration |
|--------|-------|---------|---------------------|-------|------|-----------|
| `shield` | 1 | `paladin_shield_1` | 1 SP / none | stat `def +5` | `+5 Защита` | preserve existing |
| `shield` | 2 | `paladin_shield_2` | 1 SP / `paladin_shield_1` | stat `hp +40` | `+40 Здоровье` | preserve existing |
| `shield` | 3 | `paladin_shield_3` | 1 SP / `paladin_shield_2` | condition `condition:self_hp_below_30`; status `shield` once per battle | `★ Последний бастион — щит при низком HP` | new locked |
| `shield` | 4 | `paladin_shield_4` | 1 SP / `paladin_shield_3` | stat `def +5` | `+5 Защита` | new locked |
| `shield` | 5 | `paladin_shield_5` | 1 SP / `paladin_shield_4` | capstone: taunt grants temporary damage cap while below 35% HP | `Несокрушимый — провокация держит строй под фокусом` | new locked |
| `wrath` | 1 | `paladin_wrath_1` | 1 SP / none | stat `atk +2` | `+2 Урон` | preserve existing |
| `wrath` | 2 | `paladin_wrath_2` | 1 SP / `paladin_wrath_1` | stat `atk +3` | `+3 Урон` | preserve existing |
| `wrath` | 3 | `paladin_wrath_3` | 1 SP / `paladin_wrath_2` | skill `judgement`; action `action:judgement` | `★ Возмездие — ударить врага, который бьёт союзников` | new locked |
| `wrath` | 4 | `paladin_wrath_4` | 1 SP / `paladin_wrath_3` | condition `condition:enemy_targeting_ally`; stat `cd -0.2` | `Кара за слабых — можно ловить угрозу союзнику` | new locked |
| `wrath` | 5 | `paladin_wrath_5` | 1 SP / `paladin_wrath_4` | capstone: `judgement` applies `weakened` after taunt | `Судия — наказанная цель бьёт слабее` | new locked |
| `command` | 1 | `paladin_command_1` | 1 SP / none | condition `condition:rallied`; status `rallied` | `★ Боевой клич — провокация воодушевляет союзников` | preserve existing |
| `command` | 2 | `paladin_command_2` | 1 SP / `paladin_command_1` | stat `cd -0.2` | `-0.2с КД атаки` | preserve existing |
| `command` | 3 | `paladin_command_3` | 1 SP / `paladin_command_2` | skill `focus_order`; action `action:focus_order` | `★ Приказ фокуса — команда переключается на одну цель` | new locked |
| `command` | 4 | `paladin_command_4` | 1 SP / `paladin_command_3` | condition `condition:ally_rallied_missing`; stat `hp +20` | `Ритм строя — видно, кому не хватает воодушевления` | new locked |
| `command` | 5 | `paladin_command_5` | 1 SP / `paladin_command_4` | capstone: `rallied` also reduces allies' next active skill cooldown slightly | `Командир строя — приказ ускоряет решающий навык` | new locked |
| `guard` | 1 | `paladin_guard_1` | 1 SP / none | skill `cover_ally`; action `action:cover_ally` | `★ Прикрыть — перехватить следующий удар по слабому союзнику` | preserve existing |
| `guard` | 2 | `paladin_guard_2` | 1 SP / `paladin_guard_1` | stat `hp +20` | `+20 Здоровье` | preserve existing |
| `guard` | 3 | `paladin_guard_3` | 1 SP / `paladin_guard_2` | condition `condition:ally_hp_below_35`; cover heals covered ally a little | `Клятва стража — прикрытие помогает критической цели` | new locked |
| `guard` | 4 | `paladin_guard_4` | 1 SP / `paladin_guard_3` | stat `def +4` | `+4 Защита` | new locked |
| `guard` | 5 | `paladin_guard_5` | 1 SP / `paladin_guard_4` | capstone: cover can trigger once automatically when an ally would fall | `Последний заслон — Эйтан принимает смертельный удар` | new locked |

Ascension: `shield` +2% taunt mitigation; `wrath` +2% judgement damage;
`command` +0.5s rallied duration; `guard` +2% cover mitigation. Migration:
old `paladin_*_1/2` stay canonical.

### Зара / `zara`

| Branch | Depth | Node id | Cost / prerequisite | Grant | Copy | Migration |
|--------|-------|---------|---------------------|-------|------|-----------|
| `embers` | 1 | `zara_embers_1` | 1 SP / none | stat `atk +3` | `+3 Урон` | preserve existing |
| `embers` | 2 | `zara_embers_2` | 1 SP / `zara_embers_1` | skill `firestorm`; status `burn` | `★ Огненный ливень — массовый огонь с горением` | preserve existing |
| `embers` | 3 | `zara_embers_3` | 1 SP / `zara_embers_2` | condition `condition:burning_enemy`; action `action:firestorm` | `Горящая цель — можно писать скрипт от горения` | new locked |
| `embers` | 4 | `zara_embers_4` | 1 SP / `zara_embers_3` | stat `cd -0.2`; burn duration +small | `Пламя держится дольше; -0.2с КД атаки` | new locked |
| `embers` | 5 | `zara_embers_5` | 1 SP / `zara_embers_4` | capstone: `firestorm` deals bonus to already burning enemies | `Пожар — горящие враги вспыхивают сильнее` | new locked |
| `venom` | 1 | `zara_venom_1` | 1 SP / none | stat `hp +15` | `+15 Здоровье` | preserve existing |
| `venom` | 2 | `zara_venom_2` | 1 SP / `zara_venom_1` | stat `cd -0.2` | `-0.2с КД атаки` | preserve existing |
| `venom` | 3 | `zara_venom_3` | 1 SP / `zara_venom_2` | skill `decay_bolt`; status `poison`; action `action:decay_bolt` | `★ Тленный болт — яд для долгой драки` | new locked |
| `venom` | 4 | `zara_venom_4` | 1 SP / `zara_venom_3` | condition `condition:poisoned_enemy`; stat `atk +2` | `Тление — можно ловить отравленную цель` | new locked |
| `venom` | 5 | `zara_venom_5` | 1 SP / `zara_venom_4` | capstone: poison damage ramps while target is alive | `Нарастающий тлен — яд опасен в затяжном бою` | new locked |
| `zara_control` | 1 | `zara_control_1` | 1 SP / none | stat `def +2` | `+2 Защита` | new branch locked |
| `zara_control` | 2 | `zara_control_2` | 1 SP / `zara_control_1` | skill `ash_bind`; status `stun`; action `action:ash_bind` | `★ Пепельные путы — коротко остановить врага` | new locked |
| `zara_control` | 3 | `zara_control_3` | 1 SP / `zara_control_2` | condition `condition:enemy_casting_or_summoner`; stat `hp +10` | `Сорвать ритуал — цель для контроля призывателя` | new locked |
| `zara_control` | 4 | `zara_control_4` | 1 SP / `zara_control_3` | skill modifier: `ash_bind` spreads burn/poison from target to one nearby enemy | `Пепельный перенос — контроль переносит статус` | new locked |
| `zara_control` | 5 | `zara_control_5` | 1 SP / `zara_control_4` | capstone: first control skill on elite/boss applies shortened but guaranteed interrupt | `Воля пепла — контроль работает даже по сильной цели, но короче` | new locked |

Ascension: `embers` +2% burn/firestorm damage; `venom` +1 poison tick power;
`zara_control` +0.25s control duration on non-boss enemies. Migration: existing
`zara_embers_1/2`, `zara_venom_1/2` stay canonical; no old control nodes.

### Кайос / `kaios`

| Branch | Depth | Node id | Cost / prerequisite | Grant | Copy | Migration |
|--------|-------|---------|---------------------|-------|------|-----------|
| `rage` | 1 | `kaios_rage_1` | 1 SP / none | stat `atk +4` | `+4 Урон` | preserve existing |
| `rage` | 2 | `kaios_rage_2` | 1 SP / `kaios_rage_1` | skill `blood_cleave` | `★ Кровавый разлом — удар с вампиризмом` | preserve existing |
| `rage` | 3 | `kaios_rage_3` | 1 SP / `kaios_rage_2` | condition `condition:self_hp_below_50`; action `action:blood_cleave` | `Берсерк — использовать разлом на низком HP` | new locked |
| `rage` | 4 | `kaios_rage_4` | 1 SP / `kaios_rage_3` | stat `atk +3`; self damage taken +small tuning flag | `Ярость дороже защиты — больше урона, больше риска` | new locked |
| `rage` | 5 | `kaios_rage_5` | 1 SP / `kaios_rage_4` | capstone: below 35% HP, `blood_cleave` cooldown refreshes once per battle | `Красная черта — риск даёт второй разлом` | new locked |
| `feral` | 1 | `kaios_feral_1` | 1 SP / none | stat `hp +20` | `+20 Здоровье` | preserve existing |
| `feral` | 2 | `kaios_feral_2` | 1 SP / `kaios_feral_1` | stat `cd -0.2` | `-0.2с КД атаки` | preserve existing |
| `feral` | 3 | `kaios_feral_3` | 1 SP / `kaios_feral_2` | skill `frenzy_roar`; status `rallied` self; action `action:frenzy_roar` | `★ Рёв ярости — ускорить собственный натиск` | new locked |
| `feral` | 4 | `kaios_feral_4` | 1 SP / `kaios_feral_3` | condition `condition:self_rallied`; stat `atk +2` | `Срыв тормозов — скрипт видит разгон Кайоса` | new locked |
| `feral` | 5 | `kaios_feral_5` | 1 SP / `kaios_feral_4` | capstone: while self-rallied, basic attacks heal a little | `Дикая серия — темп превращается в выживание` | new locked |
| `kaios_stalwart` | 1 | `kaios_stalwart_1` | 1 SP / none | stat `def +4` | `+4 Защита` | new branch locked |
| `kaios_stalwart` | 2 | `kaios_stalwart_2` | 1 SP / `kaios_stalwart_1` | stat `hp +25` | `+25 Здоровье` | new locked |
| `kaios_stalwart` | 3 | `kaios_stalwart_3` | 1 SP / `kaios_stalwart_2` | skill `iron_gut`; status `shield`; action `action:iron_gut` | `★ Железная выдержка — пережить входящий удар` | new locked |
| `kaios_stalwart` | 4 | `kaios_stalwart_4` | 1 SP / `kaios_stalwart_3` | condition `condition:self_has_shield`; stat `def +3` | `Держать строй — скрипт видит личный щит` | new locked |
| `kaios_stalwart` | 5 | `kaios_stalwart_5` | 1 SP / `kaios_stalwart_4` | capstone: shield break grants short `rallied` self | `Несломленный — удар по щиту заводит Кайоса` | new locked |

Ascension: `rage` +2% low-HP damage; `feral` +1% attack speed while rallied;
`kaios_stalwart` +2% shield value. Migration: existing `kaios_rage_1/2`,
`kaios_feral_1/2` stay canonical; no old stalwart nodes.

### Грим / `grim`

| Branch | Depth | Node id | Cost / prerequisite | Grant | Copy | Migration |
|--------|-------|---------|---------------------|-------|------|-----------|
| `grave` | 1 | `grim_grave_1` | 1 SP / none | stat `def +4` | `+4 Защита` | preserve existing |
| `grave` | 2 | `grim_grave_2` | 1 SP / `grim_grave_1` | skill `weakening_hex`; status `weakened` | `★ Печать упадка — ослабить опасную цель` | preserve existing |
| `grave` | 3 | `grim_grave_3` | 1 SP / `grim_grave_2` | condition `condition:enemy_weakened`; action `action:weakening_hex` | `Цель под порчей — скрипт видит ослабление` | new locked |
| `grave` | 4 | `grim_grave_4` | 1 SP / `grim_grave_3` | stat `cd -0.2`; weakened duration +small | `Печать держится дольше; -0.2с КД атаки` | new locked |
| `grave` | 5 | `grim_grave_5` | 1 SP / `grim_grave_4` | capstone: weakened enemies take extra damage from summons/minions | `Могильный приговор — слуги добивают ослабленных` | new locked |
| `bone` | 1 | `grim_bone_1` | 1 SP / none | stat `atk +2` | `+2 Урон` | preserve existing |
| `bone` | 2 | `grim_bone_2` | 1 SP / `grim_bone_1` | stat `hp +25` | `+25 Здоровье` | preserve existing |
| `bone` | 3 | `grim_bone_3` | 1 SP / `grim_bone_2` | condition `condition:summon_alive`; base skill `bone_guard` stronger | `★ Костяной дозор — скрипт видит живого стража` | new locked |
| `bone` | 4 | `grim_bone_4` | 1 SP / `grim_bone_3` | skill `bone_spikes`; action `action:bone_spikes` | `Костяные шипы — страж отвечает уроном` | new locked |
| `bone` | 5 | `grim_bone_5` | 1 SP / `grim_bone_4` | capstone: first `bone_guard` summon starts with shield | `Панцирь стража — первый слуга держит удар` | new locked |
| `grim_bond` | 1 | `grim_bond_1` | 1 SP / none | stat `hp +15` | `+15 Здоровье` | new branch locked |
| `grim_bond` | 2 | `grim_bond_2` | 1 SP / `grim_bond_1` | skill `life_link`; action `action:life_link` | `★ Нить жизни — связать слабого союзника со стражем` | new locked |
| `grim_bond` | 3 | `grim_bond_3` | 1 SP / `grim_bond_2` | condition `condition:linked_ally`; status `shield` on linked ally | `Связанный союзник — скрипт видит, кого защищает связь` | new locked |
| `grim_bond` | 4 | `grim_bond_4` | 1 SP / `grim_bond_3` | stat `def +3`; link redirect tuning +small | `Узел связи — связь забирает больше удара` | new locked |
| `grim_bond` | 5 | `grim_bond_5` | 1 SP / `grim_bond_4` | capstone: when linked ally falls below 30%, summon taunts briefly | `Клятва праха — страж отвлекает удар от связанного` | new locked |

Ascension: `grave` +2% damage vs weakened; `bone` +2% summon HP;
`grim_bond` +2% redirected damage cap. Migration: existing `grim_grave_1/2`,
`grim_bone_1/2` stay canonical; no old bond nodes.

### New unlock keys and runtime contracts

Sprint 69 must add unlock keys only through the shared Progression/Automation
contract. Proposed keys:

| Key | Owner contract | First user |
|-----|----------------|------------|
| `action:piercing_shot` | active skill action | `archer_accuracy_3` |
| `condition:enemy_hp_below_35` | ScriptEngine predicate adapter over existing HP checks | `archer_accuracy_4` |
| `condition:enemy_has_no_mark` | analyzer/editor option over `has_status` negative check | `archer_shadow_3` |
| `action:pinning_shot` | active skill action, status `stun` | `archer_shadow_4` |
| `action:renewal` | active skill action | `healer_nature_3` |
| `action:drain_life` | active skill action | `healer_dark_3` |
| `condition:self_hp_below_30` / `50` | ScriptEngine self HP thresholds | paladin/kaios low-HP branches |
| `action:judgement`, `action:focus_order` | active skill actions | Эйтан branches |
| `condition:burning_enemy`, `condition:poisoned_enemy` | status-aware enemy conditions | Зара branches |
| `action:decay_bolt`, `action:ash_bind` | active skill actions | Зара branches |
| `condition:enemy_casting_or_summoner` | enemy role/class adapter; no live ECS special-case in UI | `zara_control_3` |
| `action:frenzy_roar`, `action:iron_gut` | active skill actions | Кайос branches |
| `condition:summon_alive` | summon state adapter; must be shared with battle/analyzer | `grim_bone_3` |
| `action:bone_spikes`, `action:life_link` | active skill actions | Грим branches |
| `condition:linked_ally` | link state adapter; only if `life_link` lands | `grim_bond_3` |

If Sprint 69 cannot support a new condition without adding broad ScriptEngine
semantics, it must narrow the vertical slice to Лира and leave the key locked in
the catalog. It must not implement a Workshop-only condition or visible fake
unlock.

## Sprint 69 delivery status

- [x] Added depth/cost/prerequisite schema to `SkillNode` and kept existing
  node ids canonical.
- [x] Added save normalization for `unlockedNodes`; unknown old ids are
  preserved in `orphanedUnlockedNodes` instead of being dropped silently.
- [x] Implemented Lyra-only depth-5 catalog for `accuracy`, `volley` and
  `shadow`; no broad Chapter 2 data entry for Зара/Кайос/Грим.
- [x] Wired new Lyra active skills `piercing_shot` and `pinning_shot` through
  shared Progression/Automation/Battle contracts.
- [x] Added editor availability for `condition:enemy_hp_below_35` via the
  existing `hp_below` predicate; left `condition:enemy_has_no_mark` as a locked
  catalog key because negative status checks need a future ScriptEngine
  semantic.
- [x] Workshop uses the existing shared action/passive view-model; no
  Workshop-local unlock/action catalog was added.
- [x] Sprint 70: implemented Зара/Кайос/Грим depth-5 data and their shared
  runtime condition/action contracts without adding hero-local unlock catalogs.
- [x] Sprint 71: Фрея/Эйтан parity closed by post-merge follow-up
  2026-06-28; all six heroes have depth `[1,2,3,4,5]` per branch.
- [x] Sprint 72: branch ascension / Essence sink runtime delivered as
  Progression/Profile state and Workshop presentation.

## Sprint 70 delivery status

- [x] Implemented Chapter 2 depth-5 branches for Зара, Кайос and Грим using the
  Sprint 68 catalog ids and prerequisites.
- [x] Added Chapter 2 ★ unlocks through shared `SKILL_UNLOCK_KEYS`,
  ScriptEngine availability and BattleSystem active-skill materialization.
- [x] Kept old Chapter 2 node ids canonical and covered unknown/cross-hero ids
  through the existing normalization path.
- [x] Added tests for depth-5 prerequisites, status/action gating and new active
  skills; browser E2E uses Зара as representative Workshop/prep surface.
- [x] Did not implement Chapter 1 parity, broad balance polish or
  `Возвышение ветки`; those remain Sprint 71/72 scope.

## Sprint 72 delivery status

- [x] Added `branchAscension: Record<branchId, step>` to Profile-owned
  `CharacterState` and kept the existing `automate_rpg_roster_v1` save key.
- [x] Added migration/default behavior for old saves: missing/invalid
  `branchAscension` loads as `{}`, known branch steps clamp to `0..3`, unknown
  branches are ignored.
- [x] Added pure helpers for `Возвышение ветки`: costs `80/120/180`,
  capstone-depth-5 availability, insufficient Essence block, max 3 block and
  branch-style effect metadata.
- [x] Added `Roster.ascendBranch()` purchase path that spends Essence only on
  valid purchases and persists the selected branch step.
- [x] Rendered `Возвышение ветки` in Workshop `Умения` near the selected
  branch/node with step, cost/status, branch-style effect and explicit action.
- [x] Kept combat balance unchanged. Ascension effect is progression-visible
  MVP metadata until a future runtime semantics doc explicitly applies it.

## Тест-кейсы

- [x] Sprint 69: Лира доведена до depth 5; остальные герои остаются
  запланированы на Sprint 70/71.
- [x] Sprint 69: у Лиры есть минимум 2 маршрута (`accuracy`, `volley`,
  `shadow`) in the implemented catalog.
- [x] Sprint 69: ★-узлы Лиры открывают соответствующее условие/действие в
  editor availability tests.
- [x] Sprint 69: атрибутные passive nodes отображаются как атрибуты, без raw ids.
- [x] Sprint 69: старые сейвы/unknown nodes мигрируют без молчаливой потери ids.
- [x] Sprint 69: новые Lyra active skills доступны в бою и materialized through
  `levelManager`.
- [x] Sprint 70: Зара/Кайос/Грим доведены до depth 5 with prerequisite chains.
- [x] Sprint 70: Chapter 2 ★-узлы открывают documented active skills/status
  conditions through shared ScriptEngine/BattleSystem contracts.
- [x] Sprint 70: Workshop/prep E2E sees Zara depth-5 branch facts and unlocked
  action/condition options without raw ids.
- [x] Sprint 71 post-merge: Фрея/Эйтан and all six heroes have depth-5
  branches with stable ids.
- [x] Sprint 72: если вводится «Возвышение», нехватка Эссенции корректно
  блокирует покупку, цена растёт `80 -> 120 -> 180`, максимум 3 шага блокирует
  дальнейшую покупку, state persists/loads, Workshop shows status/action.
