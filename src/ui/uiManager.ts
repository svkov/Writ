// Менеджер пользовательского интерфейса

export type TimeScale = 0 | 1 | 2;

interface SkillDef {
  id: string;
  key?: string;
  icon: string;
  name: string;
  desc: string;
}

const BASIC_ATTACK_SKILL: SkillDef = {
  id: 'basic_attack', key: 'Space', icon: '⚔️', name: 'Атака', desc: 'Базовая атака · КД 1.2с',
};

const ARCHER_SKILLS: SkillDef[] = [
  { id: 'active_skill_1', key: '1', icon: '🎯', name: 'Точный выстрел', desc: '250% ATK · КД 8с' },
  { id: 'active_skill_2', key: '2', icon: '💥', name: 'Залп', desc: '80% ATK по всем · КД 12с' },
];

const PASSIVE_SKILLS: Record<string, SkillDef> = {
  healer: { id: 'passive_healer', icon: '💊', name: 'Лечение', desc: 'Лечит союзника с мин. HP на 20% · КД 4с' },
  paladin: { id: 'passive_paladin', icon: '🛡️', name: 'Провокация', desc: 'Все враги переключаются на него · КД 6с' },
};

export interface PartyMemberInfo {
  entityId: string;
  charId: string;
  name: string;
}

export class UIManager {
  public timeScale: TimeScale = 1;
  private skillSlots: Map<string, HTMLElement> = new Map();
  private tooltipEl: HTMLElement | null = null;

  public currentCharId: string | null = null;
  public currentEntityId: string | null = null;
  public passiveSlotKey: string | null = null;
  public onPassiveSkillActivate: ((entityId: string) => void) | null = null;
  public onBasicAttack: ((entityId: string) => void) | null = null;
  public onPartyMemberSelected: ((entityId: string) => void) | null = null;

  private partyMemberEls: Map<string, HTMLElement> = new Map();

  constructor() {
    this.createTooltip();
    this.initSpeedControls();
    this.initTabs();
    this.initResizeHandle();
  }

  private createTooltip() {
    const el = document.createElement('div');
    el.id = 'skill-tooltip';
    Object.assign(el.style, {
      position: 'fixed',
      zIndex: '1000',
      background: 'rgba(15,15,15,0.97)',
      color: '#fff',
      padding: '8px 12px',
      borderRadius: '6px',
      fontSize: '12px',
      pointerEvents: 'none',
      display: 'none',
      border: '1px solid #555',
      whiteSpace: 'nowrap',
    });
    document.body.appendChild(el);
    this.tooltipEl = el;
  }

  private showTooltip(slot: HTMLElement, name: string, desc: string) {
    if (!this.tooltipEl) return;
    this.tooltipEl.innerHTML =
      `<div style="font-weight:bold;margin-bottom:3px">${name}</div>` +
      `<div style="color:#aaa;font-size:11px">${desc}</div>`;
    this.tooltipEl.style.display = 'block';

    const rect = slot.getBoundingClientRect();
    const tw = this.tooltipEl.offsetWidth;
    const left = Math.max(8, rect.left + rect.width / 2 - tw / 2);
    const top = rect.top - this.tooltipEl.offsetHeight - 8;
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  private hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
  }

