---
priority: P2
epic: core-loop-2
tags: [progression]
size: XL
status: needs-architecture
---

# hero-progression-depth — Ветки прокачки до глубины 5

Глава 2 ввела Зару/Кайоса/Грима с **усечёнными** деревьями (2 ветки × 2 уровня + 1 ★ — явно помечено как MVP в [chapter-2.md](../reference/chapter-2.md)). Ранние плейтесты уже фиксировали, что игроки быстро упираются в потолок прокачки и видят "выбор без выбора" ([F-18](../../feedback-log.md)). Follow-up [PT 2026-06-27 lorwok](../../playtests/2026-06-27-lorwok.md) #6 усиливает сигнал: сейчас игрок не выбирает ветку и билд, а просто прокачивает всё по порядку.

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

- **Статус gate:** оставить `status: needs-architecture`. Архитектурные
  границы ниже достаточны для будущего dev-slice, но разработку полного depth-5
  пакета нельзя стартовать без отдельного content catalog: точные node ids,
  ветки/уровни 1-5, цены/требования, ★-unlocks, новые skill ids/status ids and
  migration mapping for every existing truncated node. Архитектор не должен
  придумывать этот продуктово-балансный каталог внутри gate.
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
- **Документация:** this doc stays active/needs-architecture until the concrete
  node catalog appendix exists. When implementation starts, update
  `docs/ARCHITECTURE.md` for any new core module or public skill-tree schema
  changes and update `docs/architecture/decision-log.md` if migration or unlock
  ownership changes. This architecture pass adds a decision-log invariant:
  stable skill-tree node ids and ★-unlocks are Progression/Profile-owned and
  consumed by Automation/Combat/UI.
- **Архитектурные тесты/guardrails:** required before any data rollout:
  migration tests for old saves with truncated Zара/Кайос/Грим trees and
  Chapter 1 hero trees; `canUnlock`/prerequisite tests for depth 5; editor
  availability tests proving ★-unlocked conditions/actions appear only from
  profile state; battle materialization tests for every new active skill; action
  display tests proving passive attribute nodes render as attributes rather than
  raw ids/names; E2E Workshop coverage for a depth-5 branch and locked/unlocked
  ★ node. `lint:texts`, `lint:process`, `npm test`, targeted Workshop/prep E2E
  and Chapter 2 balance anchors must stay green.

## Content catalog draft

Этот раздел не заменяет финальный balance data, но задаёт формат, в котором
гейм-дизайнер должен закрыть контент перед dev. Цель — не дать разработчику
придумывать node ids, цены and ★-unlocks по ходу реализации.

### Catalog contract

Для каждого героя и ветки нужен один блок:

```text
heroId:
  branchId:
    identity: <one-sentence build fantasy in plain Russian>
    depth1: nodeId, cost, prerequisite, grant, display
    depth2: nodeId, cost, prerequisite, grant, display
    depth3: star nodeId, cost, prerequisite, grant, editor/action unlock
    depth4: nodeId, cost, prerequisite, grant, synergy
    depth5: capstone nodeId, cost, prerequisite, grant, capstone copy
    ascension: cost curve, repeat/step limit, branch-style effect
    migration: old node ids -> new node ids/refund
    copyToken: player-facing title/description source in Text/Copy registry
    unlockContract: exact editor condition/action, battle action or status grant
    balanceAnchor: chapter/encounter where this node is expected to matter
    acceptanceExample: what changes in the next script or battle after purchase
    routeLink: optional map side route that teaches or rewards this branch tool
```

`display` для простых passive nodes должен быть атрибутом (`ATK +5`,
`КД -1с`, `HP +30`) без отдельного фэнтези-названия. Именуются новые активные
действия, новые условия редактора, стильные passive effects and capstones.

`routeLink` нужен для выбранной смешанной модели карты: если боковой маршрут
учит counter-play или даёт веточный материал, каталог прогрессии должен
показывать, какой герой/ветка превращает этот урок в инструмент. Это не делает
узел обязательным для прохождения; это связывает карту, награду and билд.

### First content pass by hero

| Герой | Ветки | First-pass design goal |
|-------|-------|------------------------|
| Лира | Меткость / Осколки / Контроль | Один маршрут про focus-fire, один про AoE/статусы, один про управление целью. |
| Фрея | Свет / Природа / Защита | Один маршрут про burst heal, один про regeneration/долгую драку, один про shield/anti-burst. |
| Эйтан | Страж / Командир / Дуэль | Один маршрут про tanking, один про party buffs/агро, один про priority-target pressure. |
| Зара | Пламя / Тлен / Контроль | Горение, отложенный урон and control windows; ★ unlock around status-aware scripts. |
| Кайос | Ярость / Кровь / Стойкость | Low-HP risk, self-sustain and frontline stability; ★ unlock around self HP / vampiric action. |
| Грим | Некрос / Порча / Связь | Summon, debuff and ally-link support; ★ unlock around summon state and debuff targeting. |

### Sprint split

1. **Progression Catalog Sprint (PM/Game Design, no code):** fill exact node ids,
   costs, prerequisites, grants, copy, migration and capstone/ascension rules.
   Output: this doc becomes catalog-complete and architect can mark code slice
   `ready`.
2. **Progression Architecture Slice:** migration/normalization tests, skill-tree
   catalog boundary and one hero vertical slice. Output: schema proven without
   broad data entry.
3. **Progression Data Slice A:** Chapter 2 heroes Зара/Кайос/Грим to depth 5.
   This is isolated data + skill materialization after schema lands.
4. **Progression Data Slice B:** Chapter 1 heroes parity and balance polish.
5. **Ascension Slice:** `Возвышение ветки` as post-capstone Essence sink, only
   after depth-5 trees are stable and Chapter 2 balance anchors are checked.

## Тест-кейсы

- [ ] У каждого героя ветки доведены до глубины 5 или явно задокументировано, почему ветка короче.
- [ ] У каждого героя есть минимум 2 осмысленных маршрута прокачки.
- [ ] ★-узел открывает соответствующее условие/действие в редакторе.
- [ ] Атрибутный passive node отображается как атрибут, без лишнего названия.
- [ ] Старые сейвы с усечёнными деревьями мигрируют без потери вложенных очков.
- [ ] Новые active skills доступны в бою и могут использоваться скриптом.
- [ ] Если вводится «Возвышение», нехватка Эссенции корректно блокирует покупку, а цена растёт.
