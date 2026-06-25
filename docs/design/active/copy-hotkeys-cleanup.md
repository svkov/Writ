---
priority: P1
epic: pre-show-validation
tags: [ux, content, editor]
size: M
status: ready
---

# copy-hotkeys-cleanup — Уборка технических текстов и хоткеев перед показом

## Проблема

В UI остались технические термины, которые пугают новичка: «arbitration», «v3 script», «resolver», «compat-only». Stale hotkey copy (`Z/X`) формально убран, но нужен финальный аудит всех player-facing поверхностей. Это трение на ступени `→редактор`, повторяющееся в 4+ отчётах (F-4, F-67, F-68/F-69, F-81, F-83).

Сигналы: owner PT 2026-06-24 sprint47-followup (#1-#4, #6), sprint49-followup (#4, #6); aknika PT 2026-06-17 (#8, #9, #21).

## Гипотеза и success-метрика

Верим, что замена технических терминов на понятные русские объяснения и финальный аудит hotkey copy уберут повторяющееся трение новичка → меньше «что такое arbitration / v3» на dogfooding. Проверим: на проходе owner не встречает технических id в UI; E2E на отсутствие «arbitration»/«v3» в player-facing text зелёный.

## Решение

### 1. Analyzer/flow copy — убрать технический жаргон (F-81, F-83)

- `scriptRuleAnalyzer.ts:196` — `«может проиграть arbitration из-за кулдауна»` → `«может уступить другому действию, пока скилл на кулдауне. Добавь условие "скилл готов".»`
- `flowRenderer.ts:getArbitrationReasonLabel` (line 13-26):
  - `selected: 'выбрано resolver-ом'` → `«выбрано как основное действие»`
  - `same_rank_tie_by_rule_order: 'одинаковый ранг: выбран порядок карточек'` → `«несколько действий подходят — выбрано первое по порядку»`
  - `switch_target_unsupported_v3: 'switch_target не исполняется в v3'` → `«смена цели тут не нужна — приоритеты заданы выше»`
- `flowRenderer.ts:115` — `Compat v${script.version}` → `«Старый формат: правила выполняются по очереди»` (оставить migration banner для технических случаев).
- `flowRenderer.ts:125` — `«v3 проверит все карточки и выберет одно действие»` → `«Все карточки проверяются независимо, выполняется одно действие за тик»`.
- `scriptEditorControls.ts:createRuleArbitrationNote` (line 283-293) — убрать `v3` из текста: `«За один тик герой выполняет одно действие. Все карточки проверяются независимо...»`.
- `scriptRuleAnalyzer.ts:188` — `«В v3 цель выбирают P1/P2...»` → `«Цель выбирают приоритеты (P1, P2...), а не действие "Сменить цель". Это правило останется для старых скриптов.»`.
- `scriptRuleAnalyzer.ts:298` — `«wait в v3 сработает только...»` → `«Ожидание сработает, только если нет исполнимой атаки или приёма.»`.
- `scriptRuleAnalyzer.ts:312` — `«Несколько v3-правил...»` → `«Несколько правил с тем же условием хотят активное действие в один тик. Выберется одно, причина показана в бою.»`.

### 2. Compat migration banner — оставить техническим (F-83 partial)

`scriptEditorControls.ts:createCompatMigrationBanner` (line 295-341) — это легитимная migration UI для v1/v2 → v3 preview. Оставить `COMPAT SCRIPT v${version}` как есть — это не player-facing copy, а dev/migration diagnostic. Но проверить, что он не показывается обычному новичку (только при загрузке legacy script).

### 3. Hotkey copy audit (F-67, F-68, F-69)

- `hotkeys.ts` (весь файл) — уже registry. Проверить, что все player-facing hints идут через `getBattleHotkeyHintCopy()` / `getHeroSelectionHintCopy()` и т.д.
- `index.html:#battle-hotkey-hint` (line 723-725) — статичный текст `Space — атака | Tab / клик — цель | 1-5 — герои | Q-T — навыки`. Заменить на пустой placeholder, который заполняется через `uiManager.syncHotkeyCopy()` (line 292-295), чтобы не было рассинхрона при первой загрузке.
- `uiManager.ts:syncHotkeyCopy` (line 292-295) — расширить: синхронизировать не только `#battle-hotkey-hint`, но и любые другие hotkey-hint элементы (аудит через grep `Space|Tab|Digit|Key` в `*.html` и `*.ts` player-facing).
- E2E `sprint48.spec.ts:43-65` уже проверяет отсутствие `Z/X`, `Q/W/E` как tab hints. Добавить проверку отсутствия `arbitration`, `v3` в player-facing text.

### 4. Стат/термин consistency (F-4, часть)

Это пересекается с `text-registry-and-plain-language` (L, backlog ready), но минимальный проход можно сделать сейчас: проверить, что `ATK`/`DEF`/`HP`/`CD` не встречаются в player-facing descriptions без пояснения. Если находки единичные — поправить на `Урон`/`Защита`/`Здоровье`/`восстановление`. Полный registry — отдельный спринт.

## Реализация

- `src/core/scriptRuleAnalyzer.ts` — copy в warnings/messages.
- `src/ui/flowRenderer.ts` — getArbitrationReasonLabel, compat banner, explanation copy.
- `src/ui/scriptEditorControls.ts` — createRuleArbitrationNote copy.
- `index.html` — `#battle-hotkey-hint` placeholder, убрать статичный hotkey text.
- `src/ui/uiManager.ts` — syncHotkeyCopy расширить.
- `src/core/hotkeys.ts` — аудит, что все hint copy идут через registry.
- `src/tests/hotkeys.test.ts` — добавить assertions на отсутствие `arbitration`/`v3` в player-facing copy.

## Что НЕ делаем

- Не строим общий text registry / i18n — это `text-registry-and-plain-language` отдельным спринтом.
- Не переписываем сюжетные реплики персонажей.
- Не меняем `e.code` routing и физические хоткеи.
- Не трогаем compat migration banner (он для legacy скриптов, не для новичков).
- Не делаем полный copy-pass всех строк — только технические термины и hotkey audit.

## Тест-кейсы

- [ ] В player-facing UI нет слова «arbitration», «resolver», «v3» (кроме compat migration banner для legacy scripts).
- [ ] Analyzer warning про fallback читается по-русски без технических терминов.
- [ ] Flow explanation показывает понятные причины («выбрано как основное действие», не «selected by resolver»).
- [ ] `#battle-hotkey-hint` при первой загрузке показывает актуальные клавиши из registry, не статичный текст.
- [ ] E2E `sprint48` copy checks остаются зелёными.
- [ ] Новый E2E/assertion: в player-facing text нет `arbitration`/`v3`/`resolver`.

## Архитектурный план

- **Затронутые системы:** `src/core/scriptRuleAnalyzer.ts` (warning/message copy), `src/ui/flowRenderer.ts` (`getArbitrationReasonLabel`, compat banner, explanation copy), `src/ui/scriptEditorControls.ts` (`createRuleArbitrationNote` copy), `src/core/hotkeys.ts` (registry audit), `src/ui/uiManager.ts` (`syncHotkeyCopy` расширить), `index.html` (`#battle-hotkey-hint` placeholder).
- **Границы:**
  - **Все copy идут через существующие модули, без локальных строк.** `getArbitrationReasonLabel` в `flowRenderer.ts` остаётся единственным источником reason labels — Sprint 50 пишет новые reason entries, Sprint 51 правит тексты в нём же. Не дублировать reason copy в `scriptRuleAnalyzer.ts` или `scriptEditorControls.ts`.
  - **`hotkeys.ts` остаётся единственным hotkey text registry.** Player-facing hint copy не хардкодит физические клавиши (`Space`, `Tab`, `Digit1`) в `index.html`, `uiManager`, `arenaPrepScreen`, `nodeEditor`. Решение decision-log 2026-06-24 «UI onboarding uses shared hotkey text»: display labels берутся из `getBattleHotkeyHintCopy()` / `getHeroSelectionHintCopy()` / `getSkillSlotHotkeyLabel()` и т.д.
  - **`index.html:#battle-hotkey-hint` становится placeholder.** Текущий статичный text `Space — атака | Tab / клик — цель | 1-5 — герои | Q-T — навыки` удаляется; элемент заполняется через `uiManager.syncHotkeyCopy()` при загрузке. Это убирает рассинхрон при первой отрисовке (до вызова `syncHotkeyCopy`).
  - **Compat migration banner НЕ трогать.** `createCompatMigrationBanner` (`scriptEditorControls.ts:295`) с текстом `COMPAT SCRIPT v${version}` — это migration diagnostic для legacy v1/v2 scripts, не player-facing для новичка. Новички его не видят (только при загрузке legacy script). Убираем жаргон из player-facing copy, но не из migration diagnostic.
  - **Не строим общий text registry / i18n.** Это `text-registry-and-plain-language` отдельным спринтом (decision-log 2026-06-21 «Text registry branch abandoned»). Sprint 51 — точечная замена технических терминов, не введение нового домена.
  - **Не трогать физические хоткеи и `e.code` routing** (decision-log 2026-06-22 «Manual combat has one active battle entity»): меняются только display labels, не `inputSystem`.
- **Новые/общие модули:** новых `src/`-файлов НЕ создаётся. `hotkeys.ts` уже registry; `getArbitrationReasonLabel` уже общий helper. Sprint 51 правит содержимое существующих модулей.
- **Последовательность:**
  1. **51.1 (F-81/F-83 analyzer/flow copy)** — правки текстов в `scriptRuleAnalyzer.ts`, `flowRenderer.ts`, `scriptEditorControls.ts`. Делать первым: Sprint 50 добавил новые reason entries / rejected labels, Sprint 51 их чистит. Зависит от merge Sprint 50 (см. sequential спринтов ниже).
  2. **51.2 (F-67/F-68/F-69 hotkey copy audit)** — `index.html` placeholder + `uiManager.syncHotkeyCopy` расширить + `hotkeys.ts` audit. Независим от 51.1.
  3. **51.3 (F-4 стат/термин consistency)** — минимальный проход: `ATK`/`DEF`/`HP`/`CD` → русские описания в player-facing text. Независим.
  4. **51.4 (E2E assertions)** — после 51.1-51.3: добавить проверки отсутствия `arbitration`/`v3`/`resolver` в player-facing text.
- **Параллелить можно:** 51.1, 51.2, 51.3 — независимы по файлам (51.1: analyzer/flow/editor copy; 51.2: hotkeys/index.html; 51.3: stat terms в descriptions). 51.4 — после всех.
- **Нельзя делать:**
  - Не создавать новый `src/core/textRegistry.ts` или `src/content/texts.ts` (abandoned decision-log 2026-06-21).
  - Не вводить i18n / language switching.
  - Не менять физические хоткеи в `inputSystem.ts` (`e.code` routing неприкосновенен).
  - Не трогать `createCompatMigrationBanner` / `COMPAT SCRIPT v${version}` — это migration diagnostic.
  - Не переписывать сюжетные реплики персонажей (`narrativeManager.ts`).
  - Не дублировать reason labels в нескольких модулях — `getArbitrationReasonLabel` остаётся единственным источником.
  - Не менять logic/behavior — только copy. Если copy-правка вскрывает баг (например, warning показывает не тот reason) — это отдельная задача, не чинить в этом спринте.
- **Документация:**
  - Не обновлять `ARCHITECTURE.md` (нет новых модулей/инвариантов).
  - Не добавлять в decision-log (нет нового долгоживущего инварианта — `hotkeys.ts` как registry уже зафиксирован в decision-log 2026-06-24).
  - После реализации этот design-doc переезжает в `docs/design/reference/`.
- **Архитектурные тесты/guardrails:**
  - `src/tests/hotkeys.test.ts`: assertions на отсутствие `arbitration`/`v3`/`resolver` в player-facing copy, возвращаемом `getBattleHotkeyHintCopy()`, `getArbitrationReasonLabel()` и другими hotkey/reason helpers.
  - E2E `sprint48.spec.ts`: copy checks на отсутствие `Z/X`, `Q/W/E` как tab hints остаются зелёными; добавить assertions на отсутствие `arbitration`/`v3`/`resolver` в видимом text `#battle-script-flow`, `#battle-hotkey-hint`, analyzer warnings.
  - Regression: compat migration banner (`[data-legacy-compat]`) НЕ должен попасть под assertion «нет v3» — он для legacy scripts.

## Открытые вопросы

- Нужно ли оставить `COMPAT SCRIPT v${version}` banner или тоже переименовать? Решение: оставить — это migration diagnostic, не player-facing.
- F-4 (стат/термин consistency) — делать минимальный проход сейчас или полностью в `text-registry-and-plain-language`? Решение: минимальный сейчас, полный registry отдельно.
