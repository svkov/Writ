---
priority: P1
epic: pre-show-validation
tags: [balance, progression, ui]
size: M
status: ready
---

# balance-progression-gate — Сгладить стену сложности и направить к усилению

## Проблема

Игрок доходит до Крепости (L4/L6) и упирается в резкую стену: скачок сложности без подсказки, что надо усилиться в мастерской/на арене. L2 тоже сложен для новичка до уверенного понимания редактора. После боя primary CTA «К следующему бою» выглядит вторичным, игрок не понимает, куда идти. В prep старт боя требует скролла правой панели, «запуск скрипта» путается со стартом боя.

Сигналы: F-27 (aknika, lorwok — 2 отчёта), F-53 (lorwok — стена Крепости), F-55 (lorwok, owner — 2 отчёта), F-32 (aknika, lorwok — 2 отчёта), F-54 (lorwok), F-11 (aknika, lorwok, sprint31 — 3 отчёта). Все бьют по ступеням `→редактор` и `→конец Гл.1`.

## Гипотеза и success-метрика

Верим, что смягчение L2, явный progression-gate перед Крепостью (подсказка про арену/мастерскую), явный primary CTA после боя и стабилизация скролла prep дадут игроку понятный путь усиления → выше доходимость до конца Гл.1. Проверим: на dogfooding owner доходит до конца Гл.1 без «застрял и не понял, что делать»; в аналитике `first_auto_win → chapter1_complete` конверсия выше.

## Решение

### 1. Смягчить L2 (F-27)

`levelManager.ts:LEVELS` L2 (line 217-239): Громила (hp 145, atk 17) + Лекарь (hp 90, heal 22%/3.6s). Для новичка без приоритетов Лекарь неубиваем.

- Снизить Лекарь heal до ~15-18% или увеличить кулдаун до ~4.5с.
- Или убрать Лекаря из L2, оставить его на L3 (где игрок уже понимает приоритеты).
- Проверить, что L2 остаётся обучающим (учит менять цель), но не блокирующим. Свериться с `chapter1-l2-onboarding-balance.md` (reference).

### 2. Progression gate перед Крепостью (F-53, F-32)

L4 «Крепость» (line 268-301): 2 Громилы + 2 Лекаря. L6 (line 341-388): 2 Громилы + Колдун + 2 Лекаря. `defeatHint` есть, но нет подсказки «иди в мастерскую/арену».

- В `defeatHint` Крепости добавить: «Если застрял — загляни в Мастерскую: прокачай приёмы или экипировку. Или сразись на Арене для опыта.»
- Перед первым сложным уровнем после L2 — добавить `narrativeManager` диалог-подсказку: «Враги стали сильнее. В Мастерской можно усилить героев, а Арена даёт опыт без риска потерять прогресс.»
- В `postBattleRewards.ts:nextStep` (line 358-363) — если игрок проиграл 2+ раза на одном уровне, `primaryLabel` менять на «В мастерскую» (даже без `nextWorkshopAction`), с `description` про усиление.

### 3. Primary CTA после боя (F-54)

`postBattleOverlay.ts:primaryButton` (line 406-413): `background:#3498db`. Рядом `statsButton` (line 371-379), `replayButton` (line 381-403) — визуально конкурируют.

- Сделать `primaryButton` визуально доминантным: больше, контрастнее, `min-width`, возможно отдельная строка.
- `statsButton`/`replayButton` — secondary styling (border, прозрачный фон).
- Если `primaryLabel === 'К следующему бою'` — добавить подсказку под кнопкой: «Не забывай: Мастерская и Арена помогают усилиться».

### 4. Старт боя без скролла prep (F-55)

`arenaPrepScreen.ts:render` (line 368-...): `flow.innerHTML = ''` (line 377), пересоздаёт DOM → скролл сбрасывается. `startBtn` (line 425-439) в `topRow` — сверху, но если priorities/rules длинные — может быть ниже скролла.

- `startBtn` всегда в верхней видимой зоне: sticky position или вынести в fixed header правой панели.
- «Запуск скрипта» — проверить, что устаревшая кнопка убрана (F-65, Sprint 46 done). Если остался визуальный след — убрать.

### 5. Стабилизация скролла prep (F-11)

`arenaPrepScreen.ts:handlePartyCardClick` (line 360-366): `render()` сбрасывает `#battle-script-flow` scrollTop. `nodeEditor.ts:selectCharacter` (line 182-195) сбрасывает `#tab-script` scrollTop.

- Перед `render()`/`innerHTML = ''` сохранять `scrollTop` контейнера, после — восстанавливать.
- Или: не пересоздавать весь DOM при смене персонажа, а точечно обновлять только изменившиеся части (diff-style). Решение: сохранить/восстановить scrollTop — проще и достаточно.
- Сделать scrollbar видимым: CSS `::-webkit-scrollbar` styling, чтобы игрок видел, что есть скролл.

