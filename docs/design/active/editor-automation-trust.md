---
priority: P1
epic: pre-show-validation
tags: [ui, editor, combat]
size: L
status: ready
---

# editor-automation-trust — Доверие к скрипту и стабильность editor/flow

## Проблема

Игрок доходит до редактора, но не может увидеть, что скрипт делает, и не доверяет ему: flow panel прыгает при перерисовке, первый automation overlay указывает на скрытый UI, analyzer warning не даёт quick-fix, валидное на вид правило не диагностируется как нерабочее, action-условие не наследует цель. Это главный разрыв на ступени `→редактор → авто-победа`: игрок борется с формальной моделью редактора вместо «я написал логику, и она победила».

Сигналы: F-78, F-79, F-80, F-57/F-28, F-71, F-74, F-75, F-76, F-77, F-41 — owner (PT 2026-06-24 sprints43-46, sprint47, sprint49) + lorwok (PT 2026-06-22). Все бьют по одной ступени воронки и усиливают друг друга.

## Гипотеза и success-метрика

Верим, что стабильный flow panel, рабочий guided overlay, quick-fix для analyzer warning и диагностика «почему правило не сработало» дадут игроку увидеть работу скрипта и довериться ему → выше доходимость до первой авто-победы.

Проверим: на dogfooding-проходе owner не спотыкается о «зачем прыгает панель» / «куда нажимать» / «почему не работает»; в аналитике `editor_opened → first_auto_win` конверсия выше, чем до спринта. Контр-сигнал: визуально стабильно, но правило всё ещё не срабатывает без ручного нажатия → проблема глубже в engine, не в UI.

## Решение

### 1. Стабильный battle flow panel (F-78)

`#battle-script-panel` (index.html:422-437) `width: 220px` — слишком узкая, flow content переносится. `#battle-script-flow` (index.html:443-449) `overflow-y:auto`, но reject notes меняют высоту row при показе/скрытии → панель прыгает.

- Увеличить `#battle-script-panel` ширину в бою до ~280-300px (или сделать min-width).
- В `flowRenderer.ts:renderRuleFlow` (line 28-104) резервировать место под reject note: вместо `display:none`/`''` держать `min-height` строки или render note в фиксированной полосе снизу row, не меняя высоту.
- В `uiManager.ts:tickBattleScriptHighlights` (line 485-563) не менять `note.style.display` каждый тик — оставлять note видимым в зарезервированной зоне; менять только содержимое/стиль.

### 2. Рабочий first automation overlay (F-79)

`arenaPrepScreen.ts:syncSkillAutomationLesson` (line 263-358): overlay затемняет `[data-lesson-dim]` `rgba(0,0,0,0.58)` + `[data-lesson-pointer]` `box-shadow:0 0 0 9999px rgba(0,0,0,0.12)` — двойное затемнение. `getLessonTarget` (line 257-261) возвращает `.tab-btn[data-tab="script"]`, но если target ниже скролла — `rect` пустой, overlay центрируется, скролл не происходит.

- При показе overlay: `scrollIntoView({ behavior:'smooth', block:'center' })` для target, дождаться окончания скролла перед показом рамки.
- Подсветка: убрать двойное затемнение; `[data-lesson-pointer]` рамка поверх затемнённого слоя, не добавлять второй `rgba(0,0,0,0.12)`.
- Временное расширение нижней панели `#bottom-bar` (index.html:164-175, `180px`) на время lesson до ~260px, вернуть после завершения.

### 3. Analyzer quick-fix и consistency (F-80)

`scriptRuleAnalyzer.ts:analyzeRule` (line 281-293): warning `v3-missing-attack-fallback` проверяет `isAnyEnemyExistsCondition` (`subject === 'any_enemy' && predicate === 'exists'`), но `ruleTemplates.ts:createBasicAttackScript` (line 42-56) создаёт default rule с `subject === 'current_enemy'`. Warning не снимается.

- Унифицировать: default rule должен использовать `any_enemy exists` (как ожидает analyzer), либо analyzer должен принимать `current_enemy exists` как fallback. Решение: `any_enemy exists` — это правильная семантика fallback, согласуется с F-41 (наследовать цель из условия).
- Добавить quick-fix кнопку к warning `v3-missing-attack-fallback`: `applyLabel: 'Добавить атаку по любому врагу'`, добавляет правило `any_enemy exists → attack` в конец списка. В `scriptEditorControls.ts:appendRuleAnalyzerFeedback` (line 651-703) рендерить warning с кнопкой, если есть `warning.applyLabel`.

