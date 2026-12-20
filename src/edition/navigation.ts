import { text } from '../content/texts';
import { uiManager } from '../ui/uiManager';

function shown(selector: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden',
  );
}

export function acceptsBattleKeys() {
  return (
    document.body.dataset.scene === 'battle' &&
    !shown(
      'dialog[open],.writ-replay,[data-feedback-panel],[data-first-order-lesson],#dialogue-overlay,#result-overlay,#battle-stats-overlay',
    )
  );
}

export function navigation() {
  const bar = document.getElementById('bottom-bar')!;
  new ResizeObserver(() => {
    window.dispatchEvent(
      new CustomEvent('auto-rpg:panel-layout-changed', {
        detail: { bottomBarHeight: bar.offsetHeight },
      }),
    );
  }).observe(bar);
  const prep = document.createElement('span');
  prep.className = 'prep-guide';
  prep.textContent = 'Нажми на героя, чтобы отдать приказы, или на врага, чтобы узнать его тактику.';
  const guide = document.createElement('span');
  guide.className = 'prep-guide quick-guide';
  guide.textContent = 'Нажми на врага, чтобы назначить первую цель. Перетаскивай приказы, чтобы изменить их порядок.';
  document.querySelector('#top-bar')!.append(prep, guide);
  window.addEventListener('keydown', (event) => {
    const scene = document.body.dataset.scene;
    const editor = scene === 'workshop' ? '.writ-workshop ' : '#tab-script.active ';
    if ((event.ctrlKey || event.metaKey) && (event.code === 'KeyZ' || event.code === 'KeyY')) {
      if (
        shown('dialog[open],[data-feedback-panel]') ||
        (event.target instanceof HTMLElement &&
          event.target.closest('textarea,input:not([type=range]),[contenteditable]'))
      )
        return;
      const board = shown(editor + '.orders-board');
      if (!board) return;
      event.preventDefault();
      const redo = event.code === 'KeyY' || event.shiftKey;
      board.querySelector<HTMLButtonElement>(redo ? '[data-quick-redo]' : '[data-quick-undo]')?.click();
      return;
    }
    if (event.code !== 'Escape' || event.repeat || shown('dialog[open]')) return;
    if (shown('[data-feedback-panel]')) shown('[data-feedback-button]')?.click();
    else if (shown('.writ-replay')) shown('.writ-replay button')?.click();
    else if (shown(editor + '.orders-board [aria-expanded=true]'))
      shown(editor + '.orders-board [aria-expanded=true]')?.click();
    else if (shown(editor + '[data-quick-back]')) shown(editor + '[data-quick-back]')?.click();
    else if (shown('.writ-sandbox')) shown('[data-text-id="sandbox.action.back"]')?.click();
    else if (shown('.writ-workshop')) shown('[data-workshop-close]')?.click();
    else if (scene === 'title') shown('[data-title-action=continue]')?.click();
    else if (scene === 'world_map') shown('[data-world-map-action="title"]')?.click();
    else if (scene === 'preparation' && !shown('#dialogue-overlay')) shown('[data-prep-back]')?.click();
    else if (acceptsBattleKeys()) {
      // Otherwise this same Escape also dismisses the just-opened native dialog.
      event.preventDefault();
      shown('#battle-back-btn')?.click();
    }
  });
}

export function confirmBattle(restart: boolean): Promise<boolean> {
  const speed = uiManager.timeScale;
  uiManager.setTimeScale(0, false);
  const dialog = document.createElement('dialog');
  dialog.className = 'writ-confirm';
  dialog.innerHTML = `<form method="dialog">
    <h2>${text(restart ? 'main.confirm.restartLevel' : 'main.confirm.exitBattle')}</h2>
    <button value="cancel" autofocus>Продолжить бой</button>
    <button value="ok">${restart ? 'Начать заново' : 'Выйти на карту'}</button>
  </form>`;
  document.body.appendChild(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.onclose = () => {
      dialog.remove();
      uiManager.setTimeScale(speed, false);
      resolve(dialog.returnValue === 'ok');
    };
  });
}
