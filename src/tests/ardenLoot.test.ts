import { describe, expect, it } from 'vitest';
import { getEquipmentItem } from '../core/equipment';
import { resumeJourney } from '../core/journey';
import { canPursue, distance, patrol, places, region, routeTo, tickPatrol, walkable } from '../core/kingdom';
import { gatherLoot, stashes } from '../core/roadsideLoot';

describe('Дозоры', () => {
  it('к началу похода нет общей невидимости, на открытом тракте погоня начинается заранее', () => {
    const band = patrol('s1', true, places.start);
    const p = { x: 24, z: 130 };
    expect(tickPatrol(band, p, 0.02, canPursue(band, p, 0.02, false))).toBe(false);
    expect(band.mode).toBe('chase');
  });
  it('повторно замечает гонца по пути домой, схватка начинается у края группы', () => {
    const band = patrol('s1');
    band.mode = 'return';
    band.at = { x: 29, z: 130 };
    band.back = [places.s1];
    const p = { x: 22, z: 130 };
    expect(tickPatrol(band, p, 0.01, true)).toBe(false);
    expect(band.mode).toBe('chase');
    expect(band.back).toEqual([]);
    expect(tickPatrol(band, { x: 26.4, z: 130 }, 0.01, true)).toBe(true);
  });
  it('за скалой можно скрыться, а проход вдоль кромки остаётся на виду', () => {
    const band = patrol('s1');
    band.at = { x: 26.1, z: 122 };
    tickPatrol(band, { x: 19.9, z: 122 }, 0.01, true);
    expect(band.mode).toBe('watch');
    band.at = { x: 26.1, z: 124.8 };
    tickPatrol(band, { x: 19.9, z: 124.8 }, 0.01, true);
    expect(band.mode).toBe('chase');
  });
  it('после отмены боя можно уйти, а поворот назад или выбор цели снимают отсрочку', () => {
    const p = { x: 29, z: 130 };
    const band = patrol('s1', true, p, true);
    expect(canPursue(band, p, 2, false)).toBe(false);
    expect(canPursue(band, { x: 26, z: 130 }, 0.4, false)).toBe(false);
    expect(canPursue(band, { x: 27, z: 130 }, 0.1, false)).toBe(true);
    expect(canPursue(patrol('s1', true, p, true), p, 0.01, true)).toBe(true);
    expect(canPursue(patrol('s1', true, p, true), p, 4.1, false)).toBe(true);
  });
});

describe('Тайники Ардена', () => {
  it('по одному мешку, сундуку и палатке в каждой области, вне стоянок дозоров', () => {
    expect(new Set(stashes.map((s) => s.id)).size).toBe(12);
    for (const i of [1, 2, 3, 4]) {
      expect(
        stashes
          .filter((s) => region(s) === i)
          .map((s) => s.kind)
          .sort(),
      ).toEqual(['chest', 'purse', 'tent']);
    }
    for (const s of stashes) {
      expect(walkable(s)).toBe(true);
      expect(Object.values(places).every((p) => distance(s, p) > 11)).toBe(true);
      const path = routeTo(places.start, s);
      expect(path[path.length - 1]).toEqual({ x: s.x, z: s.z });
      if (s.item) expect(getEquipmentItem(s.item)).not.toBeNull();
    }
  });
  it('старый поход, повторный вход, копия предмета и независимые награды', () => {
    const won = () => false;
    const saved = resumeJourney(undefined, won);
    expect(saved.looted).toEqual([]);
    const owned = new Set<string>();
    let amount = 0;
    const wallet = {
      addItem: (id: string) => {
        if (owned.has(id)) return false;
        owned.add(id);
        return true;
      },
      addEssence: (n: number) => (amount += n),
    };
    const [bag, chest, tent] = stashes;
    expect(gatherLoot(places.start, saved.looted, wallet)).toBeUndefined();
    expect(gatherLoot(chest, saved.looted, wallet)?.item).toBe(chest.item);
    expect(gatherLoot(bag, saved.looted, wallet)?.essence).toBe(bag.essence);
    expect(gatherLoot(tent, saved.looted, wallet)?.essence).toBe(tent.essence);
    const restored = resumeJourney({ ...saved, looted: [...saved.looted, chest.id, 'bad'] }, won);
    expect(restored.looted).toHaveLength(3);
    for (const cache of [bag, chest, tent])
      expect(gatherLoot(cache, restored.looted, wallet)).toBeUndefined();
    expect(amount).toBe(bag.essence + tent.essence);
    expect(gatherLoot(chest, [], wallet)?.essence).toBe(chest.essence);
    expect(owned.size).toBe(1);
  });
});
