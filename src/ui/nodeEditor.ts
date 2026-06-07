import {
  scriptEngine,
  CONDITION_OPTIONS,
  ACTION_OPTIONS,
  ScriptRuleConfig
} from '../core/scriptEngine';

let ruleCounter = 0;
function makeRuleId(): string { return `rule_${++ruleCounter}`; }

const BTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:5px;font-weight:bold;font-size:12px;padding:6px 13px;${extra}`;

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

  private rules: ScriptRuleConfig[] = [];
  private dragSourceId: string | null = null;
  private readOnly = false;

  // Скрипты хранятся по charId (сохраняются между уровнями)
  private charScripts: Map<string, ScriptRuleConfig[]> = new Map();
  private party: PartyMember[] = [];
  private selectedCharId: string | null = null;

  init() {
    this.createPanel();
  }

  // ── Контент редактора вставляется в вкладку W (#tab-script) ─────────

  private createPanel() {
    const container = document.getElementById('tab-script');
    if (!container) return;

    container.innerHTML = `
      <div id="char-tabs" style="margin-bottom:10px;gap:4px;flex-wrap:wrap;display:none;"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
        <span style="font-weight:bold;font-size:13px;color:#3498db;white-space:nowrap;">⚡ Скрипт</span>
        <span id="readonly-badge" style="display:none;font-size:10px;color:#888;background:#252525;border:1px solid #444;border-radius:4px;padding:2px 7px;white-space:nowrap;">только просмотр</span>
        <button id="script-run-btn" style="${BTN('background:#27ae60;color:#fff;')}">▶ Запустить</button>
      </div>
      <div id="rules-list" style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px;"></div>
      <button id="add-rule-btn" style="${BTN('background:#252525;color:#aaa;border:1px dashed #555;width:100%;')}">
        + Добавить правило
      </button>
    `;

    this.runBtn       = container.querySelector('#script-run-btn');
    this.rulesList    = container.querySelector('#rules-list');
    this.charTabsEl   = container.querySelector('#char-tabs');
    this.addRuleBtn   = container.querySelector('#add-rule-btn');
    this.readonlyBadge = container.querySelector('#readonly-badge');

    this.runBtn?.addEventListener('click', () => this.toggleScript());
    this.addRuleBtn?.addEventListener('click', () => this.addRule());
  }

  setReadOnly(value: boolean) {
    this.readOnly = value;
    if (this.addRuleBtn) this.addRuleBtn.style.display = value ? 'none' : '';
    if (this.readonlyBadge) this.readonlyBadge.style.display = value ? '' : 'none';
    this.renderRules();
  }

  // ── Управление пачкой персонажей ─────────────────────────────────────

  setParty(party: PartyMember[]) {
    this.party = party;

    // Инициализируем скрипты для новых персонажей (не затираем существующие)
    for (const member of party) {
      if (!this.charScripts.has(member.charId)) {
        this.charScripts.set(
          member.charId,
          member.charId === 'archer' ? this.makeDefaultRules() : []
        );
      }
    }

    this.renderCharTabs();

    // selectCharacter вызовет syncAllToEngine с новыми entityId
    const archer = party.find(p => p.charId === 'archer') ?? party[0];
    if (archer) this.selectCharacter(archer.charId);
  }

  selectCharacterByEntityId(entityId: string) {
    const member = this.party.find(p => p.entityId === entityId);
    if (member) this.selectCharacter(member.charId);
  }

  getCharScripts(): Map<string, ScriptRuleConfig[]> {
    if (this.selectedCharId) {
      this.charScripts.set(this.selectedCharId, [...this.rules]);
    }
    return new Map(this.charScripts);
  }

  setCharScripts(scripts: Map<string, ScriptRuleConfig[]>) {
    this.charScripts = new Map(scripts);
    if (this.selectedCharId && this.charScripts.has(this.selectedCharId)) {
      this.rules = [...(this.charScripts.get(this.selectedCharId) ?? [])];
      this.syncAllToEngine();
      this.renderRules();
    }
  }

  private selectCharacter(charId: string) {
    // Сохраняем текущие правила
    if (this.selectedCharId) {
      this.charScripts.set(this.selectedCharId, [...this.rules]);
    }

    this.selectedCharId = charId;
    this.rules = [...(this.charScripts.get(charId) ?? [])];

    this.syncAllToEngine();
    this.renderCharTabs();
    this.renderRules();
  }

  private makeDefaultRules(): ScriptRuleConfig[] {
    return [
      { id: makeRuleId(), condition: { type: 'enemy_class_present', value: 'support' }, action: { type: 'switch_target_by_class', value: 'support' } },
      { id: makeRuleId(), condition: { type: 'target_dead' },                           action: { type: 'switch_target_lowest_hp' } },
      { id: makeRuleId(), condition: { type: 'cooldown_ready' },                        action: { type: 'attack_target' } },
    ];
  }

  private renderCharTabs() {
    if (!this.charTabsEl) return;
    this.charTabsEl.innerHTML = '';

    if (this.party.length <= 1) {
      this.charTabsEl.style.display = 'none';
      return;
    }

    this.charTabsEl.style.display = 'flex';

    for (const member of this.party) {
      const isSelected = member.charId === this.selectedCharId;
      const btn = document.createElement('button');
      btn.textContent = member.name;
      btn.style.cssText =
        `border:none;cursor:pointer;border-radius:4px;font-size:11px;font-weight:bold;` +
        `padding:4px 10px;transition:background .15s,color .15s;` +
        (isSelected
          ? 'background:#3498db;color:#fff;'
          : 'background:#252525;color:#888;border:1px solid #444;');
      btn.addEventListener('click', () => this.selectCharacter(member.charId));
      this.charTabsEl!.appendChild(btn);
    }
  }

  // ── Правила ──────────────────────────────────────────────────────────

  private addRule() {
    this.rules.push({
      id: makeRuleId(),
      condition: { ...CONDITION_OPTIONS[0].condition },
      action:    { ...ACTION_OPTIONS[0].action },
    });
    this.syncRules();
    this.renderRules();
  }

  private deleteRule(ruleId: string) {
    this.rules = this.rules.filter(r => r.id !== ruleId);
    this.syncRules();
    this.renderRules();
  }

  private moveRule(fromId: string, toId: string) {
    const fi = this.rules.findIndex(r => r.id === fromId);
    const ti = this.rules.findIndex(r => r.id === toId);
    if (fi === -1 || ti === -1 || fi === ti) return;
    const [moved] = this.rules.splice(fi, 1);
    this.rules.splice(ti, 0, moved);
    this.syncRules();
    this.renderRules();
  }

  private updateRuleCondition(ruleId: string, optIdx: number) {
    const rule = this.rules.find(r => r.id === ruleId);
    if (rule) { rule.condition = { ...CONDITION_OPTIONS[optIdx].condition }; this.syncRules(); }
  }

  private updateRuleAction(ruleId: string, optIdx: number) {
    const rule = this.rules.find(r => r.id === ruleId);
    if (rule) { rule.action = { ...ACTION_OPTIONS[optIdx].action }; this.syncRules(); }
  }

  // Синхронизирует rules → charScripts → scriptEngine для всех персонажей
  private syncRules() {
    if (this.selectedCharId) {
      this.charScripts.set(this.selectedCharId, this.rules);
    }
    this.syncAllToEngine();
  }

  private syncAllToEngine() {
    for (const member of this.party) {
      const rules = this.charScripts.get(member.charId) ?? [];
      scriptEngine.setEntityRules(member.entityId, rules);
    }
  }

  // ── Рендер строк ─────────────────────────────────────────────────────

  private renderRules() {
    if (!this.rulesList) return;
    this.rulesList.innerHTML = '';

    const SEL = 'flex:1;min-width:0;background:#2d2d2d;color:#ddd;border:1px solid #555;' +
                'padding:4px 6px;border-radius:4px;font-size:11px;';

    this.rules.forEach((rule, idx) => {
      const ci = CONDITION_OPTIONS.findIndex(
        o => o.condition.type === rule.condition.type && o.condition.value === rule.condition.value
      );
      const ai = ACTION_OPTIONS.findIndex(
        o => o.action.type === rule.action.type && o.action.value === rule.action.value
      );

      const row = document.createElement('div');
      row.className = 'rule-row';
      row.dataset.ruleId = rule.id;
      row.style.cssText =
        'display:flex;align-items:center;gap:5px;padding:6px 8px;' +
        'background:#252525;border-radius:6px;border:1.5px solid #3d3d3d;' +
        'transition:border-color .15s,background .15s;cursor:default;';

      const dragHandleStyle = this.readOnly
        ? 'cursor:default;color:#333;font-size:14px;line-height:1;flex-shrink:0;padding:2px 3px;user-select:none;-webkit-user-select:none;'
        : 'cursor:grab;color:#555;font-size:14px;line-height:1;flex-shrink:0;padding:2px 3px;user-select:none;-webkit-user-select:none;';

      row.innerHTML = `
        <span class="drag-handle" title="${this.readOnly ? '' : 'Перетащить'}"
          style="${dragHandleStyle}">⠿</span>
        <span style="color:#555;font-size:10px;min-width:12px;text-align:right;flex-shrink:0;">${idx + 1}</span>
        <select class="cond-sel" style="${SEL}" ${this.readOnly ? 'disabled' : ''}>
          ${CONDITION_OPTIONS.map((o, i) =>
            `<option value="${i}"${i === ci ? ' selected' : ''}>${o.label}</option>`
          ).join('')}
        </select>
        <span style="color:#3498db;font-size:13px;flex-shrink:0;">→</span>
        <select class="act-sel" style="${SEL}" ${this.readOnly ? 'disabled' : ''}>
          ${ACTION_OPTIONS.map((o, i) =>
            `<option value="${i}"${i === ai ? ' selected' : ''}>${o.label}</option>`
          ).join('')}
        </select>
        <button class="del-btn"
          style="${BTN('background:#a93226;color:#fff;padding:3px 7px;flex-shrink:0;')}${this.readOnly ? 'display:none;' : ''}">✕</button>
      `;

      const condSel = row.querySelector<HTMLSelectElement>('.cond-sel')!;
      const actSel  = row.querySelector<HTMLSelectElement>('.act-sel')!;
      const delBtn  = row.querySelector<HTMLButtonElement>('.del-btn')!;

      if (!this.readOnly) {
        condSel.addEventListener('change', () => this.updateRuleCondition(rule.id, +condSel.value));
        actSel.addEventListener('change',  () => this.updateRuleAction(rule.id, +actSel.value));
        delBtn.addEventListener('click',   () => this.deleteRule(rule.id));
      }

      if (!this.readOnly) this.addDragHandlers(row, rule.id);
      this.rulesList!.appendChild(row);
    });
  }

  // ── Drag-and-drop ─────────────────────────────────────────────────────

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

  // ── Run / Stop ────────────────────────────────────────────────────────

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

  // ── Game-loop update ──────────────────────────────────────────────────

  update() {
    if (!this.rulesList) return;

    const member = this.party.find(p => p.charId === this.selectedCharId);
    const activeId = member ? scriptEngine.getActiveRuleId(member.entityId) : null;
    const running  = scriptEngine.isRunning();

    this.rulesList.querySelectorAll<HTMLElement>('.rule-row:not(.dragging)').forEach(row => {
      const isActive = running && row.dataset.ruleId === activeId;
      row.style.borderColor = isActive ? '#27ae60' : '#3d3d3d';
      row.style.background  = isActive ? 'rgba(39,174,96,0.10)' : '#252525';
    });
  }
}

export const nodeEditor = new NodeEditor();
