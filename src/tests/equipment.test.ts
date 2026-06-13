import { describe, expect, it } from 'vitest';
import {
  applyEquipmentStats,
  createEmptyLoadout,
  EquipmentItem,
  findItemOwner,
  getEquipmentItem,
  listCompatibleItems,
  rollLootItems,
} from '../core/equipment';

describe('equipment stats', () => {
  it('складывает статы и сокращает КД атаки', () => {
    const items = [
      getEquipmentItem('hunter_bow'),
      getEquipmentItem('leather_jerkin'),
    ].filter((item): item is EquipmentItem => !!item);

    const stats = applyEquipmentStats({
      atk: 12,
      def: 8,
      maxHp: 200,
      attackCooldown: 1.2,
    }, items);

    expect(stats.atk).toBe(16);
    expect(stats.def).toBe(10);
    expect(stats.maxHp).toBe(215);
    expect(stats.attackCooldown).toBeCloseTo(1.1, 5);
  });
});

describe('equipment ownership', () => {
  it('не предлагает предмет, который уже надет на другого героя', () => {
    const states = [
      { id: 'archer', equipment: { weapon: 'hunter_bow', armor: null, relic: null } },
      { id: 'healer', equipment: createEmptyLoadout() },
    ];

    expect(findItemOwner(states, 'hunter_bow')).toBe('archer');

    const options = listCompatibleItems(
      'weapon',
      'support',
      ['hunter_bow', 'restoration_wand'],
      states,
      'healer',
    );

    expect(options.map(item => item.id)).toEqual(['restoration_wand']);
  });
});

describe('loot roll', () => {
  it('на боссе даёт до трёх некупленных предметов', () => {
    const drops = rollLootItems({
      nodeType: 'boss',
      levelId: 4,
      ownedItemIds: ['hunter_bow'],
      rosterClasses: ['archer', 'support', 'warrior'],
      random: () => 0,
    });

    expect(drops).toHaveLength(3);
    expect(drops.map(item => item.id)).not.toContain('hunter_bow');
  });

  it('обычный бой может не дать дроп', () => {
    const drops = rollLootItems({
      nodeType: 'story',
      levelId: 1,
      ownedItemIds: [],
      rosterClasses: ['archer', 'support', 'warrior'],
      random: () => 0.95,
    });

    expect(drops).toEqual([]);
  });
});