### 4. Диагностика «почему правило не сработало» (F-57/F-28)

`scriptEngine.ts:evaluateScript` (line 970-975): если `!selectedAction`, пишет `recordScriptSilence`, но не объясняет почему. `flowRenderer.ts:updateFlowExecutionExplanation` (line 199-215) показывает `matchedCount` и `rejectedCandidates.length`, но не конкретные reason. `uiManager.ts:tickBattleScriptHighlights` (line 546-556) показывает reject note только если `step.conditionMet`.

- В `flowRenderer.ts:updateFlowExecutionExplanation` добавить список rejected candidates с `reason` label (не технический id, а «скилл на кулдауне», «нет валидной цели» — см. F-81 copy pass).
- Если правило matched, но action rejected — показывать reason рядом с правилом в flow view, не только в explanation panel.
- В `scriptRuleAnalyzer.ts:analyzeRule` добавить статическую диагностику: если правило `use_skill X ready → use_skill X`, но скилл никогда не готов на этом персонаже (нет такого скилла) — warning «этот герой не владеет скиллом X».

### 5. Priority label обновление (F-71)

`scriptEditorControls.ts:createEditablePriorityList` (line 111-247): preview label (line 184-189) обновляется только при создании row. При смене selector (line 164-168, 177-181) `priority.label = undefined`, вызывается `onChange()`, но preview не обновляется инкрементально — только полный rerender.

- В handler change selector/value: после `priority.label = undefined` немедленно обновить `preview.textContent = getTargetPriorityLabel(priority, index, enemyNames)`, не ждать полный rerender.

### 6. Editor autogrow (F-74)

`scriptEditorControls.ts:autogrowUseSkillActionFromCondition` (line 350-374): `canAutogrow` true только если action `attack`/`wait` или `use_skill` без skillId. Если action уже `use_skill` с другим skillId — не срабатывает.

- Расширить: если condition меняется на `skill X ready`, а action `use_skill Y` (Y ≠ X), предлагать autogrow через suggestion chip «Заменить на {skill X}», а не молча. Текущее поведение корректно (не перезаписывает выбор игрока), но не предлагает альтернативу.

### 7. Suggestion chips content-width (F-75)

`scriptEditorControls.ts:appendRuleAnalyzerFeedback` (line 681-701): row `display:inline-flex;width:fit-content;max-width:100%`. Но parent panel `flex-basis:100%` растягивает. Проверить, что row не наследует `width:100%` от родителя. Если наследует — явно `width:auto` на row.

### 8. Script-tab → battle scene highlight sync (F-76)

`nodeEditor.ts:selectCharacter` (line 182-195) вызывает `onCharacterSelected?.(member.entityId)`, `main.ts:184-187` вызывает `focusPartyMember(charId)`, `renderSystem.ts:181` рендерит `isSelectedAlly`. E2E `sprint48.spec.ts:162-187` проверяет это. Если тест проходит — F-76 уже реализован; перепроверить вручную и закрыть пункт. Если не работает в prep-контексте — проверить, что `focusPartyMember` вызывается из prep script tab, а не только из battle.

### 9. Combat log attached + collapsed (F-77)

`combatLogPanel.ts:init` (line 23) `document.getElementById('bottom-bar')?.appendChild`. `show` (line 39-46) `expanded = false`. E2E `sprint48.spec.ts:189-208` проверяет. Если тест проходит — F-77 уже реализован; перепроверить и закрыть.

### 10. Action наследует цель из условия (F-41)

`scriptEngine.ts:createActionCandidate` (line 993-1038): для `attack` (line 1012-1016) `targetId` берётся из `TargetComponent`, не из condition. `battleSystem.ts:executeScriptAction` (line 299-333) `processBasicAttack(entity, ...)` — target из `TargetComponent`.

- В `createActionCandidate` для `attack`/`use_skill`: если условие rule содержит target selector (например `any_enemy with class mage exists`), использовать target из condition match, не из `TargetComponent`. `resolvePriorityTarget` (line 1123-1166) уже выбирает target по priorities — расширить, чтобы condition-matched target имел приоритет.
- Это потенциально конфликтует с `parallel-default-rule-semantics` (Sprint 49 done). Проверить, что не ломает arbitration.

## Реализация

