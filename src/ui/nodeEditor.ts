import {
  scriptEngine, Rule, ConditionSubject, ConditionPredicate, ActionType, ActionParam,
  SUBJECT_OPTIONS, PREDICATES_FOR_SUBJECT, CLASS_OPTIONS, ACTION_TYPE_OPTIONS,
  getSwitchTargetParamOptions, PERCENTAGE_OPTIONS, SKILL_TAG_OPTIONS, APPLIED_STATUS_OPTIONS,
  ATTACK_TYPE_OPTIONS, getCharacterSkillDefs, getConditionStatusOptions, getDefaultParam,
  getRuleConditions, getTargetPriorityLabel, isPriorityScript, normalizeCharacterScript,
} from '../core/scriptEngine';
import type { CharacterScript, CharacterScriptInput, TargetPriorityRule } from '../core/scriptEngine';
import { CharacterClass, SkillTag, StatusEffect, AttackType } from '../core/components';
import { renderFlowDiagram } from './flowRenderer';
import { createTemplateScript } from '../core/ruleTemplates';

let ruleCounter = 0;
function makeRuleId(): string { return `rule_${++ruleCounter}`; }

const SEL = (extra = '') =>
  `background:#2d2d2d;color:#ddd;border:1px solid #555;padding:3px 5px;` +
  `border-radius:4px;font-size:11px;cursor:pointer;${extra}`;

const BTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:5px;font-weight:bold;font-size:12px;padding:6px 13px;${extra}`;

const SBTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:4px;font-weight:bold;font-size:11px;padding:3px 8px;${extra}`;

const LBL = 'color:#5b8db8;font-size:9px;font-weight:bold;letter-spacing:.5px;flex-shrink:0;';

function appendSkillOptions(select: HTMLSelectElement, charId: string, selectedSkillId: string | null) {
  const skills = getCharacterSkillDefs(charId);
  skills.forEach(skill => {
    const option = document.createElement('option');
    option.value = skill.id;
    option.textContent = `${skill.icon} ${skill.name}`;
    option.selected = selectedSkillId === skill.id;
    select.appendChild(option);
  });

  if (selectedSkillId && !skills.some(skill => skill.id === selectedSkillId)) {
    const locked = document.createElement('option');
    locked.value = selectedSkillId;
    locked.textContent = `🔒 ${selectedSkillId}`;
    locked.selected = true;
    locked.disabled = true;
    locked.title = 'Навык больше не доступен для этого персонажа';
    select.appendChild(locked);
  }
}

export interface PartyMember {
  entityId: string;
  charId: string;
  name: string;
}

class NodeEditor {
  private runBtn: HTMLElement | null = null;
  private rulesList: HTMLElement | null = null;
  private charTabsEl: HTMLElement | null = null;
  private addRuleBtn: HTMLElement | null = null;
  private readonlyBadge: HTMLElement | null = null;
  private flowContainer: HTMLElement | null = null;
  private viewListBtn: HTMLElement | null = null;
  private viewFlowBtn: HTMLElement | null = null;
  private prioritySummary: HTMLElement | null = null;

  private rules: Rule[] = [];
  private targetPriorities: TargetPriorityRule[] = [];
  private dragSourceId: string | null = null;
  private readOnly = false;
  private viewMode: 'list' | 'flow' = 'list';
  private priorityMode = false;

  private charScripts: Map<string, CharacterScript> = new Map();
  private party: PartyMember[] = [];
  private selectedCharId: string | null = null;
  private enemyNames: string[] = [];

  init() { this.createPanel(); }

