import { describe, expect, it } from 'vitest';
import { resumeJourney } from '../core/journey';
import { obstacles, places, region, routeTo, walkable } from '../core/kingdom';
import { discover, landmarks } from '../core/landmarks';

describe('Путевые заметки Яна', () => {
  it('в каждой области два разных места, ни одно не открывается на старте', () => {
    expect(new Set(landmarks.map((site) => site.id)).size).toBe(8);
    expect(new Set(landmarks.map((site) => site.point)).size).toBe(8);
    expect(landmarks.map(({ point }) => region(point)).sort()).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    expect(discover(places.start, [])).toBeUndefined();
  });

  it.each(landmarks)('к месту «$name» ведёт путь, при повторном визите нет новой записи', (site) => {
    const { point, viewpoint, id } = site;
    expect(obstacles).toContain(point);
    expect(walkable(viewpoint)).toBe(true);
    const path = routeTo(places.start, viewpoint);
    expect(path[path.length - 1]).toEqual(viewpoint);
    expect(discover({ x: point.x, z: point.z + point.r + 4 }, [])).toBeUndefined();
    expect(discover(viewpoint, [])).toBe(site);
    expect(discover(viewpoint, [id])).toBeUndefined();
  });

  it('старые походы начинаются без заметок, неизвестные и повторные записи отбрасываются', () => {
    const saved = { position: places.start, track: 's1', quests: [], scenes: ['intro'] };
    const won = () => false;
    expect(resumeJourney(saved, won).discoveries).toEqual([]);
    const repaired = resumeJourney({ ...saved, discoveries: JSON.parse('["oak","lost","mill","oak"]') }, won);
    expect(repaired.discoveries).toEqual(['oak', 'mill']);
    expect(repaired.track).toBe(saved.track);
  });
});