- `index.html` — `#battle-script-panel` width, `#bottom-bar` height, `#battle-script-flow` scrollbar styling.
- `src/ui/flowRenderer.ts` — renderRuleFlow stable height, updateFlowExecutionExplanation rejected reasons, getArbitrationReasonLabel copy (часть переезжает в Sprint 51).
- `src/ui/uiManager.ts` — tickBattleScriptHighlights не прыгает.
- `src/ui/arenaPrepScreen.ts` — syncSkillAutomationLesson scrollIntoView, затемнение, временный panel resize.
- `src/core/scriptRuleAnalyzer.ts` — fallback warning consistency, quick-fix applyLabel, «скилл не готов» static diagnostic.
- `src/core/ruleTemplates.ts` — createBasicAttackScript `any_enemy` вместо `current_enemy`.
- `src/ui/scriptEditorControls.ts` — warning quick-fix кнопка, priority label increment update, autogrow suggestion, chips width.
- `src/core/scriptEngine.ts` — createActionCandidate target from condition, rejectedCandidates reason labels.
- `src/core/battleSystem.ts` — executeScriptAction target from condition (с осторожностью, не ломать Sprint 49).

## Что НЕ делаем

- Не переписываем script engine или arbitration модель — точечные правки diagnosis/target inheritance.
- Не трогаем parallel-default-rule-semantics (Sprint 49 done).
- Не делаем полный text registry (это Sprint 51) — только минимальный copy для诊断/reject labels.
- Не добавляем новые скиллы/контент/баланс (это Sprint 52).
- Не переписываем flow renderer с нуля — точечная стабилизация.

## Тест-кейсы

- [ ] Во время боя flow panel не прыгает: reject note появляется в зарезервированной зоне, не меняя высоту row.
- [ ] `#battle-script-panel` шире 250px, переносов строк меньше.
- [ ] First automation overlay: target виден без скролла, скролл не лагает, нет двойного затемнения.
- [ ] Analyzer warning «нет fallback» предлагает quick-fix «Атаковать любого врага»; после применения warning снимается.
- [ ] Default rule `any_enemy exists → attack` снимает warning без ручных действий.
- [ ] Если правило matched, но action rejected — в explanation panel видна причина («скилл на кулдауне», «нет валидной цели»).
- [ ] Priority label обновляется сразу при смене selector, без полного rerender.
- [ ] При выборе `если skill X ready` в `то` автоматически появляется `use skill X` (или suggestion chip, если action уже занят другим скиллом).
- [ ] Suggestion chips по ширине контента, кнопка «Применить» рядом.
- [ ] Выбор персонажа во вкладке «Скрипт» в prep синхронизирует yellow highlight на battle scene (или подтверждено закрыто тестом).
- [ ] Combat log attached к bottom panel и свёрнут по умолчанию (или подтверждено закрыто тестом).
- [ ] Условие `любой враг класса маг существует → атаковать` направляет атаку в мага, не в текущую цель (если не ломает Sprint 49 arbitration).

## Архитектурный план

- **Затронутые системы:** `src/core/scriptEngine.ts` (F-41 target inheritance, rejected reasons), `src/core/scriptRuleAnalyzer.ts` (F-80 fallback consistency, quick-fix applyLabel, static diagnostic), `src/core/ruleTemplates.ts` (F-80 default rule `current_enemy` → `any_enemy`), `src/core/battleSystem.ts` (F-41 target plumbing, без изменения one-action budget), `src/ui/flowRenderer.ts` (F-78 stable height, F-57/F-28 rejected reasons), `src/ui/uiManager.ts` (F-78 `tickBattleScriptHighlights` stability), `src/ui/scriptEditorControls.ts` (F-71/F-74/F-75 priority label, autogrow, chips width, F-80 quick-fix button), `src/ui/arenaPrepScreen.ts` (F-79 overlay scroll/double-dim), `index.html` (F-78 panel width, F-79 bottom-bar height).
- **Границы:**
  - **Не создавать вторую систему target resolution.** `resolvePriorityTarget` остаётся единственным механизмом выбора default enemy target для `attack`/enemy-target `use_skill`. F-41 добавляет **condition-matched target как override только для action этого rule**, не как новый default target для entity. Контракт: `TargetComponent.targetId` остаётся canonical selected target (выбранный приоритетами); condition-matched target живёт в `ActionCandidateDebug.targetId` и передаётся в `ScriptAction` только если rule matched и action исполняется.
  - **Не менять Sprint 49 arbitration contract.** One-action-per-tick budget, resolver rank (`urgent_support > defense_control > offense_skill > basic_attack > wait`), `same_rank_tie_by_rule_order` — неприкосновенны. F-41 меняет **какой target у исполняемого action**, а не **сколько actions исполняется** или **какой action выигрывает arbitration**.
  - **F-78 `tickBattleScriptHighlights` остаётся read-only projection.** Текущая реализация читает `getLastEvaluationDebug` / `getLastEvaluatedPath` и меняет inline-стили. Это допустимо по Presentation domain invariant: UI не пересчитывает combat facts, а проецирует debug trace. Отдельный `FlowViewModel` НЕ нужен — это точечная стабилизация (reserved note zone, не `display:none` toggle), а не новая бизнес-логика. Если в будущем projection станет тяжёлой — тогда выносить, но сейчас это premature.
  - **F-80 default rule contract:** `createBasicAttackScript` меняет `condition.subject` с `current_enemy` на `any_enemy` (`predicate: 'exists'`). Это **не** ломает persisting scripts (v1/v2/v3 compat не трогается) и **не** ломает analyzer (`isAnyEnemyExistsCondition` уже ожидает `any_enemy exists`). Меняется только новая фабрика default scripts. Существующие сохранённые scripts не мигрируют.
  - **F-79 lesson overlay** остаётся в `arenaPrepScreen.syncSkillAutomationLesson` (Planning domain). Не выносить в отдельный onboarding-модуль — `roster.hasSeenSkillAutomationLesson()` уже единственный durable flag (decision-log 2026-06-24).