  private createPanel() {
    const container = document.getElementById('tab-script');
    if (!container) return;

    container.innerHTML = `
      <div id="char-tabs" style="margin-bottom:10px;gap:4px;flex-wrap:wrap;display:none;"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;flex-wrap:wrap;">
        <span style="font-weight:bold;font-size:13px;color:#3498db;white-space:nowrap;">⚡ Скрипт</span>
        <div id="view-toggle" style="display:flex;gap:3px;">
          <button id="view-list-btn" style="${SBTN('background:#3498db;color:#fff;')}">≡ Список</button>
          <button id="view-flow-btn" style="${SBTN('background:#252525;color:#888;border:1px solid #444;')}">⤷ Поток</button>
        </div>
        <span id="readonly-badge" style="display:none;font-size:10px;color:#888;background:#252525;border:1px solid #444;border-radius:4px;padding:2px 7px;white-space:nowrap;">только просмотр</span>
        <button id="script-run-btn" style="${BTN('background:#27ae60;color:#fff;')}">▶ Запустить</button>
      </div>
      <div style="margin:-2px 0 10px;font-size:11px;color:#8fa4bf;line-height:1.45;">
        Приоритет атаки выбирает цель. Атака и боевые приёмы применяются к ней.
      </div>
      <div id="priority-summary" style="display:none;flex-direction:column;gap:5px;margin-bottom:10px;"></div>
      <div id="rules-list" style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px;"></div>
      <div id="flow-view" style="display:none;flex-direction:column;gap:0;margin-bottom:8px;"></div>
      <button id="add-rule-btn" style="${BTN('background:#252525;color:#aaa;border:1px dashed #555;width:100%;')}">
        + Добавить правило
      </button>
    `;

    this.runBtn        = container.querySelector('#script-run-btn');
    this.rulesList     = container.querySelector('#rules-list');
    this.charTabsEl    = container.querySelector('#char-tabs');
    this.addRuleBtn    = container.querySelector('#add-rule-btn');
    this.readonlyBadge = container.querySelector('#readonly-badge');
    this.flowContainer = container.querySelector('#flow-view');
    this.viewListBtn   = container.querySelector('#view-list-btn');
    this.viewFlowBtn   = container.querySelector('#view-flow-btn');
    this.prioritySummary = container.querySelector('#priority-summary');

    this.runBtn?.addEventListener('click', () => this.toggleScript());
    this.addRuleBtn?.addEventListener('click', () => this.addRule());
    this.viewListBtn?.addEventListener('click', () => this.switchView('list'));
    this.viewFlowBtn?.addEventListener('click', () => this.switchView('flow'));
  }

  setReadOnly(value: boolean) {
    this.readOnly = value;
    if (this.readonlyBadge) this.readonlyBadge.style.display = value ? '' : 'none';
    this.switchView(value ? 'flow' : 'list');
  }

  // ── Переключение видов ────────────────────────────────────────────────

  private switchView(mode: 'list' | 'flow') {
    this.viewMode = mode;
    if (this.rulesList)     this.rulesList.style.display     = mode === 'list' ? 'flex' : 'none';
    if (this.flowContainer) this.flowContainer.style.display = mode === 'flow' ? 'flex' : 'none';
    if (this.addRuleBtn)    this.addRuleBtn.style.display    = (mode === 'list' && !this.readOnly) ? '' : 'none';

    const activeStyle   = SBTN('background:#3498db;color:#fff;');
    const inactiveStyle = SBTN('background:#252525;color:#888;border:1px solid #444;');
    if (this.viewListBtn) this.viewListBtn.style.cssText = mode === 'list' ? activeStyle : inactiveStyle;
    if (this.viewFlowBtn) this.viewFlowBtn.style.cssText = mode === 'flow' ? activeStyle : inactiveStyle;

    if (mode === 'flow') this.renderFlow();
    else this.renderRules();
  }

  private renderCurrentView() {
    if (this.viewMode === 'flow') this.renderFlow();
    else this.renderRules();
  }

  // ── Управление пачкой ─────────────────────────────────────────────────

  setParty(party: PartyMember[]) {
    this.party = party;
    for (const member of party) {
      if (!this.charScripts.has(member.charId)) {
        this.charScripts.set(
          member.charId,
          member.charId === 'archer' ? this.makeDefaultScript() : normalizeCharacterScript([])
        );
      }
    }
    this.renderCharTabs();
    const archer = party.find(p => p.charId === 'archer') ?? party[0];
    if (archer) this.selectCharacter(archer.charId);
  }

  setEnemyNames(enemyNames: string[]) {
    this.enemyNames = [...enemyNames];
    this.renderCurrentView();
  }

  selectCharacterByEntityId(entityId: string) {
    const member = this.party.find(p => p.entityId === entityId);
    if (member) this.selectCharacter(member.charId);
  }

