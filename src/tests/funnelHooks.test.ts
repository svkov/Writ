import { describe, expect, it } from 'vitest';
import { emitFirstAutoWin, onFunnelEvent } from '../analytics/funnelHooks';

describe('funnel hooks', () => {
  it('эмитит first_auto_win для будущей аналитики', () => {
    const events: Array<{ type: string; levelId: number }> = [];
    const unsubscribe = onFunnelEvent((event) => {
      events.push({ type: event.type, levelId: event.levelId });
    });

    emitFirstAutoWin(4);
    unsubscribe();

    expect(events).toEqual([{ type: 'first_auto_win', levelId: 4 }]);
  });
});
