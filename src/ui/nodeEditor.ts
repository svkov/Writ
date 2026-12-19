import {
  scriptEngine, Rule,
  createParallelScript,
  getRuleConditions, isParallelScript, isPriorityScript, normalizeCharacterScript,
} from '../core/scriptEngine';
import type { CharacterScript, CharacterScriptInput, TargetPriorityRule } from '../core/scriptEngine';
import { getArbitrationReasonLabel, renderFlowDiagram, updateFlowExecutionExplanation } from './flowRenderer';
import { createBasicAttackScript } from '../core/ruleTemplates';
import { ecs } from '../core/ecs';
import type { NameComponent, TargetComponent } from '../core/components';
import {
  appendActionControls,
  appendConditionControls,
  appendRuleAnalyzerFeedback,
  createCompatMigrationBanner,
  createEditablePriorityList,
  createRuleArbitrationNote,
} from './scriptEditorControls';
import { text, textf } from '../content/texts';
import type { QuickEditorFactory } from '../edition/quickEditor';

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

export interface PartyMember {
  entityId: string;
  charId: string;
  name: string;
}

class NodeEditor {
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
  private viewMode: 'list' | 'flow' | 'quick' = 'list';
  private quickEditor?: QuickEditorFactory;
  private quickPanel?: HTMLElement;
  private quickBack?: HTMLButtonElement;
  private priorityMode = false;
  private selectedScriptVersion: CharacterScript['version'] = 3;

  private charScripts: Map<string, CharacterScript> = new Map();
  private party: PartyMember[] = [];
  private selectedCharId: string | null = null;
  private enemyNames: string[] = [];
  public onCharacterSelected: ((entityId: string) => void) | null = null;
  public onScriptChanged: ((charId: string, script: CharacterScript) => void) | null = null;

  init(quickEditor?: QuickEditorFactory) {
    this.quickEditor = quickEditor;
    this.createPanel();
  }

  private createPanel() {
    const container = document.getElementById('tab-script');
    if (!container) return;

    container.innerHTML = `
      <div id="char-tabs" style="margin-bottom:10px;gap:4px;flex-wrap:wrap;display:none;"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;flex-wrap:wrap;">
        <span data-text-id="editor.node.title" style="font-weight:bold;font-size:13px;color:#3498db;white-space:nowrap;">${text('editor.node.title')}</span>
        <div id="view-toggle" style="display:flex;gap:3px;">
          <button id="view-list-btn" data-text-id="editor.node.viewList" style="${SBTN('background:#3498db;color:#fff;')}">${text('editor.node.viewList')}</button>
          <button id="view-flow-btn" data-text-id="editor.node.viewFlow" style="${SBTN('background:#252525;color:#888;border:1px solid #444;')}">${text('editor.node.viewFlow')}</button>
        </div>
        <span id="readonly-badge" data-text-id="editor.node.readonly" style="display:none;font-size:10px;color:#888;background:#252525;border:1px solid #444;border-radius:4px;padding:2px 7px;white-space:nowrap;">${text('editor.node.readonly')}</span>
      </div>
      <div data-text-id="editor.node.hint" style="margin:-2px 0 10px;font-size:11px;color:#8fa4bf;line-height:1.45;">
        ${text('editor.node.hint')}
      </div>
      <div id="priority-summary" style="display:none;flex-direction:column;gap:5px;margin-bottom:10px;"></div>
      <div id="rules-list" style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px;"></div>
      <div id="flow-view" style="display:none;flex-direction:column;gap:0;margin-bottom:8px;"></div>
      <button id="add-rule-btn" data-text-id="editor.node.addRule" style="${BTN('background:#252525;color:#aaa;border:1px dashed #555;width:100%;')}">
        ${text('editor.node.addRule')}
      </button>
    `;

    this.rulesList     = container.querySelector('#rules-list');
    this.charTabsEl    = container.querySelector('#char-tabs');
    this.addRuleBtn    = container.querySelector('#add-rule-btn');
    this.readonlyBadge = container.querySelector('#readonly-badge');
    this.flowContainer = container.querySelector('#flow-view');
    this.viewListBtn   = container.querySelector('#view-list-btn');
    this.viewFlowBtn   = container.querySelector('#view-flow-btn');
    this.prioritySummary = container.querySelector('#priority-summary');

    if (this.quickEditor) {
      this.viewMode = 'quick';
      this.quickPanel = document.createElement('div');
      this.quickPanel.id = 'quick-panel';
      this.quickPanel.hidden = true;
      container.prepend(this.quickPanel);
      this.quickBack = document.createElement('button');
      this.quickBack.dataset.quickBack = 'true';
      this.quickBack.textContent = text('workshop.script.quickBack');
      this.quickBack.onclick = () => this.switchView('quick');
      container.querySelector('#view-toggle')?.replaceChildren(this.quickBack);
      this.addRuleBtn?.remove();
      this.rulesList?.remove();
      this.prioritySummary?.remove();
      container.querySelector('[data-text-id="editor.node.hint"]')?.remove();
    } else {
      this.addRuleBtn?.addEventListener('click', () => this.addRule());
      this.viewListBtn?.addEventListener('click', () => this.switchView('list'));
      this.viewFlowBtn?.addEventListener('click', () => this.switchView('flow'));
    }
  }

