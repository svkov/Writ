// Менеджер пользовательского интерфейса

export type TimeScale = 0 | 1 | 2;

export class UIManager {
  public timeScale: TimeScale = 1;
  private skillSlots: Map<string, HTMLElement> = new Map();
  private tooltipEl: HTMLElement | null = null;

  constructor() {
    this.createTooltip();
    this.initSpeedControls();
    this.initTabs();
    this.initSkillBar();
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

  private initSkillBar() {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;

    const skills = [
      { id: 'active_skill_1', key: '1', icon: '🎯', name: 'Точный выстрел', desc: '250% ATK · КД 8с' },
      { id: 'active_skill_2', key: '2', icon: '💥', name: 'Залп', desc: '80% ATK по всем · КД 12с' },
    ];

    skills.forEach(skill => {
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