- **Новые/общие модули:** новых `src/`-файлов НЕ создаётся. Все правки в существующих модулях. `getArbitrationReasonLabel` в `flowRenderer.ts` — общий copy helper для reason labels (Sprint 51 будет править его тексты, не дублировать).
- **Последовательность:**
  1. **50.3 (F-80 fallback consistency)** — `ruleTemplates.ts` + `scriptRuleAnalyzer.ts` + quick-fix в `scriptEditorControls.ts`. Делать ПЕРВЫМ: это исправляет контракт default rule ↔ analyzer, на который опираются остальные пункты.
  2. **50.1 (F-78 flow panel stability)** — `flowRenderer.ts` reserved note zone + `uiManager.ts` tick stability + `index.html` panel width. Независим от engine-правок.
  3. **50.2 (F-79 overlay)** — `arenaPrepScreen.ts` scroll/dim. Независим.
  4. **50.4 (F-57/F-28 diagnosis)** — `flowRenderer.ts` rejected reasons + `scriptRuleAnalyzer.ts` static diagnostic. Зависит от 50.1 (reserved note zone уже есть).
  5. **50.5 (F-71/F-74/F-75 editor ergonomics)** — `scriptEditorControls.ts`. Независим.
  6. **50.6 (F-41 target inheritance)** — `scriptEngine.ts` + `battleSystem.ts`. Делать ПОСЛЕДНИМ и отдельно: самый рискованный, трогает arbitration-смежный код. Изолированная правка в отдельном коммите.
  7. **50.7 (F-76/F-77 confirm closed)** — только проверка E2E, не код.
- **Параллелить можно:** 50.1, 50.2, 50.5 — независимы по файлам и могут делаться параллельно после 50.3. 50.4 зависит от 50.1 (reserved note zone). 50.6 строго последним, отдельным dev-проходом.
- **Нельзя делать:**
  - Не вводить `rule.actionPriority` поле в v3 UI (Sprint 49 оставил `same_rank_tie_by_rule_order` как deterministic tie-breaker).
  - Не создавать `FlowViewModel` / `FlowProjectionService` — текущий read-only projection в `uiManager.tickBattleScriptHighlights` допустим.
  - Не менять `battleSystem` на multi-action-per-tick или action queue.
  - Не мигрировать v1/v2 scripts в v3 silently.
  - Не добавлять локальные analyzer checks в `arenaPrepScreen`, `nodeEditor`, `flowRenderer` или `uiManager` (decision-log 2026-06-22 «Editor diagnostics are a shared analyzer contract»).
  - Не выносить `getArbitrationReasonLabel` в новый модуль — Sprint 51 правит тексты в нём же.
  - Не менять `automate_rpg_script_library_v1` storage key или schema.
  - Не трогать balance/levels/skills (это Sprint 52).
- **Документация:**
  - Обновить `docs/ARCHITECTURE.md` раздел ScriptEngine: уточнить, что `createActionCandidate` может использовать condition-matched target как override для action (F-41), но `resolvePriorityTarget` остаётся canonical default target.
  - Не создавать новый reference-doc; этот design-doc после реализации переезжает в `docs/design/reference/`.