  getCharScripts(): Map<string, CharacterScript> {
    if (this.selectedCharId) {
      this.charScripts.set(this.selectedCharId, this.buildCurrentScript());
    }
    return new Map(this.charScripts);
  }

  getScriptForChar(charId: string): CharacterScript {
    if (this.selectedCharId === charId) return this.buildCurrentScript();
    return normalizeCharacterScript(this.charScripts.get(charId) ?? []);
  }

  setCharScripts(scripts: Map<string, CharacterScriptInput>) {
    this.charScripts = new Map(Array.from(scripts.entries()).map(([charId, script]) => [charId, normalizeCharacterScript(script)]));
    if (this.selectedCharId && this.charScripts.has(this.selectedCharId)) {
      this.loadSelectedScript(this.charScripts.get(this.selectedCharId) ?? normalizeCharacterScript([]));
      this.syncAllToEngine();
      this.renderCurrentView();
    }
  }

  private selectCharacter(charId: string) {
    if (this.selectedCharId) {
      this.charScripts.set(this.selectedCharId, this.buildCurrentScript());
    }
    this.selectedCharId = charId;
    this.loadSelectedScript(this.charScripts.get(charId) ?? normalizeCharacterScript([]));
    this.syncAllToEngine();
    this.renderCharTabs();
    this.renderCurrentView();
  }

  private makeDefaultScript(): CharacterScript {
    return createTemplateScript('starter_focus', 'archer', makeRuleId);
  }

  private loadSelectedScript(script: CharacterScript) {
    const normalized = normalizeCharacterScript(script);
    if (isPriorityScript(normalized)) {
      this.priorityMode = true;
      this.targetPriorities = [...normalized.targetPriorities];
    } else {
      this.priorityMode = false;
      this.targetPriorities = [];
    }
    this.rules = [...normalized.rules];
  }

  private buildCurrentScript(): CharacterScript {
    return this.priorityMode
      ? { version: 2, targetPriorities: [...this.targetPriorities], rules: [...this.rules] }
      : { version: 1, rules: [...this.rules] };
  }

  private renderCharTabs() {
    if (!this.charTabsEl) return;
    this.charTabsEl.innerHTML = '';
    if (this.party.length <= 1) { this.charTabsEl.style.display = 'none'; return; }
    this.charTabsEl.style.display = 'flex';
    for (const member of this.party) {
      const isSelected = member.charId === this.selectedCharId;
      const btn = document.createElement('button');
      btn.textContent = member.name;
      btn.style.cssText =
        `border:none;cursor:pointer;border-radius:4px;font-size:11px;font-weight:bold;` +
        `padding:4px 10px;transition:background .15s,color .15s;` +
        (isSelected ? 'background:#3498db;color:#fff;' : 'background:#252525;color:#888;border:1px solid #444;');
      btn.addEventListener('click', () => this.selectCharacter(member.charId));
      this.charTabsEl!.appendChild(btn);
    }
  }

  // ── Правила ───────────────────────────────────────────────────────────

  private addRule() {
    this.rules.push({
      id: makeRuleId(), enabled: true,
      condition: { subject: 'current_enemy', predicate: 'exists', param: null },
      action:    { type: 'attack', param: null },
    });
    this.syncRules();
    this.renderCurrentView();
  }

  private deleteRule(ruleId: string) {
    this.rules = this.rules.filter(r => r.id !== ruleId);
    this.syncRules();
    this.renderCurrentView();
  }

  private moveRule(fromId: string, toId: string) {
    const fi = this.rules.findIndex(r => r.id === fromId);
    const ti = this.rules.findIndex(r => r.id === toId);
    if (fi === -1 || ti === -1 || fi === ti) return;
    const [moved] = this.rules.splice(fi, 1);
    this.rules.splice(ti, 0, moved);
    this.syncRules();
    this.renderCurrentView();
  }

  private syncRules() {
    if (this.selectedCharId) this.charScripts.set(this.selectedCharId, this.buildCurrentScript());
    this.syncAllToEngine();
  }

  private syncAllToEngine() {
    for (const member of this.party) {
      const rules = this.charScripts.get(member.charId) ?? [];
      scriptEngine.setEntityRules(member.entityId, rules);
    }
  }

