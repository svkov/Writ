type FunnelEvent =
  | {
    type: 'editor_opened';
    ts: number;
  }
  | {
    type: 'first_auto_win';
    levelId: number;
    ts: number;
  }
  | {
    type: 'chapter1_complete';
    ts: number;
  };

type FunnelListener = (event: FunnelEvent) => void;

const listeners = new Set<FunnelListener>();

export function onFunnelEvent(listener: FunnelListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitFunnelEvent(event: FunnelEvent) {
  listeners.forEach((listener) => listener(event));

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auto-rpg:funnel', { detail: event }));
  }
}

export function emitEditorOpened() {
  emitFunnelEvent({
    type: 'editor_opened',
    ts: Date.now(),
  });
}

export function emitFirstAutoWin(levelId: number) {
  emitFunnelEvent({
    type: 'first_auto_win',
    levelId,
    ts: Date.now(),
  });
}

export function emitChapter1Complete() {
  emitFunnelEvent({
    type: 'chapter1_complete',
    ts: Date.now(),
  });
}
