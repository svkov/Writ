---
priority: P1
epic: core-loop-2
tags: [editor, combat, tech-debt]
size: XL
status: ready
---

# parallel-default-rule-semantics — независимые if-then правила по умолчанию

## Проблема

После Sprint 46 UI стал показывать правила как независимые action cards, но runtime по-прежнему выбирает первое подходящее правило в порядке списка. Owner-плейтест подтвердил, что это всё ещё не совпадает с интуитивной моделью: "каждый если-то должен выполняться независимо от предыдущих инструкций".

Сигнал: [PT 2026-06-24 owner](../../playtests/2026-06-24-owner-sprints43-46.md) #7; [PT 2026-06-24 owner follow-up](../../playtests/2026-06-24-owner-sprint47-followup.md) #13; F-66 в [feedback-log](../../feedback-log.md).

## Гипотеза и success-метрика

Верим, что parallel/default semantics сделает редактор ближе к ожиданию новичка: правила описывают поведение героя в разных ситуациях, а не программу сверху вниз. Это должно снизить количество "правило выглядит правильным, но не сработало" и лучше связать редактор с боем.

Success:

- игрок может добавить несколько независимых `если -> то` правил и каждое применимо без знания порядка строк;
- UI объясняет конфликт действий, если несколько правил хотят сделать несовместимые вещи за один тик;
- старые scripts сохраняют поведение или получают явную safe migration;
- target priorities продолжают отвечать за "кого", rules — за "что делать".

## Решение

Выбран **true parallel evaluation + one-action arbitration** для новых скриптов.

Новая default-модель:

```text
1. targetPriorities выбирают selected target;
2. все enabled if-then rules независимо оценивают условия;
3. все matched rules становятся action candidates;
4. resolver выбирает не больше одного fired action на боевой тик героя;
5. UI/debug показывают все matched candidates и причину выбора/отклонения.
```

Важно: "parallel/default independent" означает независимую проверку условий и отсутствие unreachable lower rules из-за верхнего true rule. Это **не** означает, что герой делает несколько активных действий за один тик. Action budget остаётся один active action per entity tick; второй сработавший `attack`/`use_skill` не исполняется, а попадает в debug как matched-but-not-fired с arbitration reason.

## Реализация

Вероятные узлы:

- `src/core/scriptEngine.ts` — evaluation semantics, last path/active rule debug contract, migration.
- `src/core/scriptRuleAnalyzer.ts` — warnings for conflicts and unreachable rules under new semantics.
- `src/ui/flowRenderer.ts`, `src/ui/nodeEditor.ts`, `src/ui/uiManager.ts` — показывать несколько evaluated/fired rules или arbitration result.
- `src/ui/scriptEditorControls.ts` — action conflict copy.
- `src/tests/scriptEngine.test.ts`, `src/tests/e2e/` — semantics and regression coverage.

## Архитектурный план