  // ── Рендер списка ─────────────────────────────────────────────────────

  private renderRules() {
    if (!this.rulesList) return;
    this.rulesList.innerHTML = '';
    if (this.prioritySummary) {
      this.prioritySummary.innerHTML = '';
      this.prioritySummary.style.display = this.priorityMode ? 'flex' : 'none';
      if (this.priorityMode) {
        const title = document.createElement('div');
        title.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8ab4d8;';
        title.textContent = 'ПРИОРИТЕТ АТАКИ';
        this.prioritySummary.appendChild(title);
        this.targetPriorities.forEach((priority, index) => {
          const row = document.createElement('div');
          row.style.cssText = 'padding:7px 9px;border-radius:7px;background:#1b2334;border:1px solid #324562;color:#dce6f4;font-size:12px;';
          row.textContent = getTargetPriorityLabel(priority, index, this.enemyNames);
          this.prioritySummary?.appendChild(row);
        });
        if (!this.readOnly) {
          const hint = document.createElement('div');
          hint.style.cssText = 'font-size:11px;color:#8fa4bf;';
          hint.textContent = 'Приоритеты редактируются на экране подготовки.';
          this.prioritySummary.appendChild(hint);
        }
      }
    }
    this.rules.forEach((rule, idx) => {
      const row = this.buildRuleRow(rule, idx);
      this.rulesList!.appendChild(row);
    });
  }

  private buildRuleRow(rule: Rule, idx: number): HTMLElement {
    const row = document.createElement('div');
    row.className = 'rule-row';
    row.dataset.ruleId = rule.id;
    row.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px 8px;' +
      'background:#252525;border-radius:6px;border:1.5px solid #3d3d3d;' +
      'transition:border-color .15s,background .15s;cursor:default;align-self:flex-start;max-width:100%;';

    // Drag handle
    const dragHandle = document.createElement('span');
    dragHandle.className = 'drag-handle';
    dragHandle.textContent = '⠿';
    dragHandle.style.cssText = this.readOnly
      ? 'cursor:default;color:#333;font-size:14px;flex-shrink:0;user-select:none;'
      : 'cursor:grab;color:#555;font-size:14px;flex-shrink:0;user-select:none;';
    row.appendChild(dragHandle);

    // Rule number
    const num = document.createElement('span');
    num.style.cssText = 'color:#555;font-size:10px;min-width:12px;text-align:right;flex-shrink:0;';
    num.textContent = String(idx + 1);
    row.appendChild(num);

    // Debug indicator (updated each tick in update())
    const indicator = document.createElement('span');
    indicator.className = 'rule-indicator';
    indicator.style.cssText = 'font-size:12px;flex-shrink:0;min-width:16px;text-align:center;cursor:default;';
    row.appendChild(indicator);

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.value = rule.label ?? '';
    labelInput.placeholder = '✏ Название правила...';
    labelInput.disabled = this.readOnly;
    labelInput.style.cssText =
      'order:-1;flex-basis:calc(100% - 48px);margin-left:44px;background:#1d1d1d;color:#ddd;' +
      'border:1px solid #444;border-radius:4px;padding:4px 7px;font-size:11px;';
    if (!this.readOnly) {
      labelInput.addEventListener('input', () => {
        rule.label = labelInput.value.trim() || undefined;
        this.syncRules();
      });
    }
    row.appendChild(labelInput);

    const conditions = getRuleConditions(rule);
    conditions.forEach((condition, conditionIndex) => {
      const conditionRow = document.createElement('div');
      conditionRow.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;' +
        (conditionIndex > 0 ? 'flex-basis:100%;margin-left:44px;' : '');

      const ifLabel = document.createElement('span');
      ifLabel.textContent = conditionIndex === 0 ? 'ЕСЛИ' : 'И';
      ifLabel.style.cssText = LBL;
      conditionRow.appendChild(ifLabel);
      this.appendConditionUI(conditionRow, rule, conditionIndex, condition);

      if (!this.readOnly && conditionIndex > 0) {
        const removeBtn = document.createElement('button');
        removeBtn.textContent = '−';
        removeBtn.style.cssText = SBTN('background:#633;color:#ddd;');
        removeBtn.addEventListener('click', () => {
          rule.conditions = getRuleConditions(rule).filter((_, index) => index !== conditionIndex);
          rule.condition = rule.conditions[0];
          this.syncRules();
          this.renderCurrentView();
        });
        conditionRow.appendChild(removeBtn);
      }
      row.appendChild(conditionRow);
    });

    if (!this.readOnly && conditions.length < 2) {
      const addConditionBtn = document.createElement('button');
      addConditionBtn.textContent = '+ Условие';
      addConditionBtn.style.cssText = SBTN('background:#25364a;color:#8ab4d8;');
      addConditionBtn.addEventListener('click', () => {
        rule.conditions = [
          ...getRuleConditions(rule),
          { subject: 'current_enemy', predicate: 'exists', param: null },
        ];
        this.syncRules();
        this.renderCurrentView();
      });
      row.appendChild(addConditionBtn);
    }

    // Arrow
    const arrow = document.createElement('span');
    arrow.style.cssText = 'color:#3498db;font-size:13px;flex-shrink:0;';
    arrow.textContent = '→';
    row.appendChild(arrow);

    // ТО label
    const toLabel = document.createElement('span');
    toLabel.textContent = 'ТО';
    toLabel.style.cssText = LBL.replace('#5b8db8', '#5baa7a');
    row.appendChild(toLabel);

    // Action selects
    this.appendActionUI(row, rule);

    // Delete button
    if (!this.readOnly) {
      const delBtn = document.createElement('button');
      delBtn.textContent = '✕';
      delBtn.style.cssText = BTN('background:#a93226;color:#fff;padding:3px 7px;flex-shrink:0;');
      delBtn.addEventListener('click', () => this.deleteRule(rule.id));
      row.appendChild(delBtn);
    }

    if (!this.readOnly) this.addDragHandlers(row, rule.id);
    return row;
  }

