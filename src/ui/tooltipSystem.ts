import { TOOLTIP_SEEN_STORAGE_PREFIX } from '../core/storageRegistry';

const DISMISS_MS = 6000;

class TooltipSystem {
  private el: HTMLElement | null = null;
  private dismissTimer: ReturnType<typeof setTimeout> | null = null;

  show(id: string, text: string, anchorEl?: HTMLElement): void {
    if (this.isSeen(id)) return;
    this.markSeen(id);
    this._dismiss();

    const tooltip = document.createElement('div');
    tooltip.className = 'tutorial-tooltip';
    tooltip.innerHTML =
      `<span style="flex:1;line-height:1.5">${text}</span>` +
      `<span style="opacity:0.4;font-size:10px;flex-shrink:0;margin-left:10px;align-self:flex-start;">✕</span>`;

    Object.assign(tooltip.style, {
      position: 'fixed',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '6px',
      background: 'rgba(10,20,35,0.95)',
      color: '#e8f4fd',
      border: '1px solid #3498db',
      borderRadius: '8px',
      padding: '10px 14px',
      fontSize: '13px',
      maxWidth: '340px',
      zIndex: '9000',
      opacity: '0',
      transition: 'opacity 0.3s ease',
      cursor: 'pointer',
      boxShadow: '0 4px 20px rgba(0,0,0,0.6)',
      pointerEvents: 'auto',
    });

    document.body.appendChild(tooltip);
    this.el = tooltip;

    requestAnimationFrame(() => {
      if (this.el) this.el.style.opacity = '1';
    });

    this._position(tooltip, anchorEl);
    tooltip.addEventListener('click', () => this._dismiss());
    this.dismissTimer = setTimeout(() => this._dismiss(), DISMISS_MS);
  }

  private _position(tooltip: HTMLElement, anchorEl?: HTMLElement): void {
    if (anchorEl) {
      const rect = anchorEl.getBoundingClientRect();
      const left = Math.max(10, Math.min(window.innerWidth - 360, rect.left));
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${Math.max(10, rect.top - 80)}px`;
    } else {
      tooltip.style.left = '50%';
      tooltip.style.transform = 'translateX(-50%)';
      tooltip.style.bottom = '130px';
    }
  }

  private _dismiss(): void {
    if (this.dismissTimer !== null) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    if (this.el) {
      const el = this.el;
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
      this.el = null;
    }
  }

  markSeen(id: string): void {
    localStorage.setItem(`${TOOLTIP_SEEN_STORAGE_PREFIX}${id}`, '1');
  }

  isSeen(id: string): boolean {
    return localStorage.getItem(`${TOOLTIP_SEEN_STORAGE_PREFIX}${id}`) === '1';
  }

  resetSeen(): void {
    const keysToRemove: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(TOOLTIP_SEEN_STORAGE_PREFIX)) keysToRemove.push(key);
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  }
}

export const tooltipSystem = new TooltipSystem();
