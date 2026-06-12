import { describe, expect, it } from 'vitest';
import { BATTLE_GROUND_TOP_Y, getBattleBackgroundLayout, getContactShadowShape } from '../render/sceneLayout';

describe('sceneLayout', () => {
  it('держит линию земли привязанной к боевой зоне, а не к высоте окна', () => {
    const shortLayout = getBattleBackgroundLayout(1280, 720);
    const tallLayout = getBattleBackgroundLayout(1280, 1080);

    expect(shortLayout.groundTopY).toBe(BATTLE_GROUND_TOP_Y);
    expect(tallLayout.groundTopY).toBe(BATTLE_GROUND_TOP_Y);
    expect(shortLayout.skyBottomY).toBeLessThan(shortLayout.groundTopY);
    expect(tallLayout.midgroundBottomY).toBeGreaterThan(tallLayout.groundTopY);
  });

  it('ставит контактную тень прямо под ногами персонажа', () => {
    const shadow = getContactShadowShape({ x: 60, y: 100, width: 100, height: 100 });

    expect(shadow.centerX).toBe(110);
    expect(shadow.centerY).toBe(195);
    expect(shadow.radiusX).toBeCloseTo(28);
    expect(shadow.radiusY).toBeGreaterThanOrEqual(6);
    expect(shadow.alpha).toBe(0.25);
  });
});
