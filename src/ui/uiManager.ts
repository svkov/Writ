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

export class UIManager {
  public timeScale: TimeScale = 1;
  private skillSlots: Map<string, HTMLElement> = new Map();
  private tooltipEl: HTMLElement | null = null;

  public currentCharId: string | null = null;
  public currentEntityId: string | null = null;
  public passiveSlotKey: string | null = null;
  public onPassiveSkillActivate: ((entityId: string) => void) | null = null;
  public onBasicAttack: ((entityId: string) => void) | null = null;

  constructor() {
    this.createTooltip();
    this.initSpeedControls();
    this.initTabs();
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

        tabBtns.forEach(b => b.classList.remove('active'));
        (btn as HTMLElement).classList.add('active');

        tabContents.forEach(content => {
          content.classList.remove('active');
          if (content.id === `tab-${tabId}`) {
            content.classList.add('active');
          }
        });
      });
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
}

export const uiManager = new UIManager();