  setReadOnly(value: boolean) {
    this.readOnly = value;
    if (this.readonlyBadge) this.readonlyBadge.style.display = value ? '' : 'none';
    this.switchView(value ? 'flow' : this.quickEditor ? 'quick' : 'list');
  }

  // ── Переключение видов ────────────────────────────────────────────────

  private switchView(mode: 'list' | 'flow' | 'quick') {
    if (mode === 'quick' && this.readOnly) return;
    this.viewMode = mode;
    if (this.quickPanel) {
      this.quickPanel.hidden = mode !== 'quick';
      this.quickPanel.parentElement!.scrollTop = 0;
      if (mode !== 'quick') this.quickPanel.replaceChildren();
    }
    if (this.quickBack) this.quickBack.hidden = this.readOnly;
    if (this.rulesList)     this.rulesList.style.display     = mode === 'list' ? 'flex' : 'none';
    if (this.flowContainer) this.flowContainer.style.display = mode === 'flow' ? 'flex' : 'none';
    if (this.addRuleBtn)    this.addRuleBtn.style.display    = (mode === 'list' && !this.readOnly) ? '' : 'none';

    const activeStyle   = SBTN('background:#3498db;color:#fff;');
    const inactiveStyle = SBTN('background:#252525;color:#888;border:1px solid #444;');
    if (this.viewListBtn) this.viewListBtn.style.cssText = mode === 'list' ? activeStyle : inactiveStyle;
    if (this.viewFlowBtn) this.viewFlowBtn.style.cssText = mode === 'flow' ? activeStyle : inactiveStyle;

    this.renderCurrentView();
  }

  private renderCurrentView() {
    if (this.viewMode === 'quick') {
      if (!this.quickEditor || !this.quickPanel || !this.selectedCharId || this.readOnly) return;
      const charId = this.selectedCharId;
      this.quickPanel.replaceChildren(this.quickEditor({
        charId,
        enemyNames: this.enemyNames,
        party: this.party,
        select: id => this.selectCharacter(id, true),
        read: () => this.buildCurrentScript(),
        apply: next => {
          if (this.readOnly || charId !== this.selectedCharId) return;
          this.loadSelectedScript(next);
          this.syncRules();
        },
        flow: () => this.switchView('flow'),
      }));
      return;
    }
    if (this.viewMode === 'flow') this.renderFlow();
    else this.renderRules();
  }

  // ── Управление пачкой ─────────────────────────────────────────────────

  resetParty() {
    // On a profile reset the previous selection must not write its rules into the new party.
    this.selectedCharId = null;
    this.charScripts.clear();
    this.setParty([]);
  }