## Реализация

- `src/core/levelManager.ts` — L2 enemy stats, Крепость defeatHint, narrative hooks.
- `src/core/narrativeManager.ts` — диалог перед Крепостью (если есть narrative система).
- `src/core/postBattleRewards.ts` — nextStep primaryLabel logic при проигрышах.
- `src/ui/postBattleOverlay.ts` — primaryButton styling, secondary buttons.
- `src/ui/arenaPrepScreen.ts` — startBtn sticky, scroll restore.
- `src/ui/nodeEditor.ts` — scroll restore при смене персонажа.
- `index.html` — CSS scrollbar styling, `#battle-script-flow`.

## Что НЕ делаем

- Не переписываем баланс всей Главы 1 — точечно L2 и подсказки перед Крепостью.
- Не добавляем новые уровни/главы.
- Не меняем reward amounts/loot tables.
- Не строим новую narrative систему — используем существующую.
- Не трогаем combat engine/skill definitions.

## Тест-кейсы

- [ ] L2: новичок проходит без обязательного приоритета (Лекарь не бесконечно хилит).
- [ ] Перед первым сложным уровнем после L2 — подсказка про Мастерскую/Арену.
- [ ] При поражении на Крепости 2+ раза — primary CTA становится «В мастерскую».
- [ ] `defeatHint` Крепости упоминает Мастерскую/Арену.
- [ ] После боя primary CTA визуально доминирует над stats/replay.
- [ ] Кнопка «В бой» в prep всегда видна без скролла.
- [ ] Смена персонажа в prep не сбрасывает скролл `#battle-script-flow` / `#tab-script`.
- [ ] Scrollbar виден в prep-панелях.

## Архитектурный план

- **Затронутые системы:** `src/core/levelManager.ts` (`LEVELS` L2 enemy stats, L4/L6 `defeatHint`/`victoryHint`), `src/core/postBattleRewards.ts` (`nextStep`/`primaryLabel` logic при проигрышах — НОВОЕ состояние loss-streak), `src/core/narrativeManager.ts` (dialog перед Крепостью), `src/ui/postBattleOverlay.ts` (`primaryButton` styling), `src/ui/arenaPrepScreen.ts` (`startBtn` sticky, scroll restore), `src/ui/nodeEditor.ts` (scroll restore при смене персонажа), `index.html` (CSS scrollbar styling, `#battle-script-flow`).
- **Границы:**
  - **Не менять level catalog structure.** `LEVELS: LevelDef[]` в `levelManager.ts:200` остаётся как есть: те же id, biome, objectives, enemies layout. Меняются только stats (L2 Лекарь heal/cooldown) и hint-строки (`defeatHint`/`victoryHint`). Не добавлять новые уровни, не менять xpReward/essenceReward, не менять enemy roster уровня.
  - **Свериться с `chapter1-l2-onboarding-balance.md` (reference).** L2 — обучающий уровень «меняй цель на Лекаря». Снижение Лекаря не должно убивать обучающий смысл. Решение: снизить heal value или увеличить cooldown, не убирать Лекаря (он остаётся на L3+ где игрок уже понимает приоритеты).
  - **F-53/F-32 progression gate — hints, не mandatory gate.** Decision-log 2026-06-22 «Chapter 1 main path is linear; arena is not a mandatory progression gate»: Крепость остаётся main-path check, `defeatHint` добавляет подсказку про Мастерскую/Арену, но **не делает арену обязательной**. `recommendedNextAction` может советовать, но не блокирует.
  - **F-54 «primary CTA при 2+ проигрышах» — НОВОЕ состояние loss-streak.** Сейчас `levelManager.ts:1432` берёт `nextWorkshopAction = roster.getNextWorkshopActionable()` и ставит `primaryLabel: 'В мастерскую'` только если есть actionable workshop upgrade. Нужно добавить отслеживание consecutive losses на уровне и менять `primaryLabel` на «В мастерскую» при 2+ проигрышах, **даже без `nextWorkshopAction`**. Это новая сущность в Progression/Profile domain — см. «Новые/общие модули».
  - **F-55/F-11 scroll stabilization — layout, не бизнес-логика.** `arenaPrepScreen.render()` пересоздаёт DOM (`flow.innerHTML = ''`), сбрасывая `scrollTop`. Решение: save/restore `scrollTop` перед/после `innerHTML = ''`. Это Presentation-domain правка, не новая view-model. Decision-log 2026-06-21 «Arena-prep layout ownership split»: `arenaPrepScreen` владеет бизнес-логикой prep, `uiManager`+`index.html` — layout containers. Scroll restore живёт в `arenaPrepScreen`/`nodeEditor` (они владеют своими render-циклами).
  - **F-54 `postBattleOverlay` styling** — `primaryButton` доминантный, `statsButton`/`replayButton` secondary. Это Presentation-domain правка в `postBattleOverlay.ts`, не новая кнопка/CTA.
