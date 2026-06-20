import { describe, expect, it } from 'vitest';
import { hasProceduralRenderer, shouldDrawArcherBaseRifle } from '../render/characterRenderer';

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

describe('CharacterRenderer supported char types', () => {
  it('поддерживает рекрутов, ключевых врагов главы 2 и summon silhouettes без fallback', () => {
    for (const charType of [
      'zara',
      'kaios',
      'grim',
      'warlock',
      'swamp_shaman',
      'cave_summoner',
      'armor_breaker',
      'shield_bearer',
      'chapter2_boss',
      'cave_minion',
      'bone_guard_minion',
    ]) {
      expect(hasProceduralRenderer(charType)).toBe(true);
    }
  });

  it('не считает неизвестный charType процедурно поддержанным', () => {
    expect(hasProceduralRenderer('missing_variant')).toBe(false);
  });
});
