import { travelRoute } from '../core/northTravel';
import { describe, it, expect } from 'vitest';
import { accurate, batteries, breach, siegeScene, sight } from '../core/krom';
import { allowedFight, divide, flag, newNorth, resumeNorth, victory, type North } from '../core/north';
import { canCross, northernRoute, northSites } from '../core/northSites';

function start() {
  const n = newNorth();
  n.active = true;
  n.wins = ['chase1', 'chase2', 'chase3'];
  n.position = { x: 100, z: 82 };
  divide(n, ['archer', 'healer'], ['archer']);
  return n;
}
const reload = (n: North) => resumeNorth(JSON.parse(JSON.stringify(n)));

describe('Штурм Крома', () => {
  it.each([
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ])('выстрелы %i, %i, %i и ранний захват флангов', (...order) => {
    let n = start();
    delete n.pendingScene;
    for (const i of order) {
      const { x, guard } = batteries[i];
      expect(canCross(n, { x, z: 50 })).toBe(false);
      expect(allowedFight(n, guard)).toBe(false);
      expect(breach(n, i, 0)).toBe(true);
      n = reload(n);
      expect(canCross(n, { x, z: 50 })).toBe(true);
      expect(northSites(n).some((s) => s.id === 'shoot' + i)).toBe(false);
      if (guard !== 'gate3') {
        expect(northSites(n).some((s) => s.id === guard)).toBe(true);
        expect(allowedFight(n, 'gate3')).toBe(false);
        expect(victory(n, guard)).toBe(true);
        expect(victory(n, guard)).toBe(false);
      }
    }
    expect(northSites(n).some((s) => s.id === 'gate3')).toBe(true);
    expect(victory(n, 'gate3')).toBe(true);
    expect(n.zone).toBe('crypt');
    expect(siegeScene(reload(n))).toBe('passage');
  });
  it('ведёт отряд к вороту, оставляя место для метательного рычага', () => {
    const n = start();
    const engines = northSites(n).filter((s) => s.kind === 'engine');
    expect(engines).toHaveLength(3);
    for (const gun of engines) {
      const path = travelRoute(n, gun);
      const stop = path[path.length - 1];
      expect(stop.x).toBeLessThan(gun.x - 2);
      expect(Math.hypot(gun.z - stop.z, gun.x - stop.x)).toBeLessThan(4.4);
      expect(canCross(n, stop)).toBe(true);
    }
  });
  it('проводит отряд через единственный пробитый участок в обе стороны', () => {
    const n = start();
    const outside = { x: 82, z: 68 },
      inside = { x: 82, z: 38 };
    n.position = outside;
    expect(northernRoute(n, inside)).toEqual([]);
    breach(n, 2, -2.45);
    expect(northernRoute(n, inside)).toEqual([{ x: 118, z: 53 }, { x: 118, z: 47 }, inside]);
    n.position = inside;
    expect(northernRoute(n, outside)).toEqual([{ x: 118, z: 47 }, { x: 118, z: 53 }, outside]);
    expect(northernRoute(n, { x: 82, z: 50 })).toEqual([]);
  });
  it('за точное попадание поднимает вымпел, за обычное тоже открывает путь', () => {
    const n = start();
    for (const [i, b] of batteries.entries()) {
      expect(accurate(i, sight(i, 0))).toBe(false);
      expect(accurate(i, sight(i, b.period / 4))).toBe(true);
      expect(accurate(i, -b.limit)).toBe(true);
      expect(accurate(i, b.limit + 0.01)).toBe(false);
    }
    for (const [i, d] of [
      [-1, 0],
      [1.5, 0],
      [3, 0],
      [0, NaN],
      [1, 3],
    ])
      expect(breach(n, i, d)).toBe(false);
    expect(breach(n, 0, 2.1)).toBe(true);
    expect(breach(n, 0, 0)).toBe(false);
    expect(allowedFight(n, 'gate1')).toBe(true);
    expect(breach(n, 1, 0.1)).toBe(true);
    expect(reload(n).flags).toEqual(['bullseye-1']);
    expect(n.supplies).toBe(0);
    expect(breach(newNorth(), 0, 0)).toBe(false);
  });
  it('не повторяет просмотренные сцены при перегруппировке и не показывает их в чужой зоне', () => {
    const n = reload(start());
    expect(siegeScene(n)).toBe('siege');
    delete n.pendingScene;
    divide(n, ['archer', 'healer'], ['healer']);
    expect(siegeScene(reload(n))).toBeUndefined();
    for (const i of [1, 2, 0]) breach(n, i, 0);
    for (const id of ['gate2', 'gate1', 'gate3']) victory(n, id);
    flag(n, 'vision');
    expect(reload(n).pendingScene).toBeUndefined();
    expect(victory(n, 'crypt')).toBe(true);
    expect(victory(n, 'veir')).toBe(true);
    expect(siegeScene(reload(n))).toBe('victory');
    expect(reload({ ...n, zone: 'pursuit' }).pendingScene).toBeUndefined();
    delete n.pendingScene;
    expect(reload(n).pendingScene).toBeUndefined();
  });
});
