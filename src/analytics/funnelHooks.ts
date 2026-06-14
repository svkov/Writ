interface FunnelEvent {
  type: 'first_auto_win';
  levelId: number;
  ts: number;
}

type FunnelListener = (event: FunnelEvent) => void;

const listeners = new Set<FunnelListener>();

export function onFunnelEvent(listener: FunnelListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitFirstAutoWin(levelId: number) {
  const event: FunnelEvent = {
    type: 'first_auto_win',
    levelId,
    ts: Date.now(),
  };

  listeners.forEach((listener) => listener(event));

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auto-rpg:funnel', { detail: event }));
  }
}
