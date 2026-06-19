import { describe, expect, it } from 'vitest';
import { shouldDrawArcherBaseRifle } from '../render/characterRenderer';

describe('CharacterRenderer weapon override', () => {
  it('заменяет базовую винтовку луком и арбалетом', () => {
    expect(shouldDrawArcherBaseRifle({ weaponStyle: 'bow' })).toBe(false);
    expect(shouldDrawArcherBaseRifle({ weaponStyle: 'crossbow' })).toBe(false);
  });

  it('оставляет базовую винтовку без archer weapon override', () => {
    expect(shouldDrawArcherBaseRifle()).toBe(true);
    expect(shouldDrawArcherBaseRifle({ armorWeight: 'medium' })).toBe(true);
    expect(shouldDrawArcherBaseRifle({ weaponStyle: 'staff' })).toBe(true);
  });
});
