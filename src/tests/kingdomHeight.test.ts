import { describe, expect, it } from 'vitest';
import { places } from '../core/kingdom';
import { groundHeight, groundDepth, groundStep, streamX } from '../edition/kingdomHeight';

describe('Рельеф Ардена', () => {
  it('карта поднимается к северным перевалам, а настил причала лежит у земли', () => {
    const { npc_side2: dock, s10: pass, start } = places;
    expect(groundHeight(dock.x, dock.z)).toBeCloseTo(0);
    expect(groundHeight(pass.x, pass.z)).toBeGreaterThan(groundHeight(start.x, start.z) + 4);
  });

  it('от истока до устья вода идёт вниз, в том числе у мельницы и мостов', () => {
    let previous = Infinity;
    for (let z = 91; z < 160; z += 0.25) {
      const current = groundHeight(streamX(z), z);
      expect(current).toBeLessThan(previous);
      previous = current;
    }
  });

  it('обе половины ячейки совпадают с треугольниками сетки', () => {
    const sample = (i: number, j: number) => groundHeight((211 + i) * groundStep, (59 + j) * groundStep);
    const middle = (sample(0, 1) + sample(1, 0)) / 2;
    expect(sample(0.25, 0.25)).toBeCloseTo((middle + sample(0, 0)) / 2, 6);
    expect(sample(0.75, 0.75)).toBeCloseTo((middle + sample(1, 1)) / 2, 6);
  });

  it('клик по видимому склону возвращает ту же точку по всей карте', () => {
    const tilt = 0.72;
    let worst = 0;
    for (let x = 0; x <= 200; x += 2.71) {
      for (let z = 0; z <= 160; z += 1.57) {
        const footprint = z - groundHeight(x, z) / Math.tan(tilt);
        worst = Math.max(worst, Math.abs(groundDepth(x, footprint, tilt) - z));
      }
    }
    expect(worst).toBeLessThan(0.002);
  });
});
