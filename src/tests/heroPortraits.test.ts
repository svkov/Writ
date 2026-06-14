import { describe, expect, it } from 'vitest';
import { getFeaturedHeroPortraits, getHeroPortraitPreset } from '../ui/heroPortraits';

describe('heroPortraits', () => {
  it('даёт уникальный silhouette для всех героев спринта 29', () => {
    const heroIds = ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim'];
    const silhouettes = heroIds.map(charId => getHeroPortraitPreset(charId).silhouette);
    expect(new Set(silhouettes).size).toBe(heroIds.length);
  });

  it('выставляет стартовую витрину титула как трио базовых героев', () => {
    expect(getFeaturedHeroPortraits().map(hero => hero.charId)).toEqual(['archer', 'healer', 'paladin']);
  });

  it('у каждого героя есть своя роль и строка spotlight без fallback-мусора', () => {
    for (const charId of ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim']) {
      const preset = getHeroPortraitPreset(charId);
      expect(preset.roleLabel.length).toBeGreaterThan(2);
      expect(preset.spotlightLine).not.toContain('готов к следующему бою');
    }
  });
});
