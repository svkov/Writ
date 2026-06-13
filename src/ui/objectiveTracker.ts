import { combatStats } from '../core/combatStats';
import type { LevelObjective, ObjectiveStatus } from '../core/combatStats';

const STATUS_ICON: Record<ObjectiveStatus, string> = { pending: '○', completed: '✓', failed: '✕' };
const STATUS_COLOR: Record<ObjectiveStatus, string> = { pending: '#bbb', completed: '#2ecc71', failed: '#e74c3c' };

class ObjectiveTracker {
  private panel: HTMLElement | null = null;
  private lastSignature = '';

  show(objectives: LevelObjective[]) {
    this.hide();
    if (objectives.length === 0) return;
    const panel = document.createElement('aside');
    panel.id = 'objective-tracker';
    panel.style.cssText = [
      'position:fixed', 'top:58px', 'left:50%', 'transform:translateX(-50%)', 'z-index:9', 'width:min(360px, calc(100vw - 32px))',
      'background:rgba(14,14,22,.92)', 'border:1px solid #3a3a4a', 'border-radius:7px',
      'padding:9px 11px', 'box-sizing:border-box', 'pointer-events:none',
      'max-width:calc(100vw - 32px)', 'text-align:left',
    ].join(';');
    document.body.appendChild(panel);
    this.panel = panel;
    this.lastSignature = '';
    this.update();
  }

  update() {
    if (!this.panel) return;
    const states = combatStats.getStates();
    const signature = states.map(state => `${state.objective.id}:${state.status}`).join('|');
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    this.panel.innerHTML = '<div style="font-size:10px;color:#aaa;font-weight:bold;letter-spacing:.6px;margin-bottom:6px">ЗАДАЧИ</div>';
    for (const { objective, status } of states) {
      const row = document.createElement('div');
      row.dataset.objectiveId = objective.id;
      row.style.cssText = `color:${STATUS_COLOR[status]};font-size:11px;line-height:1.35;margin:3px 0;`;
      row.textContent = `${STATUS_ICON[status]} ${objective.description}`;
      this.panel.appendChild(row);
    }
  }

  hide() {
    this.panel?.remove();
    this.panel = null;
    this.lastSignature = '';
  }
}

export const objectiveTracker = new ObjectiveTracker();
