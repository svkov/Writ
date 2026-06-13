export interface EndlessHudState {
  wave: number;
  clearedWaves: number;
  partyHpText: string;
  personalBestWave: number;
  partyBestWave: number;
  intermissionSec: number | null;
}

class EndlessHud {
  private root: HTMLDivElement | null = null;

  show(state: EndlessHudState) {
    if (typeof document === 'undefined') return;
    if (!this.root) {
      this.root = document.createElement('div');
      this.root.id = 'endless-hud';
      this.root.style.cssText = [
        'position:fixed',
        'top:72px',
        'right:20px',
        'z-index:420',
        'min-width:220px',
        'padding:12px 14px',
        'border-radius:12px',
        'background:rgba(11,15,24,0.9)',
        'border:1px solid rgba(123,188,255,0.28)',
        'box-shadow:0 10px 30px rgba(0,0,0,0.28)',
        'color:#eef5ff',
        'font-family:system-ui,-apple-system,sans-serif',
      ].join(';');
      document.body.appendChild(this.root);
    }
    this.root.style.display = 'block';
    this.update(state);
  }

  update(state: EndlessHudState) {
    if (!this.root) return;
    const intermission = state.intermissionSec !== null
      ? `<div style="margin-top:10px;color:#f6c66b;font-size:12px;">Следующая волна через ${state.intermissionSec.toFixed(1)}с</div>`
      : '<div style="margin-top:10px;color:#79d983;font-size:12px;">Серия активна</div>';
    this.root.innerHTML = `
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;">
        <div style="font-size:11px;letter-spacing:.08em;color:#7bbcff;">НАТИСК</div>
        <div style="font-size:22px;font-weight:700;">${state.wave}</div>
      </div>
      <div style="margin-top:6px;font-size:12px;color:#d8e7ff;">Пройдено волн: ${state.clearedWaves}</div>
      <div style="margin-top:4px;font-size:12px;color:#b9c8dc;">Отряд: ${state.partyHpText}</div>
      <div style="margin-top:8px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div style="padding:8px;border-radius:8px;background:rgba(255,255,255,0.04);">
          <div style="font-size:10px;color:#7f94ad;">Личный рекорд</div>
          <div style="font-size:16px;font-weight:600;">${state.personalBestWave}</div>
        </div>
        <div style="padding:8px;border-radius:8px;background:rgba(255,255,255,0.04);">
          <div style="font-size:10px;color:#7f94ad;">С этим составом</div>
          <div style="font-size:16px;font-weight:600;">${state.partyBestWave}</div>
        </div>
      </div>
      ${intermission}
    `;
  }

  hide() {
    if (this.root) this.root.style.display = 'none';
  }
}

export const endlessHud = new EndlessHud();