- **Архитектурные тесты/guardrails:**
  - `src/tests/scriptEngine.test.ts`: добавить тест «condition `any_enemy has_class mage exists` + action `attack` направляет атаку в mage, не в priority-selected target» — при условии что rule matched и выиграл arbitration.
  - `src/tests/scriptEngine.test.ts`: тест «condition-matched target НЕ меняет default `TargetComponent.targetId` для других rules в том же tick» (параллельные rules видят canonical priority target).
  - `src/tests/scriptEngine.test.ts`: regression «Sprint 49 arbitration rank и `same_rank_tie_by_rule_order` не меняются при F-41».
  - `src/tests/ruleTemplates.test.ts`: `createBasicAttackScript` создаёт rule с `subject: 'any_enemy'`, не `current_enemy`.
  - `src/tests/scriptRuleAnalyzer.test.ts`: warning `v3-missing-attack-fallback` снимается, если default rule `any_enemy exists → attack` присутствует.
  - E2E: flow panel height не меняется при показе/скрытии reject note; priority label обновляется без полного rerender.

### F-41 target inheritance — детальный контракт (главный архитектурный риск)

**Текущее состояние:**
- `resolvePriorityTarget` (scriptEngine.ts:1123) выбирает canonical enemy target по `targetPriorities[]`, пишет в `TargetComponent.targetId` и в `ScriptEvaluationDebug.selectedTargetId`.
- `createActionCandidate` (scriptEngine.ts:993) для `attack`/enemy-target `use_skill` берёт `targetId` из `TargetComponent` (line 1006) — то есть из canonical priority target.
- `checkConditionDetailed` для `any_enemy` (scriptEngine.ts:1316-1348) возвращает `{met, reason}`, **не возвращая matched entity**.

**Решение для F-41:**
1. Расширить `checkConditionDetailed` (или добавить `checkConditionWithMatchDetailed`) так, чтобы для `subject: 'any_enemy'` с `has_class`/`has_skill_tag`/`applies_status`/`has_status`/`has_attack_type`/`hp_below` возвращался **первый matched enemy entity** (не только boolean). Для `exists` — без конкретной entity (существование любого).
2. В `evaluateActionRules` для v3: при оценке rule, если condition match вернул entity и action — это `attack` или enemy-target `use_skill`, передать эту entity в `createActionCandidate` как `conditionTargetId`.
3. В `createActionCandidate`: `targetId` priority = `conditionTargetId` (если есть и жив) > `TargetComponent.targetId` (canonical) > null. `ActionCandidateDebug.targetId` отражает итоговый выбор.
4. `ScriptAction` несёт `targetId` (новое optional поле), и `battleSystem.executeScriptAction` использует его для `processBasicAttack`/`activateEntitySkill`, если present; иначе fallback на `TargetComponent`.
5. **НЕ менять `TargetComponent.targetId`** — canonical selected target остаётся для UI/highlight/других rules. Condition-matched target живёт только в исполняемом action.

**Почему не ломает Sprint 49:**
- Arbitration выбирает **какой action** исполнять по rank/tie-breaker — это не трогается.
- F-41 меняет **какой target у этого action** — это ортогонально arbitration budget.
- `same_rank_tie_by_rule_order` продолжает работать: если два rules одного rank matched, порядок решает, condition-matched target каждого не вмешивается в выбор action.
- Параллельные rules видят canonical `TargetComponent.targetId` — condition-matched target не «утекает» в другие rules.

**Инвариант для decision-log:** condition-matched target — это override для target конкретного исполняемого action, не второй default target resolution. `resolvePriorityTarget` остаётся canonical; `TargetComponent.targetId` не мутируется condition match.

## Открытые вопросы

- F-41 (target inheritance) потенциально конфликтует с parallel-default-rule-semantics. Архитектурный план выше фиксирует: condition-matched target — override для исполняемого action, не второй default target resolution; `TargetComponent.targetId` не мутируется. Риск评为 **可控имый**, dev может стартовать, но 50.6 — отдельный изолированный коммит с regression-тестами на Sprint 49 arbitration.
- F-74 (autogrow для занятого action) — нужен ли suggestion chip или достаточно текущего поведения? Решение: suggestion chip (`scriptEditorControls.ts` уже рендерит suggestions через `appendRuleAnalyzerFeedback`), не молчаливый autogrow и не перезапись выбора игрока.