  private initResizeHandle() {
    const handle = document.getElementById('bottom-resize-handle');
    const bar = document.getElementById('bottom-bar');
    if (!handle || !bar) return;

    handle.addEventListener('mousedown', (e) => {
      const startY = e.clientY;
      const startHeight = bar.offsetHeight;
      handle.classList.add('dragging');
      document.body.style.userSelect = 'none';

      const onMove = (ev: MouseEvent) => {
        const newHeight = Math.max(80, Math.min(500, startHeight + startY - ev.clientY));
        bar.style.height = `${newHeight}px`;
      };

      const onUp = () => {
        handle.classList.remove('dragging');
        document.body.style.userSelect = '';
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      e.preventDefault();
    });
  }

  private initSpeedControls() {
    const buttons = document.querySelectorAll('.speed-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const speed = parseInt(target.dataset.speed || '1') as TimeScale;
        this.timeScale = speed;

        buttons.forEach(b => b.classList.remove('active'));
        target.classList.add('active');

        console.log(`⏱ Скорость изменена на: ${speed === 0 ? 'ПАУЗА' : speed + 'x'}`);
      });
    });
  }

  private initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabId = (btn as HTMLElement).dataset.tab;
        if (tabId) this.switchTab(tabId);
      });
    });

    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).matches('input, select, textarea')) return;
      if (e.code === 'KeyQ') this.switchTab('skills');
      else if (e.code === 'KeyW') this.switchTab('script');
      else if (e.code === 'KeyE') this.switchTab('party');
    });

    void tabContents; // used via CSS id matching
  }

  public switchTab(tabId: string) {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', (b as HTMLElement).dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `tab-${tabId}`);
    });
  }

  // ── Скилл-бар: переключение по персонажу ────────────────────────────

  public switchToCharacter(charId: string, entityId: string) {
    this.currentCharId = charId;
    this.currentEntityId = entityId;
    this.passiveSlotKey = null;
    this.clearSkillBar();

    if (charId === 'archer') {
      this.initArcherSkills();
    } else {
      const passive = PASSIVE_SKILLS[charId];
      if (passive) {
        this.initPassiveSkill(passive, entityId);
        this.passiveSlotKey = passive.id;
      }
    }

    // Подсветить в панели отряда
    this.partyMemberEls.forEach((el, id) => {
      el.style.borderColor = id === entityId ? '#3498db' : '#444';
    });
  }

  private clearSkillBar() {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;
    skillBar.innerHTML = '';
    this.skillSlots.clear();
  }

  private initArcherSkills() {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;

    // Слот базовой атаки — первый, горячая клавиша Space
    const basicSlot = document.createElement('div');
    basicSlot.className = 'skill-slot';
    basicSlot.id = `slot-${BASIC_ATTACK_SKILL.id}`;
    basicSlot.innerHTML = `
      <span class="key-hint">${BASIC_ATTACK_SKILL.key}</span>
      <span>${BASIC_ATTACK_SKILL.icon}</span>
      <div class="cooldown-overlay" style="height: 0%; display: none;"></div>
    `;
    basicSlot.addEventListener('mouseenter', () => this.showTooltip(basicSlot, BASIC_ATTACK_SKILL.name, BASIC_ATTACK_SKILL.desc));
    basicSlot.addEventListener('mouseleave', () => this.hideTooltip());
    basicSlot.addEventListener('click', () => {
      if (this.currentEntityId) this.onBasicAttack?.(this.currentEntityId);
    });
    skillBar.appendChild(basicSlot);
    this.skillSlots.set(BASIC_ATTACK_SKILL.id, basicSlot);

    ARCHER_SKILLS.forEach(skill => {
      const slot = document.createElement('div');
      slot.className = 'skill-slot';
      slot.id = `slot-${skill.id}`;
      slot.innerHTML = `
        <span class="key-hint">${skill.key}</span>
        <span>${skill.icon}</span>
        <div class="cooldown-overlay" style="height: 0%; display: none;"></div>
      `;
      slot.addEventListener('mouseenter', () => this.showTooltip(slot, skill.name, skill.desc));
      slot.addEventListener('mouseleave', () => this.hideTooltip());
      skillBar.appendChild(slot);
      this.skillSlots.set(skill.id, slot);
    });
  }

  private initPassiveSkill(skill: SkillDef, entityId: string) {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;

    const slot = document.createElement('div');
    slot.className = 'skill-slot';
    slot.id = `slot-${skill.id}`;
    slot.style.cursor = 'pointer';
    slot.innerHTML = `
      <span style="position:absolute;top:2px;left:4px;font-size:9px;color:#aaa;line-height:1;">1</span>
      <span>${skill.icon}</span>
      <div class="cooldown-overlay" style="height: 0%; display: none;"></div>
    `;
    slot.addEventListener('mouseenter', () => this.showTooltip(slot, skill.name, skill.desc));
    slot.addEventListener('mouseleave', () => this.hideTooltip());
    slot.addEventListener('click', () => this.onPassiveSkillActivate?.(entityId));
    skillBar.appendChild(slot);
    this.skillSlots.set(skill.id, slot);
  }

  // ── Обновление кулдаунов ─────────────────────────────────────────────

  public updateSkillCooldown(skillId: string, currentCd: number, maxCd: number) {
    const slot = this.skillSlots.get(skillId);
    if (!slot) return;

    const overlay = slot.querySelector('.cooldown-overlay') as HTMLElement;
    if (!overlay) return;

    if (currentCd > 0 && maxCd > 0) {
      const progress = (currentCd / maxCd) * 100;
      overlay.style.height = `${progress}%`;
      overlay.textContent = currentCd.toFixed(1);
      overlay.style.display = 'flex';
    } else {
      overlay.style.height = '0%';
      overlay.textContent = '';
      overlay.style.display = 'none';
    }
  }

  public resetAllCooldowns() {
    this.skillSlots.forEach((_, skillId) => {
      this.updateSkillCooldown(skillId, 0, 1);
    });
  }

  // ── Вкладка E — Отряд ───────────────────────────────────────────────

  public initPartyTab(party: PartyMemberInfo[]) {
    const tab = document.getElementById('tab-party');
    if (!tab) return;
    tab.innerHTML = '';
    this.partyMemberEls.clear();

    for (const member of party) {
      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:10px', 'padding:7px 10px',
        'background:#2a2a2a', 'border-radius:6px', 'cursor:pointer',
        'border:2px solid #444', 'transition:border-color .15s',
      ].join(';');

      const nameEl = document.createElement('span');
      nameEl.style.cssText = 'font-weight:bold;font-size:13px;min-width:60px;color:#eee;';
      nameEl.textContent = member.name;
      row.appendChild(nameEl);

      const barWrap = document.createElement('div');
      barWrap.style.cssText = 'flex:1;height:12px;background:#333;border-radius:4px;overflow:hidden;';
      const barFill = document.createElement('div');
      barFill.className = 'hp-bar-fill';
      barFill.style.cssText = 'height:100%;width:100%;background:#2ecc71;border-radius:4px;transition:width .15s,background .15s;';
      barWrap.appendChild(barFill);
      row.appendChild(barWrap);

      const hpText = document.createElement('span');
      hpText.className = 'hp-text';
      hpText.style.cssText = 'font-size:11px;color:#aaa;min-width:64px;text-align:right;';
      row.appendChild(hpText);

      row.addEventListener('click', () => this.onPartyMemberSelected?.(member.entityId));
      tab.appendChild(row);
      this.partyMemberEls.set(member.entityId, row);
    }
  }

  public updatePartyMemberHP(entityId: string, current: number, max: number) {
    const row = this.partyMemberEls.get(entityId);
    if (!row) return;
    const fill = row.querySelector<HTMLElement>('.hp-bar-fill');
    const text = row.querySelector<HTMLElement>('.hp-text');
    const pct = max > 0 ? (current / max) * 100 : 0;
    const clampedPct = Math.max(0, Math.min(100, pct));
    if (fill) {
      fill.style.width = `${clampedPct}%`;
      fill.style.background = pct > 50 ? '#2ecc71' : pct > 25 ? '#f39c12' : '#e74c3c';
    }
    if (text) text.textContent = `${Math.max(0, Math.round(current))}/${max}`;
  }
}

export const uiManager = new UIManager();