  private appendConditionUI(container: HTMLElement, rule: Rule, conditionIndex: number, condition: Rule['condition']) {
    const charId = this.selectedCharId ?? '';

    // Subject select
    const subjSel = document.createElement('select');
    subjSel.style.cssText = SEL();
    subjSel.disabled = this.readOnly;
    SUBJECT_OPTIONS.forEach(opt => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      o.selected = opt.value === condition.subject;
      subjSel.appendChild(o);
    });
    if (!this.readOnly) {
      subjSel.addEventListener('change', () => {
        const newSubj = subjSel.value as ConditionSubject;
        const firstPred = PREDICATES_FOR_SUBJECT[newSubj][0];
        this.setCondition(rule, conditionIndex, {
          subject: newSubj,
          predicate: firstPred.value,
          param: getDefaultParam(newSubj, firstPred.value),
        });
        this.syncRules();
        this.renderCurrentView();
      });
    }
    container.appendChild(subjSel);

    // Predicate select (если больше одного варианта — показываем выпадающий список, иначе лейбл)
    const predicates = PREDICATES_FOR_SUBJECT[condition.subject] ?? [];
    if (predicates.length > 1) {
      const predSel = document.createElement('select');
      predSel.style.cssText = SEL();
      predSel.disabled = this.readOnly;
      predicates.forEach(p => {
        const o = document.createElement('option');
        o.value = p.value;
        o.textContent = p.label;
        o.selected = p.value === condition.predicate;
        predSel.appendChild(o);
      });
      if (!this.readOnly) {
        predSel.addEventListener('change', () => {
          const newPred = predSel.value as ConditionPredicate;
          this.setCondition(rule, conditionIndex, {
            ...condition,
            predicate: newPred,
            param: getDefaultParam(condition.subject, newPred),
          });
          this.syncRules();
          this.renderCurrentView();
        });
      }
      container.appendChild(predSel);
    } else if (predicates.length === 1) {
      const predLbl = document.createElement('span');
      predLbl.textContent = predicates[0].label;
      predLbl.style.cssText = 'color:#888;font-size:11px;flex-shrink:0;';
      container.appendChild(predLbl);
    }

