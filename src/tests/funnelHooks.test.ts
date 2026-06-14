import { describe, expect, it } from 'vitest';
import {
  emitChapter1Complete,
  emitEditorOpened,
  emitFirstAutoWin,
  onFunnelEvent,
} from '../analytics/funnelHooks';

describe('funnel hooks', () => {
  it('эмитит editor_opened, first_auto_win и chapter1_complete в общий хук', () => {
    const events: Array<{ type: string; levelId?: number }> = [];
    const unsubscribe = onFunnelEvent((event) => {
      events.push(event.type === 'first_auto_win'
        ? { type: event.type, levelId: event.levelId }
        : { type: event.type });
    });

    emitEditorOpened();
    emitFirstAutoWin(4);
    emitChapter1Complete();
    unsubscribe();

    expect(events).toEqual([
      { type: 'editor_opened' },
      { type: 'first_auto_win', levelId: 4 },
      { type: 'chapter1_complete' },
    ]);
  });
});
