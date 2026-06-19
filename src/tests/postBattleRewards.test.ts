import { describe, expect, it } from 'vitest';
import { getEquipmentItem } from '../core/equipment';
import { resolvePostBattleLoot } from '../core/postBattleRewards';

describe('resolvePostBattleLoot', () => {
  it('автоматически выдаёт безвыборный дроп', () => {
    const item = getEquipmentItem('hunter_bow');
    expect(item).toBeTruthy();

    const resolution = resolvePostBattleLoot([item!]);

    expect(resolution.autoGrantedItems.map((entry) => entry.id)).toEqual(['hunter_bow']);
    expect(resolution.choiceItems).toEqual([]);
  });

  it('оставляет экран выбора только когда есть реальный выбор', () => {
    const first = getEquipmentItem('hunter_bow');
    const second = getEquipmentItem('leather_jerkin');
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();

    const resolution = resolvePostBattleLoot([first!, second!]);

    expect(resolution.autoGrantedItems).toEqual([]);
    expect(resolution.choiceItems.map((entry) => entry.id)).toEqual(['hunter_bow', 'leather_jerkin']);
  });

  it('первый предмет выбора является безопасным default для основного CTA', () => {
    const first = getEquipmentItem('hunter_bow');
    const second = getEquipmentItem('leather_jerkin');

    const resolution = resolvePostBattleLoot([first!, second!]);

    expect(resolution.choiceItems[0]?.id).toBe('hunter_bow');
  });
});