    // Param: зависит от predicate
    const paramEl = this.buildConditionParamEl(rule, conditionIndex, condition, charId);
    if (paramEl) container.appendChild(paramEl);
  }

  private setCondition(rule: Rule, index: number, condition: Rule['condition']) {
    const conditions = [...getRuleConditions(rule)];
    conditions[index] = condition;
    rule.condition = conditions[0];
    rule.conditions = conditions.length > 1 ? conditions : undefined;
  }

  private buildConditionParamEl(rule: Rule, conditionIndex: number, condition: Rule['condition'], charId: string): HTMLElement | null {
    const { subject, predicate, param } = condition;

    if (subject === 'skill' && (predicate === 'is_ready' || predicate === 'is_recharging')) {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      const empty = document.createElement('option');
      empty.value = '';
      empty.textContent = '— скилл —';
      empty.selected = !param;
      sel.appendChild(empty);
      appendSkillOptions(sel, charId, param?.type === 'skill_id' ? param.value : null);
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = sel.value ? { type: 'skill_id', value: sel.value } : null;
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    if (predicate === 'has_class') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      CLASS_OPTIONS.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        o.selected = param?.type === 'enemy_class' && param.value === opt.value;
        sel.appendChild(o);
      });
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = { type: 'enemy_class', value: sel.value as CharacterClass };
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    if (predicate === 'hp_below' || predicate === 'hp_above') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      PERCENTAGE_OPTIONS.forEach(pct => {
        const o = document.createElement('option');
        o.value = String(pct);
        o.textContent = `${pct}%`;
        o.selected = param?.type === 'percentage' && param.value === pct;
        sel.appendChild(o);
      });
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = { type: 'percentage', value: +sel.value };
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    if (predicate === 'has_skill_tag') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      SKILL_TAG_OPTIONS.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        o.selected = param?.type === 'skill_tag' && param.value === opt.value;
        sel.appendChild(o);
      });
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = { type: 'skill_tag', value: sel.value as SkillTag };
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    if (predicate === 'applies_status') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      APPLIED_STATUS_OPTIONS.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        o.selected = param?.type === 'status_effect' && param.value === opt.value;
        sel.appendChild(o);
      });
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = { type: 'status_effect', value: sel.value as StatusEffect };
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    if (predicate === 'has_status') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      getConditionStatusOptions(charId, subject).forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        o.selected = param?.type === 'status_effect' && param.value === opt.value;
        o.disabled = opt.disabled;
        if (opt.disabled) o.textContent = `${opt.label} 🔒`;
        if (opt.title) o.title = opt.title;
        sel.appendChild(o);
      });
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = { type: 'status_effect', value: sel.value as StatusEffect };
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    if (predicate === 'has_attack_type') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      ATTACK_TYPE_OPTIONS.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        o.selected = param?.type === 'attack_type' && param.value === opt.value;
        sel.appendChild(o);
      });
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          condition.param = { type: 'attack_type', value: sel.value as AttackType };
          this.setCondition(rule, conditionIndex, condition);
          this.syncRules();
        });
      }
      return sel;
    }

    return null;
  }

  private appendActionUI(container: HTMLElement, rule: Rule) {
    const charId = this.selectedCharId ?? '';

    // Action type select
    const actSel = document.createElement('select');
    actSel.style.cssText = SEL('min-width:150px;max-width:230px;');
    actSel.disabled = this.readOnly;
    const actionOptions = this.priorityMode
      ? ACTION_TYPE_OPTIONS.filter(option => option.value !== 'switch_target')
      : ACTION_TYPE_OPTIONS;
    actionOptions.forEach(opt => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      o.selected = opt.value === rule.action.type;
      actSel.appendChild(o);
    });
    if (!this.readOnly) {
      actSel.addEventListener('change', () => {
        const newType = actSel.value as ActionType;
        rule.action = { type: newType, param: this.defaultActionParam(newType) };
        this.syncRules();
        this.renderCurrentView();
      });
    }
    container.appendChild(actSel);

    // Action param
    const paramEl = this.buildActionParamEl(rule, charId);
    if (paramEl) container.appendChild(paramEl);
  }

  private defaultActionParam(type: ActionType): ActionParam {
    if (type === 'switch_target') return { type: 'target_priority', value: 'lowest_hp' };
    return null;
  }

  private buildActionParamEl(rule: Rule, charId: string): HTMLElement | null {
    const { type, param } = rule.action;

    if (type === 'use_skill') {
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      const empty = document.createElement('option');
      empty.value = '';
      empty.textContent = '— скилл —';
      empty.selected = !param;
      sel.appendChild(empty);
      appendSkillOptions(sel, charId, param?.type === 'skill_id' ? param.value : null);
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          rule.action.param = sel.value ? { type: 'skill_id', value: sel.value } : null;
          this.syncRules();
        });
      }
      return sel;
    }

    if (type === 'switch_target') {
      const options = getSwitchTargetParamOptions(this.enemyNames);
      const sel = document.createElement('select');
      sel.style.cssText = SEL();
      sel.disabled = this.readOnly;
      options.forEach((opt) => {
        const o = document.createElement('option');
        o.value = opt.key;
        o.textContent = opt.label;
        o.selected = param?.type === opt.param?.type && (param as any)?.value === (opt.param as any)?.value;
        sel.appendChild(o);
      });
      if ([...sel.options].every(o => !o.selected)) sel.selectedIndex = 0;
      if (!this.readOnly) {
        sel.addEventListener('change', () => {
          const found = options.find(o => o.key === sel.value);
          if (found) rule.action.param = { ...found.param } as ActionParam;
          this.syncRules();
        });
      }
      return sel;
    }

    return null;
  }

  // ── Flow view ──────────────────────────────────────────────────────────

  private renderFlow() {
    if (!this.flowContainer) return;
    renderFlowDiagram(this.buildCurrentScript(), this.flowContainer, this.selectedCharId ?? undefined);
  }

  private updateFlowHighlights() {
    if (!this.flowContainer) return;
    const member = this.party.find(p => p.charId === this.selectedCharId);
    if (!member) return;

    const path    = scriptEngine.getLastEvaluatedPath(member.entityId);
    const running = scriptEngine.isRunning();

    this.flowContainer.querySelectorAll<HTMLElement>('.flow-rule').forEach(ruleRow => {
      const condEl = ruleRow.querySelector<HTMLElement>('.flow-cond');
      const actEl  = ruleRow.querySelector<HTMLElement>('.flow-act');
      const yesEl  = ruleRow.querySelector<HTMLElement>('.flow-yes');
      if (condEl) { condEl.style.borderColor = '#2c3e50'; condEl.style.background = '#1a2233'; }
      if (actEl)  { actEl.style.borderColor  = '#1e3a1e'; actEl.style.background  = '#1a2a1a'; }
      if (yesEl)  yesEl.style.color = '#444';
    });
    this.flowContainer.querySelectorAll<HTMLElement>('.flow-no span').forEach(el => {
      el.style.color = '#333';
    });
    this.flowContainer.querySelectorAll<HTMLElement>('.flow-priority').forEach(priorityRow => {
      priorityRow.style.borderColor = '#324562';
      priorityRow.style.background = '#1b2334';
    });

    const selectedPriorityId = scriptEngine.getSelectedPriorityId(member.entityId);
    if (selectedPriorityId) {
      const priorityRow = this.flowContainer.querySelector<HTMLElement>(`.flow-priority[data-priority-id="${selectedPriorityId}"]`);
      if (priorityRow) {
        priorityRow.style.borderColor = '#27ae60';
        priorityRow.style.background = 'rgba(39,174,96,0.08)';
      }
    }

    if (!running || path.length === 0) return;

    for (const step of path) {
      const ruleRow = this.flowContainer.querySelector<HTMLElement>(`.flow-rule[data-rule-id="${step.ruleId}"]`);
      if (!ruleRow) continue;

      const condEl = ruleRow.querySelector<HTMLElement>('.flow-cond');
      const actEl  = ruleRow.querySelector<HTMLElement>('.flow-act');
      const yesEl  = ruleRow.querySelector<HTMLElement>('.flow-yes');

      if (step.conditionMet) {
        if (condEl) { condEl.style.borderColor = '#27ae60'; condEl.style.background = 'rgba(39,174,96,0.08)'; }
        if (actEl)  { actEl.style.borderColor  = '#27ae60'; actEl.style.background  = 'rgba(39,174,96,0.08)'; }
        if (yesEl)  yesEl.style.color = '#27ae60';
      } else {
        const noConn = this.flowContainer.querySelector<HTMLElement>(`.flow-no[data-after-rule-id="${step.ruleId}"]`);
        const span = noConn?.querySelector('span');
        if (span) span.style.color = '#888';
      }
    }
  }

  // ── Drag-and-drop ──────────────────────────────────────────────────────

  private addDragHandlers(row: HTMLElement, ruleId: string) {
    row.setAttribute('draggable', 'true');

    row.addEventListener('dragstart', e => {
      this.dragSourceId = ruleId;
      e.dataTransfer!.effectAllowed = 'move';
      setTimeout(() => row.classList.add('dragging'), 0);
    });

    row.addEventListener('dragend', () => {
      row.classList.remove('dragging');
      this.dragSourceId = null;
      this.clearDropHighlights();
    });

    row.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'move';
      if (ruleId !== this.dragSourceId) {
        row.style.borderColor = '#3498db';
        row.style.background  = 'rgba(52,152,219,0.08)';
      }
    });

    row.addEventListener('dragleave', () => {
      if (ruleId !== this.dragSourceId) {
        row.style.borderColor = '#3d3d3d';
        row.style.background  = '#252525';
      }
    });

    row.addEventListener('drop', e => {
      e.preventDefault();
      if (this.dragSourceId && this.dragSourceId !== ruleId) {
        this.moveRule(this.dragSourceId, ruleId);
      }
    });
  }

  private clearDropHighlights() {
    this.rulesList?.querySelectorAll<HTMLElement>('.rule-row').forEach(r => {
      r.style.borderColor = '#3d3d3d';
      r.style.background  = '#252525';
    });
  }

  // ── Run / Stop ─────────────────────────────────────────────────────────

  private toggleScript() {
    if (scriptEngine.isRunning()) scriptEngine.stop();
    else scriptEngine.start();
    this.updateRunBtn();
    this.updateAutoTabIndicator();
  }

  private updateRunBtn() {
    if (!this.runBtn) return;
    const el = this.runBtn as HTMLElement;
    if (scriptEngine.isRunning()) {
      el.textContent = '⏹ Стоп';
      el.style.background = '#c0392b';
    } else {
      el.textContent = '▶ Запустить';
      el.style.background = '#27ae60';
    }
  }

  private updateAutoTabIndicator() {
    const btn = document.querySelector<HTMLElement>('.tab-btn[data-tab="script"]');
    if (!btn) return;
    btn.style.color = scriptEngine.isRunning() ? '#27ae60' : '';
  }

  syncUI() {
    this.updateRunBtn();
    this.updateAutoTabIndicator();
  }

  // ── Game-loop update ───────────────────────────────────────────────────

  update() {
    if (this.viewMode === 'flow') {
      this.updateFlowHighlights();
      return;
    }

    if (!this.rulesList) return;
    const member  = this.party.find(p => p.charId === this.selectedCharId);
    const running = scriptEngine.isRunning();
    const activeId = member ? scriptEngine.getActiveRuleId(member.entityId) : null;
    const path = (member && running) ? scriptEngine.getLastEvaluatedPath(member.entityId) : [];
    const pathMap = new Map(path.map(s => [s.ruleId, s]));

    this.rulesList.querySelectorAll<HTMLElement>('.rule-row:not(.dragging)').forEach(row => {
      const ruleId = row.dataset.ruleId!;
      const isActive = running && ruleId === activeId;
      row.style.borderColor = isActive ? '#27ae60' : '#3d3d3d';
      row.style.background  = isActive ? 'rgba(39,174,96,0.10)' : '#252525';

      const ind = row.querySelector<HTMLElement>('.rule-indicator');
      if (!ind) return;

      if (!running || path.length === 0) {
        ind.textContent = '';
        ind.title = '';
        return;
      }

      const step = pathMap.get(ruleId);
      if (!step) {
        ind.textContent = '⚪';
        ind.title = 'Не проверялось';
      } else if (step.conditionMet) {
        ind.textContent = '🟢';
        ind.title = 'Сработало';
      } else {
        ind.textContent = '🔴';
        ind.title = step.failReason ? `Условие ложно: ${step.failReason}` : 'Условие ложно';
      }
    });
  }
}

export const nodeEditor = new NodeEditor();
