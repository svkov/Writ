import { combatLog, CombatLogEntry, CombatLogEntryType } from '../core/combatLog';

const COLORS: Record<CombatLogEntryType, string> = {
  attack: '#bbb',
  skill:  '#5dade2',
  death:  '#e74c3c',
  script: '#555',
  target: '#f1c40f',
};

const COLLAPSED_LINES = 4;

class CombatLogPanel {
  private panel: HTMLElement | null = null;
  private logList: HTMLElement | null = null;
  private toggleBtn: HTMLElement | null = null;
  private expanded = false;
  private lastCount = -1;

  init() {
    this.panel = document.getElementById('combat-log-panel');
    if (!this.panel) return;
    document.getElementById('bottom-bar')?.appendChild(this.panel);

    this.panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:3px 8px;border-bottom:1px solid #222;flex-shrink:0;">
        <span style="font-size:10px;color:#4a4a5a;font-weight:bold;letter-spacing:.5px;">📜 ЛОГ</span>
        <button id="combat-log-toggle" style="background:none;border:none;color:#4a4a5a;font-size:10px;cursor:pointer;padding:2px 6px;">▲ развернуть</button>
      </div>
      <div id="combat-log-list" style="overflow-y:auto;flex:1;padding:1px 8px 3px;font-size:10px;font-family:monospace;"></div>
    `;

    this.logList = document.getElementById('combat-log-list');
    this.toggleBtn = document.getElementById('combat-log-toggle');
    this.toggleBtn?.addEventListener('click', () => this.toggle());
    this.applyExpandedState();
  }

  show() {
    if (!this.panel) return;
    this.expanded = false;
    this.lastCount = -1;
    this.panel.style.display = 'flex';
    this.applyExpandedState();
    this.render();
  }

  hide() {
    if (!this.panel) return;
    this.panel.style.display = 'none';
    this.expanded = false;
    this.applyExpandedState();
    this.lastCount = -1;
  }

  private toggle() {
    this.expanded = !this.expanded;
    this.applyExpandedState();
    this.lastCount = -1;
    this.render();
  }

  private applyExpandedState() {
    if (this.panel) {
      this.panel.style.height = this.expanded ? '160px' : '46px';
      this.panel.dataset.combatLogExpanded = String(this.expanded);
    }
    if (this.toggleBtn) {
      this.toggleBtn.textContent = this.expanded ? '▼ свернуть' : '▲ развернуть';
      this.toggleBtn.dataset.combatLogToggle = 'true';
    }
  }

  update() {
    const n = combatLog.getAll().length;
    if (n !== this.lastCount) {
      this.lastCount = n;
      this.render();
    }
  }

  private render() {
    if (!this.logList) return;
    const all = combatLog.getAll();
    const entries: CombatLogEntry[] = this.expanded
      ? all.slice(-80)
      : all.filter(e => e.type !== 'script').slice(-COLLAPSED_LINES);

    this.logList.innerHTML = '';
    for (const entry of entries) {
      const line = document.createElement('div');
      line.style.cssText = `color:${COLORS[entry.type]};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.35;`;
      if (this.expanded) {
        const m = Math.floor(entry.timestamp / 60);
        const s = Math.floor(entry.timestamp % 60);
        line.textContent = `[${m}:${String(s).padStart(2, '0')}] ${entry.text}`;
      } else {
        line.textContent = entry.text;
      }
      this.logList.appendChild(line);
    }
    if (this.expanded) this.logList.scrollTop = this.logList.scrollHeight;
  }
}

export const combatLogPanel = new CombatLogPanel();