- **Затронутые системы:** `src/core/scriptEngine.ts` как единственный runtime/evaluation contract; `src/core/scriptRuleAnalyzer.ts` как общий pre-battle analyzer; `src/core/ruleTemplates.ts` и `src/core/scriptLibrary.ts` как источники новых/default scripts и persisted presets; `src/core/replayRecorder.ts` / `src/core/replayPlayer.ts` / `src/ui/replayScreen.ts` как consumers stored script snapshots; `src/ui/scriptEditorControls.ts`, `src/ui/flowRenderer.ts`, `src/ui/nodeEditor.ts`, `src/ui/uiManager.ts`, `src/ui/arenaPrepScreen.ts`, `src/ui/preparationScreen.ts` как UI/debug consumers.
- **Связь со Sprint 48 UI cleanup:** Sprint 48 должен идти раньше и мержиться до этой runtime migration. Новый follow-up UI cleanup трогает `uiManager`, `arenaPrepScreen`, `nodeEditor`, `scriptEditorControls`, `flowRenderer`, combat-log/layout E2E и copy/hotkey tests; Sprint 49 трогает те же editor/flow consumers плюс `scriptEngine`. Запуск параллельно создаст конфликтующие ожидания по first automation path, analyzer suggestions, flow copy and right-panel layout. После Sprint 48 этот док остаётся валиден: v3 semantics не требуется для guided overlay/autogrow, а overlay/autogrow не меняют runtime contract.
- **Границы:** не создавать второй script engine, scheduler или UI-local evaluator. `battleSystem` продолжает получать от `scriptEngine.evaluateScript(entityId)` максимум один `ScriptAction` и исполнять его существующими путями `processBasicAttack` / `activateSkill` / `activateEntitySkill`; arbitration и debug принадлежат `scriptEngine`, отображение принадлежит shared UI (`scriptEditorControls` + `flowRenderer`). `targetPriorities` остаются единственным default-механизмом выбора enemy target; `switch_target` не возвращается в новичковый v3 path.
- **Новые/общие модули:** новый отдельный engine не нужен. Разрешено расширить `scriptEngine.ts` типами `ParallelCharacterScript version: 3`, `ScriptEvaluationDebug` / `ActionCandidateDebug` и helper-фабрикой вроде `createParallelScript(...)`. Если debug-типы разрастаются, их можно вынести в `src/core/scriptEvaluationTypes.ts`, но только как типовой shared contract, не как второй evaluator.
- **Schema/version:** нужен `version: 3` для новых scripts/templates/defaults. `version: 1` и `version: 2` остаются compat modes и не меняют поведение silently. `CharacterScript = LegacyCharacterScript | PriorityCharacterScript | ParallelCharacterScript`; `normalizeCharacterScript` сохраняет входную версию, а не апгрейдит v1/v2 автоматически.
- **Точное определение v3 semantics:** каждый enabled non-`switch_target` rule оценивается за тик и попадает в `ruleSteps` с `conditionMet` / `failReason`. `matchedRuleIds` содержит все true rules. `candidateRules` содержит matched rules с action. `firedRuleIds` содержит 0 или 1 rule id, потому что active action budget один. `activeRuleId` становится compatibility alias на selected fired rule, а не "единственное true rule".
- **Action budget и исполнимость:** resolver обязан отличать `matched` от `executable`. `use_skill` executable только если выбранный skill существует у героя, не на cooldown и имеет валидную цель по своему runtime target model. `attack` executable только если есть living selected/current target и базовая атака готова. `wait` executable всегда, но не выигрывает у concrete action. Неисполнимый matched rule не блокирует fallback attack; он получает reason вроде `skill_on_cooldown`, `skill_unavailable`, `no_valid_target`, `basic_attack_on_cooldown`.
- **Конфликты действий:** все `attack` и `use_skill` actions конфликтуют в одном active-action channel. `attack + ready use_skill` выбирает skill, attack становится fallback/rejected by `higher_priority_action`. `attack + heal/shield/cover/taunt/buff/debuff/offense skill` выбирает один skill по resolver rank, затем attack. `heal + shield` / `heal + taunt` / несколько offensive skills выбирают один candidate; остальные показываются как budget conflicts. `wait` срабатывает только когда нет executable concrete candidate. `switch_target` в v3 запрещён analyzer-ом и editor controls; в v1 compat он продолжает старый first-pass target mutation, а при migration превращается в `targetPriorities`.
- **Resolver rank:** фиксированный, documented и покрытый тестами: `urgent_support` (heal/shield/cover для ally/self low HP или missing shield) > `defense_control` (taunt, cover, self/party defensive buff) > `offense_skill` (attack/debuff/dot/aoe/summon skills) > `basic_attack` > `wait`. Внутри одного rank использовать explicit rule/action priority только если dev вводит поле в v3 UI; иначе финальный deterministic tie-breaker — текущий порядок rules, но debug обязан писать `same_rank_tie_by_rule_order`, чтобы это было видно как arbitration, а не как sequential semantics.
- **Selected target contract:** v3 сохраняет текущий порядок "target first, actions second". `selectedPriorityId`, `selectedTargetId` и человекочитаемый `selectedTargetName` записываются в evaluation debug до action arbitration. Enemy-target skills и `attack` используют selected target, если сам skill не имеет особого target model (`aoe`, `highest_def`, `lowest_hp_ally`, `self`, `all_allies`); особые skill target models должны попасть в arbitration/debug reason.
- **Debug/evaluation contract:** добавить первичный getter вроде `getLastEvaluationDebug(entityId)`, а существующие `getLastEvaluatedPath`, `getSelectedPriorityId`, `getLastPriorityPath`, `getActiveRuleId` оставить как совместимые проекции. Минимальный debug object: `schemaVersion`, `selectedPriorityId`, `selectedTargetId`, `prioritySteps`, `ruleSteps`, `matchedRuleIds`, `candidateActions[]`, `selectedAction`, `arbitrationReason`, `rejectedCandidates[]`. `candidateActions[]` хранит `ruleId`, `action`, `actionRank`, `executable`, `targetId?`, `reason?`; `rejectedCandidates[]` хранит `ruleId` и reason.
- **Flow view:** для v3 убрать визуальную последовательность `НЕТ ↓` между карточками. Flow должен показывать priority section, затем независимые action cards. В бою подсветка: condition true/matched — зелёный condition state; fired card — зелёный action state; matched-but-rejected — жёлтый/нейтральный state с arbitration reason; false — muted с fail reason. Explanation panel показывает `Цель: ...`, `Подошли: N`, `Выполнено: <rule label>`, `Не выполнено из-за бюджета: <labels/reasons>`. Для v1/v2 compat flow может оставить текущий sequential view, но с явным compat label.
- **Analyzer warnings/suggestions:** analyzer не запускает live ECS, но должен статически предупреждать о вероятных v3 конфликтах: несколько always-true concrete actions; несколько ready-skill rules одного rank; `use_skill` без `skill is_ready`; `wait` rule вместе с concrete actions; v3 rule с `switch_target`; attack fallback отсутствует; condition `any_enemy ...` + action `attack/use_skill` без target priority, если это выглядит как попытка выбрать target условием. Suggestions остаются в `scriptRuleAnalyzer` и применяются через `scriptEditorControls`, без локальных проверок в UI.
- **Migration story:** новые templates/default scripts (`ruleTemplates`, first automation path, editor add/default rule) создают `version: 3`. Persisted v1/v2 scripts в `scriptLibrary` и saves/replays продолжают исполняться в compat mode. При открытии editor для v1/v2 показывать compat banner и кнопку migration preview. v1 migration: `switch_target` rules -> `targetPriorities`, non-switch rules copy -> v3 rules, fallback `any` добавляется как сейчас. v2 migration: `targetPriorities` и rules copy -> v3, но migration не применяется автоматически, потому что arbitration может изменить выбор при нескольких matched actions. Старые templates/saves не перезаписывать без user action.
- **LocalStorage contract:** формат `automate_rpg_script_library_v1` не переименовывать в этом спринте. Внутри существующего ключа `presets[].script.version` может быть `1 | 2 | 3`; `ScriptLibrary` на чтении обязан нормализовать старый shape `preset.rules` и новый `preset.script`, сохраняя исходную version. На запись `ensureCharacter`, `updateActiveRules`, `duplicateActive` пишут ровно normalized `CharacterScript`, без side-effect migration v1/v2 в v3. `automate_rpg_roster_v1` не должен становиться владельцем скриптов; максимум хранит lesson/profile flags как раньше. `automate_rpg_worldmap_v1` и `automate_rpg_player_settings_v1` не трогать. Replay snapshots (`ReplayData.scriptsByCharId`) остаются in-memory snapshots и тоже сохраняют `version`; replay UI использует compat rendering для v1/v2 и v3 rendering для v3.
- **LocalStorage tests:** `src/tests/scriptLibrary.test.ts` должен покрыть чтение существующего `automate_rpg_script_library_v1` с v1/v2, запись нового v3 без смены storage key, duplicate active preset с сохранением version, и отсутствие auto-migration при `getActiveRules`. E2E должен проверить reload сценарий: v3 script сохраняется в `automate_rpg_script_library_v1`, после reload открывается как v3; v1/v2 fixture после reload остаётся compat и показывает migration banner.
- **Документация:** после реализации обновить `docs/ARCHITECTURE.md` раздел ScriptEngine: версии v1/v2/v3, one-action budget, debug contract, compat modes. После delivery перенести этот design-doc в `docs/design/reference/` с `Исход:`. Decision-log уже фиксирует invariant v3 и supersede Sprint 46 UI-only framing.
- **Архитектурные тесты/guardrails:** unit tests в `src/tests/scriptEngine.test.ts` на "нижнее правило matched even when верхнее matched", "skill wins over attack", "cooldown skill does not block attack fallback", "support wins over offense", "same-rank tie has debug reason", "v1/v2 unchanged", "v3 switch_target rejected/analyzer warning". `src/tests/scriptRuleAnalyzer.test.ts` на новые warnings. `src/tests/ruleTemplates.test.ts` и `src/tests/scriptLibrary.test.ts` на v3 defaults + v1/v2 preservation. E2E обновить `target-priority-and-actions.spec.ts`, `sprint45.spec.ts`, `sprint46.spec.ts` и добавить/расширить проверку flow для multiple matched + one fired + arbitration reason.
- **Последовательность:** 0) дождаться merge Sprint 48 UI/onboarding cleanup и перечитать актуальные `uiManager`, `arenaPrepScreen`, `nodeEditor`, `scriptEditorControls`, `flowRenderer`; 1) расширить типы schema/debug и unit tests на compat preservation; 2) реализовать v3 evaluation в `scriptEngine` без изменения `battleSystem` execution; 3) перевести default templates/editor-created scripts на v3; 4) обновить analyzer warnings; 5) обновить flowRenderer/nodeEditor/uiManager на новый debug; 6) добавить migration banner/preview для v1/v2; 7) обновить `ARCHITECTURE.md` и reference docs; 8) прогнать unit/e2e.
- **Параллелить можно:** после merge Sprint 48 и фикса `ScriptEvaluationDebug` API один dev может делать analyzer warnings, другой flow view, третий migration UI/tests. До фикса debug/API параллелить UI нельзя: иначе появятся разные локальные интерпретации matched/fired. Не запускать Sprint 49 параллельно со Sprint 48 из-за общих файлов и меняющихся E2E contracts.
- **Нельзя делать:** не менять `battleSystem` на multi-action-per-tick; не делать action queue; не исполнять heal+attack или skill+attack в один тик одного героя; не создавать second engine/second editor; не менять баланс, уровни, manual hotkeys или skill implementations в этом спринте; не мигрировать localStorage/replays silently; не возвращать `switch_target` в default v3 editor; не добавлять локальные analyzer checks в `arenaPrepScreen`, `nodeEditor`, `flowRenderer` или `uiManager`; не переписывать editor на новый UI framework.

## Тест-кейсы

- [ ] Два независимых правила с разными условиями оба оцениваются, даже если первое true.
- [ ] Если два правила хотят несовместимые active actions за один tick, UI показывает arbitration reason.
- [ ] Rule order больше не делает нижнее правило unreachable только потому, что верхнее true.
- [ ] Старый v1/v2 script либо сохраняет старое поведение в compat mode, либо получает явную миграцию с предупреждением.
- [ ] Flow view показывает, какие rules matched и какое действие реально применено.

## Открытые вопросы

- Нужен ли explicit `rule.actionPriority` в v3 UI сразу, или достаточно rank + visible `same_rank_tie_by_rule_order` для первого dev-среза. Рекомендация архитектора: не добавлять UI-приоритет, пока плейтест не покажет непонятные same-rank conflicts.
- Skill-specific targetability сейчас живёт в `battleSystem.activateSkill`. Если dev не сможет безопасно определить executable target в `scriptEngine`, допускается MVP: проверять только skill existence/cooldown и living target class, но обязательно записать residual risk в `friction-log`/follow-up.
