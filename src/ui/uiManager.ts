// Менеджер пользовательского интерфейса

export type TimeScale = 0 | 1 | 2;

export class UIManager {
  public timeScale: TimeScale = 1;
  private skillSlots: Map<string, HTMLElement> = new Map();

  constructor() {
    this.initSpeedControls();
    this.initTabs();
    this.initSkillBar();
  }

  private initSpeedControls() {
    const buttons = document.querySelectorAll('.speed-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const speed = parseInt(target.dataset.speed || '1') as TimeScale;
        this.timeScale = speed;

        // Обновляем визуальное состояние кнопок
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

        // Обновляем кнопки
        tabBtns.forEach(b => b.classList.remove('active'));
        (btn as HTMLElement).classList.add('active');

        // Обновляем контент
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

    // Создаем 6 слотов (2 на персонажа, как в спецификации, но пока сделаем универсально)
    const skills = [
      { id: 'skill_1', key: '1', icon: '⚔️', name: 'Атака' },
      { id: 'skill_2', key: '2', icon: '🏹', name: 'Выстрел' },
      { id: 'skill_3', key: '3', icon: '🛡️', name: 'Щит' },
      { id: 'skill_4', key: '4', icon: '💊', name: 'Хил' },
      { id: 'skill_5', key: '5', icon: '✨', name: 'Бафф' },
      { id: 'skill_6', key: '6', icon: '💥', name: 'Ульта' },
    ];

    skills.forEach(skill => {
      const slot = document.createElement('div');
      slot.className = 'skill-slot';
      slot.id = `slot-${skill.id}`;
      slot.innerHTML = `
        <span class="key-hint">${skill.key}</span>
        <span>${skill.icon}</span>
        <div class="cooldown-overlay" style="height: 0%;"></div>
      `;
      skillBar.appendChild(slot);
      this.skillSlots.set(skill.id, slot);
    });
  }

  // Обновление кулдауна слота (progress от 0.0 до 1.0)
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