  setParty(party: PartyMember[]) {
    this.party = party;
    for (const member of party) {
      if (!this.charScripts.has(member.charId)) {
        this.charScripts.set(
          member.charId,
          member.charId === 'archer' ? this.makeDefaultScript() : createParallelScript([], [])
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
    if (member) this.selectCharacter(member.charId, false);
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
    const next = new Map(Array.from(scripts.entries()).map(([charId, script]) => [charId, normalizeCharacterScript(script)]));
    if (this.quickEditor) {
      // A partial save has no entry yet for newly recruited heroes. Keep the defaults set by setParty.
      for (const {charId} of this.party) {
        const existing = this.charScripts.get(charId);
        if (existing && !next.has(charId)) next.set(charId, existing);
      }
    }
    this.charScripts = next;
    if (this.selectedCharId && this.charScripts.has(this.selectedCharId)) {
      this.loadSelectedScript(this.charScripts.get(this.selectedCharId) ?? normalizeCharacterScript([]));
      this.syncAllToEngine();
      this.renderCurrentView();
    }
  }

  private selectCharacter(charId: string, notify = false) {
    if (this.selectedCharId) {
      this.charScripts.set(this.selectedCharId, this.buildCurrentScript());
    }
    this.selectedCharId = charId;
    this.loadSelectedScript(this.charScripts.get(charId) ?? normalizeCharacterScript([]));
    this.syncAllToEngine();
    // Sprint 52.5 (F-11): сохраняем scrollTop #tab-script перед пересозданием DOM,
    // иначе смена персонажа сбрасывает позицию скролла редактора.
    const scriptTab = document.getElementById('tab-script');
    const savedScroll = scriptTab ? scriptTab.scrollTop : 0;
    this.renderCharTabs();
    this.renderCurrentView();
    if (scriptTab) scriptTab.scrollTop = savedScroll;
    if (notify) {
      const member = this.party.find(p => p.charId === charId);
      if (member) this.onCharacterSelected?.(member.entityId);
    }
  }

  private makeDefaultScript(): CharacterScript {
    return createBasicAttackScript(makeRuleId);
  }

  private loadSelectedScript(script: CharacterScript) {
    const normalized = normalizeCharacterScript(script);
    this.selectedScriptVersion = normalized.version;
    if (isPriorityScript(normalized)) {
      this.priorityMode = true;
      this.targetPriorities = [...normalized.targetPriorities];
    } else {
      this.priorityMode = false;
      this.targetPriorities = [];
    }
    this.rules = [...normalized.rules];
    // Imported rules may already use numbers from the current session's counter.
    for (const {id} of [...this.rules, ...this.targetPriorities]) {
      const suffix = /^rule_(\d+)$/.exec(id)?.[1];
      if (suffix && Number.isSafeInteger(Number(suffix))) ruleCounter = Math.max(ruleCounter, Number(suffix));
    }
  }

  private buildCurrentScript(): CharacterScript {
    if (this.priorityMode) {
      return this.selectedScriptVersion === 2
        ? { version: 2, targetPriorities: [...this.targetPriorities], rules: [...this.rules] }
        : { version: 3, targetPriorities: [...this.targetPriorities], rules: [...this.rules] };
    }
    return { version: 1, rules: [...this.rules] };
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
      btn.addEventListener('click', () => this.selectCharacter(member.charId, true));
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

  private enablePriorityMode() {
    this.priorityMode = true;
    this.selectedScriptVersion = 3;
    this.targetPriorities = [{
      id: makeRuleId(),
      enabled: true,
      selector: { type: 'target_priority', value: 'any' },
    }];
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
    if (this.selectedCharId) {
      const script = this.buildCurrentScript();
      this.charScripts.set(this.selectedCharId, script);
      this.onScriptChanged?.(this.selectedCharId, script);
    }
    this.syncAllToEngine();
    this.quickPanel?.dispatchEvent(new Event('quick-script-changed', { bubbles: true }));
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
    const currentScript = this.buildCurrentScript();
    if (this.prioritySummary) {
      this.prioritySummary.innerHTML = '';
      this.prioritySummary.style.display = (this.priorityMode || !this.readOnly) ? 'flex' : 'none';
      if (!this.readOnly && !isParallelScript(currentScript)) {
        const banner = createCompatMigrationBanner({
          script: currentScript,
          charId: this.selectedCharId ?? '',
          onApply: (nextScript) => {
            this.selectedScriptVersion = 3;
            this.loadSelectedScript(nextScript);
            this.syncRules();
            this.renderCurrentView();
          },
        });
        if (banner) this.prioritySummary.appendChild(banner);
      }
      if (this.priorityMode) {
        const title = document.createElement('div');
        title.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8ab4d8;';
        title.textContent = text('editor.node.priorityTitle');
        title.dataset.textId = 'editor.node.priorityTitle';
        this.prioritySummary.appendChild(title);
        this.prioritySummary.appendChild(createEditablePriorityList({
          priorities: this.targetPriorities,
          enemyNames: this.enemyNames,
          mode: 'full',
          disabled: this.readOnly,
          makePriorityId: makeRuleId,
          onChange: () => {
            this.syncRules();
            this.renderCurrentView();
          },
        }));
      } else if (!this.readOnly) {
        const note = document.createElement('div');
        note.style.cssText = 'font-size:11px;color:#8fa4bf;line-height:1.45;';
        note.textContent = text('editor.node.legacyPreset');
        note.dataset.textId = 'editor.node.legacyPreset';
        this.prioritySummary.appendChild(note);

        const enable = document.createElement('button');
        enable.dataset.enablePriorityMode = this.selectedCharId ?? 'true';
        enable.textContent = text('editor.node.enablePriority');
        enable.dataset.textId = 'editor.node.enablePriority';
        enable.style.cssText = BTN('background:#c6922b;color:#1f1606;align-self:flex-start;');
        enable.addEventListener('click', () => this.enablePriorityMode());
        this.prioritySummary.appendChild(enable);
      }
    }
    this.rules.forEach((rule, idx) => {
      const row = this.buildRuleRow(rule, idx);
      this.rulesList!.appendChild(row);
    });
    if (this.priorityMode) this.rulesList.appendChild(createRuleArbitrationNote(false, this.selectedScriptVersion === 2 ? 2 : 3));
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
    labelInput.placeholder = text('editor.node.rulePlaceholder');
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
      ifLabel.textContent = conditionIndex === 0 ? text('editor.node.if') : text('editor.node.and');
      ifLabel.dataset.textId = conditionIndex === 0 ? 'editor.node.if' : 'editor.node.and';
      ifLabel.style.cssText = LBL;
      conditionRow.appendChild(ifLabel);
      appendConditionControls(conditionRow, {
        rule,
        conditionIndex,
        condition,
        charId: this.selectedCharId ?? '',
        disabled: this.readOnly,
        selectStyle: SEL(),
        lockedSkillTitle: text('editor.node.lockedSkillTitle'),
        onChange: ({ rerender: shouldRerender } = {}) => {
          this.syncRules();
          void shouldRerender;
          this.renderCurrentView();
        },
      });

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
      addConditionBtn.textContent = text('editor.node.addCondition');
      addConditionBtn.dataset.textId = 'editor.node.addCondition';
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
    toLabel.textContent = text('editor.node.then');
    toLabel.dataset.textId = 'editor.node.then';
    toLabel.style.cssText = LBL.replace('#5b8db8', '#5baa7a');
    row.appendChild(toLabel);

    appendActionControls(row, {
      rule,
      charId: this.selectedCharId ?? '',
      enemyNames: this.enemyNames,
      priorityMode: this.priorityMode,
      disabled: this.readOnly,
      selectStyle: SEL(),
      lockedSkillTitle: text('editor.node.lockedSkillTitle'),
      onChange: ({ rerender: shouldRerender } = {}) => {
        this.syncRules();
        void shouldRerender;
        this.renderCurrentView();
      },
    });

    if (!this.readOnly) {
      appendRuleAnalyzerFeedback(row, {
        rule,
        charId: this.selectedCharId ?? '',
        scriptVersion: this.selectedScriptVersion,
        allRules: this.rules,
        targetPriorities: this.targetPriorities,
        onChange: ({ rerender: shouldRerender } = {}) => {
          this.syncRules();
          if (shouldRerender) this.renderCurrentView();
        },
      });
    }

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
    const debug = scriptEngine.getLastEvaluationDebug(member.entityId);
    const selectedPriorityId = scriptEngine.getSelectedPriorityId(member.entityId);
    const activeRuleId = scriptEngine.getActiveRuleId(member.entityId);
    const entity = ecs.getEntity(member.entityId);
    const targetId = entity ? ecs.getComponent<TargetComponent>(entity, 'target')?.targetId ?? null : null;
    const targetEntity = targetId ? ecs.getEntity(targetId) : null;
    const targetName = targetEntity ? ecs.getComponent<NameComponent>(targetEntity, 'name')?.name ?? null : null;

    this.flowContainer.querySelectorAll<HTMLElement>('.flow-rule').forEach(ruleRow => {
      const condEl = ruleRow.querySelector<HTMLElement>('.flow-cond');
      const actEl  = ruleRow.querySelector<HTMLElement>('.flow-act');
      const yesEl  = ruleRow.querySelector<HTMLElement>('.flow-yes');
      const noteEl = ruleRow.querySelector<HTMLElement>('.flow-reject-note');
      if (condEl) { condEl.style.borderColor = '#2c3e50'; condEl.style.background = '#1a2233'; }
      if (actEl)  { actEl.style.borderColor  = '#1e3a1e'; actEl.style.background  = '#1a2a1a'; }
      if (yesEl)  yesEl.style.color = '#444';
      if (noteEl) { noteEl.style.display = 'none'; noteEl.textContent = ''; }
    });
    this.flowContainer.querySelectorAll<HTMLElement>('.flow-no span').forEach(el => {
      el.style.color = '#333';
    });
    this.flowContainer.querySelectorAll<HTMLElement>('.flow-priority').forEach(priorityRow => {
      priorityRow.style.borderColor = '#324562';
      priorityRow.style.background = '#1b2334';
    });

    if (selectedPriorityId) {
      const priorityRow = this.flowContainer.querySelector<HTMLElement>(`.flow-priority[data-priority-id="${selectedPriorityId}"]`);
      if (priorityRow) {
        priorityRow.style.borderColor = '#27ae60';
        priorityRow.style.background = 'rgba(39,174,96,0.08)';
      }
    }

    updateFlowExecutionExplanation(this.flowContainer, {
      selectedPriorityId,
      activeRuleId,
      targetName,
      running,
      matchedRuleIds: debug?.matchedRuleIds,
      rejectedCandidates: debug?.rejectedCandidates,
      arbitrationReason: debug?.arbitrationReason,
    });

    if (!running || path.length === 0) return;

    for (const step of path) {
      const ruleRow = this.flowContainer.querySelector<HTMLElement>(`.flow-rule[data-rule-id="${step.ruleId}"]`);
      if (!ruleRow) continue;

      const condEl = ruleRow.querySelector<HTMLElement>('.flow-cond');
      const actEl  = ruleRow.querySelector<HTMLElement>('.flow-act');
      const yesEl  = ruleRow.querySelector<HTMLElement>('.flow-yes');

      if (step.conditionMet) {
        if (condEl) { condEl.style.borderColor = '#27ae60'; condEl.style.background = 'rgba(39,174,96,0.08)'; }
        if (yesEl)  yesEl.style.color = '#27ae60';
        const rejected = debug?.rejectedCandidates.find(candidate => candidate.ruleId === step.ruleId);
        if (step.ruleId === activeRuleId) {
          if (actEl) { actEl.style.borderColor = '#27ae60'; actEl.style.background = 'rgba(39,174,96,0.08)'; }
        } else if (rejected) {
          if (actEl) { actEl.style.borderColor = '#c6922b'; actEl.style.background = 'rgba(198,146,43,0.10)'; }
          const note = ruleRow.querySelector<HTMLElement>('.flow-reject-note');
          if (note) {
            note.style.display = '';
            note.textContent = getArbitrationReasonLabel(rejected.reason);
          }
        }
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

  // ── Running indicator ─────────────────────────────────────────────────

  private updateAutoTabIndicator() {
    const btn = document.querySelector<HTMLElement>('.tab-btn[data-tab="script"]');
    if (!btn) return;
    btn.style.color = scriptEngine.isRunning() ? '#27ae60' : '';
  }

  syncUI() {
    this.updateAutoTabIndicator();
  }

  // ── Game-loop update ───────────────────────────────────────────────────

  update() {
    if (this.viewMode === 'quick') return;
    if (this.viewMode === 'flow') {
      this.updateFlowHighlights();
      return;
    }

    if (!this.rulesList) return;
    const member  = this.party.find(p => p.charId === this.selectedCharId);
    const running = scriptEngine.isRunning();
    const activeId = member ? scriptEngine.getActiveRuleId(member.entityId) : null;
    const debug = member ? scriptEngine.getLastEvaluationDebug(member.entityId) : null;
    const path = (member && running) ? scriptEngine.getLastEvaluatedPath(member.entityId) : [];
    const pathMap = new Map(path.map(s => [s.ruleId, s]));
    const rejectedMap = new Map((debug?.rejectedCandidates ?? []).map(candidate => [candidate.ruleId, candidate.reason]));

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
        ind.title = text('editor.node.indicator.notChecked');
      } else if (step.conditionMet) {
        const rejectedReason = rejectedMap.get(ruleId);
        if (ruleId === activeId) {
          ind.textContent = '🟢';
          ind.title = text('editor.node.indicator.executed');
        } else if (rejectedReason) {
          ind.textContent = '🟡';
          ind.title = textf('editor.node.rejectedReason', {
            reason: getArbitrationReasonLabel(rejectedReason),
          });
        } else {
          ind.textContent = '🟢';
          ind.title = text('editor.node.indicator.conditionMatched');
        }
      } else {
        ind.textContent = '🔴';
        ind.title = step.failReason
          ? textf('editor.node.conditionFalseReason', { reason: step.failReason })
          : text('editor.node.indicator.conditionFalse');
      }
    });
  }
}

export const nodeEditor = new NodeEditor();
