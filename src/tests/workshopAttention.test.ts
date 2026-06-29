import { beforeEach, describe, expect, it } from 'vitest';
import { roster } from '../core/roster';
import { buildWorkshopAttentionState } from '../core/workshopAttention';

beforeEach(() => {
  roster.reset();
});

describe('buildWorkshopAttentionState', () => {
  it('counts unspent skill points per unlocked hero', () => {
    const state = buildWorkshopAttentionState({
      heroes: [{
        charId: 'healer',
        charName: 'Фрея',
        unlocked: true,
        skillPoints: 2,
        equipmentItems: [],
      }],
    });

    expect(state.totalCount).toBe(2);
    expect(state.heroes[0]).toMatchObject({
      charId: 'healer',
      totalCount: 2,
      sections: {
        skills: { count: 2, active: true },
        equipment: { count: 0, active: false },
      },
    });
  });

  it('counts only compatible equipment that is not already equipped by that hero', () => {
    const state = buildWorkshopAttentionState({
      heroes: [{
        charId: 'archer',
        charName: 'Лира',
        unlocked: true,
        skillPoints: 0,
        equipmentItems: [
          { canEquip: true, isEquippedByChar: false },
          { canEquip: true, isEquippedByChar: true },
          { canEquip: false, isEquippedByChar: false },
        ],
      }],
    });

    expect(state.totalCount).toBe(1);
    expect(state.heroes[0].sections.equipment).toEqual({ count: 1, active: true });
  });

  it('ignores locked heroes', () => {
    const state = buildWorkshopAttentionState({
      heroes: [{
        charId: 'paladin',
        charName: 'Эйтан',
        unlocked: false,
        skillPoints: 3,
        equipmentItems: [{ canEquip: true, isEquippedByChar: false }],
      }],
    });

    expect(state.totalCount).toBe(0);
    expect(state.heroes).toEqual([]);
  });
});

describe('Roster workshop attention state', () => {
  it('updates skill point count after spending a point', () => {
    const archer = roster.getState('archer')!;
    archer.skillPoints = 2;

    expect(roster.getWorkshopAttentionState().heroes.find(hero => hero.charId === 'archer')?.sections.skills.count)
      .toBe(2);

    expect(roster.unlockSkillNode('archer', 'archer_accuracy_1')).toBe(true);

    expect(roster.getWorkshopAttentionState().heroes.find(hero => hero.charId === 'archer')?.sections.skills.count)
      .toBe(1);
  });

  it('updates compatible equipment count after equipping', () => {
    roster.addItem('hunter_bow');
    roster.addItem('restoration_wand');

    const before = roster.getWorkshopAttentionState().heroes.find(hero => hero.charId === 'archer');
    expect(before?.sections.equipment.count).toBe(1);

    expect(roster.setEquipment('archer', 'weapon', 'hunter_bow')).toBe(true);

    const after = roster.getWorkshopAttentionState().heroes.find(hero => hero.charId === 'archer');
    expect(after?.sections.equipment.count).toBe(0);
  });
});