- **Новые/общие модули:**
  - **Отслеживание loss-streak** — НОВАЯ сущность в Progression/Profile domain (`roster.ts` или `levelManager.ts`). Контракт: `consecutiveLossesByLevel: Record<number, number>` (или `lossStreak: { levelId, count }[]`), сбрасывается при победе на этом уровне. Persistится в `automate_rpg_roster_v1` (owner: Progression/Profile). НЕ хранить в `postBattleRewards.ts` (он Rewards domain, не владеет profile state) и НЕ в `postBattleOverlay.ts` (Presentation).
  - Новых `src/`-файлов НЕ создаётся. `narrativeManager.ts` уже существует (decision-log не запрещает расширять `NARRATIVES`).
- **Последовательность:**
  1. **52.1 (F-27 L2 balance)** — `levelManager.ts` L2 Лекарь stats. Изолированная правка, делать первой (не зависит от других).
  2. **52.5 (F-11 scroll stabilization)** — `arenaPrepScreen.ts`/`nodeEditor.ts` scroll restore + `index.html` scrollbar CSS. Независим, делать раньше 52.4 (стабильный scroll нужен для проверки 52.4).
  3. **52.4 (F-55 startBtn sticky)** — `arenaPrepScreen.ts` sticky + проверить устаревшую «Запустить». Зависит от 52.5 (scroll context стабилен).
  4. **52.3 (F-54 primary CTA styling)** — `postBattleOverlay.ts` button styling. Независим.
  5. **52.2 (F-53/F-32 progression gate)** — `levelManager.ts` defeatHint + `narrativeManager.ts` dialog + `postBattleRewards.ts`/`levelManager.ts` loss-streak logic. Делать последним: самая кросс-доменная (Progression + Content + Rewards + Narrative).
- **Параллелить можно:** 52.1 (L2 stats), 52.3 (CTA styling), 52.5 (scroll) — независимы по файлам. 52.4 зависит от 52.5. 52.2 зависит от loss-streak сущности (новая), делать после её введения.
- **Нельзя делать:**
  - Не менять `LEVELS` structure (id, biome, objectives, enemy layout) — только stats/hints.
  - Не делать арену обязательной (decision-log 2026-06-22 «Chapter 1 main path is linear»).
  - Не менять reward amounts/loot tables (xpReward/essenceReward неприкосновенны).
  - Не добавлять новые уровни/главы.
  - Не строить новую narrative систему — `narrativeManager.ts` уже существует, расширять `NARRATIVES` record.
  - Не трогать combat engine/skill definitions (это Sprint 50 / core domain).
  - Не хранить loss-streak в `postBattleRewards.ts` или `postBattleOverlay.ts` — owner Progression/Profile (`roster.ts`/`levelManager.ts`).
  - Не вводить mandatory grind gate перед Крепостью — только hints.
- **Документация:**
  - Обновить `docs/ARCHITECTURE.md` «Ростер персонажей» раздел: добавить `consecutiveLossesByLevel` как новое persist-поле в `automate_rpg_roster_v1` (Progression/Profile domain).
  - `docs/architecture/domain-map.md` Persistence section: добавить `consecutiveLossesByLevel` с owner Progression/Profile.
  - После реализации этот design-doc переезжает в `docs/design/reference/`.
- **Архитектурные тесты/guardrails:**
  - `src/tests/levelManager.test.ts`: L2 Лекарь heal value/cooldown соответствует новым stats; L2 остаётся проходимым без обязательного priority (обучающий смысл сохранён).
  - `src/tests/levelManager.test.ts`: `defeatHint` Крепости (L4) содержит упоминание Мастерской/Арены.
  - `src/tests/roster.test.ts` (или `levelManager.test.ts`): `consecutiveLossesByLevel` инкрементируется при проигрыше, сбрасывается при победе на этом уровне, persistится в `automate_rpg_roster_v1`.
  - `src/tests/levelManager.test.ts`: при 2+ проигрышах на уровне `primaryLabel` становится «В мастерскую», даже если `getNextWorkshopActionable()` возвращает null.
  - E2E: primary CTA визуально доминирует (size/contrast); `startBtn` виден без скролла; смена персонажа не сбрасывает scroll.

## Открытые вопросы

- L2: снизить Лекаря или убрать? Решение: снизить (оставить обучающий смысл «меняй цель»), свериться с reference doc.
- Narrative dialog перед Крепостью: есть ли готовая narrative система? Проверить `narrativeManager.ts`. Если нет — ограничиться `defeatHint`/`victoryHint`.
- **Решение по narrative:** `narrativeManager.ts` существует и имеет `before_level` trigger. Добавить entry в `NARRATIVES` для узла перед Крепостью (L4) с подсказкой про Мастерскую/Арену. Не строить новую систему.
