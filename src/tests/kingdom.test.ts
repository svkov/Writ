import { describe, expect, it } from 'vitest';
import { places, patrol, tickPatrol, routeTo, approach, distance, region, walkable } from '../core/kingdom';
import { barrier, campaignGoal, resumeJourney, renown, nearby, led, jobs } from '../core/journey';
import { WorldMapManager, WORLD_NODES } from '../core/worldMap';

describe('дороги Ардена', () => {
  it('с каждой стороны границы сразу меняется биом', () => {
    expect([places.start, places.s5, places.s11, places.s15].map(region)).toEqual([1, 2, 3, 4]);
    const p = { x: 99.9, z: 90 };
    expect(approach(p, { x: 101, z: 90 }, 0.2)).toBe(true);
    expect(region(p)).toBe(2);
  });
  it.each(Object.entries(places))('до %s можно пройти от старта вокруг скал', (id, p) => {
    expect(walkable(p), id).toBe(true);
    const start = { ...places.start };
    const route = routeTo(start, p);
    for (const q of route) {
      for (let i = 0; i < 1000 && distance(start, q) > 0.01; i++) {
        approach(start, q, 0.21);
        expect(walkable(start)).toBe(true);
      }
      expect(distance(start, q), id).toBeLessThan(0.02);
    }
    expect(distance(start, p), id).toBeLessThan(0.02);
  });
  it('точки жителей и отрядов присутствуют на карте', () => {
    expect(nearby(places.king, ['npc_side2', 'king'])).toBe('king');
    expect(jobs.every((id) => places[id] && places['npc_' + id])).toBe(true);
    expect([...led].every((id) => places[id])).toBe(true);
  });
  it('дозор догоняет стоящего, при отступлении теряет след и возвращается', () => {
    const band = patrol('s1');
    const hero = { x: 25, z: 130 };
    expect(tickPatrol(band, hero, 0.05, true)).toBe(false);
    expect(band.mode).toBe('chase');
    for (let i = 0; i < 40; i++) {
      hero.x -= 0.4;
      expect(tickPatrol(band, hero, 0.05, true)).toBe(false);
    }
    expect(band.mode).toBe('return');
    for (let i = 0; i < 100; i++) tickPatrol(band, hero, 0.05, true);
    expect(band.mode).toBe('watch');
    const again = { x: 26, z: 130 };
    expect(Array.from({ length: 50 }, () => tickPatrol(band, again, 0.05, true))).toContain(true);
    expect(tickPatrol(band, band.at, 0.1, false)).toBe(false);
    band.active = false;
    expect(tickPatrol(band, band.at, 0.1, true)).toBe(false);
  });
});

describe('поход Яна', () => {
  it('обычные отряды и просьбы открыты сразу, сюжетные появляются по очереди', () => {
    const won = () => false;
    for (const id of [
      's3',
      'farm1',
      's4',
      's4b',
      's5',
      's6',
      's7',
      's9',
      's10',
      's11',
      's13',
      's14',
      's15',
      'side1',
      'side2',
      'side3',
      'trial_lyra',
    ]) {
      expect(barrier(id, won, false, false), id).toBe('');
    }
    const route = ['s1', 's2', 'boss1', 'king', 's8', 's12', 's16'];
    for (const [i, next] of route.entries()) {
      const completed = route.slice(0, i);
      const has = (id: string) => completed.includes(id);
      expect(campaignGoal(has, has('king'))).toBe(next);
      expect(barrier(next, has, has('king'), true)).toBe('');
      for (const id of route.slice(i + 1)) expect(barrier(id, has, has('king'), true), id).not.toBe('');
    }
    const invalid = { position: places.start, track: 's16', scenes: ['intro'], quests: [] };
    expect(resumeJourney(invalid, won).track).toBeUndefined();
  });

  it('обходные пути доступны без зачистки, сюжетные вехи нельзя пропустить', () => {
    const victories = new Set(['s1', 's2']);
    const won = (id: string) => victories.has(id);
    expect(barrier('s4b', won, false, false)).toBe('');
    expect(barrier('farm1', won, false, false)).toBe('');
    expect(barrier('s8', won, false, false)).not.toBe('');
    expect(barrier('s16', won, true, true)).not.toBe('');
    victories.add('boss1');
    expect(campaignGoal(won, false)).toBe('king');
    expect(barrier('s8', won, true, false)).toBe('');
    expect(campaignGoal(won, true)).toBe('s8');
    expect(renown(WORLD_NODES, won)).toBe(70);
    expect(barrier('trial_eitan', won, true, false)).toContain('Эйтан');
    victories.add('s10');
    expect(barrier('trial_eitan', won, true, true)).toBe('');
    victories.add('s16');
    expect(campaignGoal(won, true)).toBeUndefined();
  });
  it('случайная позиция из повреждённого сохранения не портит победы', () => {
    const old = (id: string) => ['s1', 's2', 'boss1', 's5'].includes(id);
    const legacy = resumeJourney(undefined, old);
    expect(legacy.scenes).toContain('king');
    const repaired = resumeJourney(
      { ...legacy, position: { x: -2, z: Infinity }, quests: ['what', 'side2'], track: 'toString' },
      old,
    );
    expect(repaired.position).toEqual(legacy.position);
    expect(repaired.quests).toEqual(['side2']);
    expect(repaired.track).toBeUndefined();
  });
  it('победа не стирает место встречи, а новая игра очищает путь', () => {
    let value: string | null = null;
    const store = {
      getItem: () => value,
      setItem: (_: string, s: string) => {
        value = s;
      },
      removeItem: () => {
        value = null;
      },
    };
    const map = new WorldMapManager(store);
    const journey = resumeJourney(undefined, () => false);
    journey.quests.push('side1');
    journey.position = { ...places.s1 };
    journey.contact = 's1';
    map.saveJourney(journey);
    map.markCompleted('s1');
    const loaded = new WorldMapManager(store);
    expect(loaded.getState('s1')).toBe('completed');
    expect(loaded.getJourney()).toEqual(journey);
    loaded.reset();
    expect(new WorldMapManager(store).getJourney()).toBeUndefined();
  });
});

describe('новые и старые походы', () => {
  it('дозор теряет след за рощей и возвращается к дороге', () => {
    const band = patrol('s1');
    // The trees directly south of the first bandit screen the shore.
    band.mode = 'chase';
    band.at = { x: 34, z: 136 };
    const hero = { x: 34, z: 144 };
    for (let i = 0; i < 36; i++) tickPatrol(band, hero, 0.05, true);
    expect(band.mode).toBe('return');
    for (let i = 0; i < 80; i++) tickPatrol(band, hero, 0.05, true);
    expect(band.mode).toBe('watch');
    expect(distance(band.at, band.home)).toBeLessThan(3);
  });
  it('наставник у арены не гонится за прохожими', () => {
    const band = patrol('farm1');
    expect(tickPatrol(band, { x: 61, z: 140 }, 0.1, true)).toBe(false);
    expect(band.mode).toBe('watch');
  });
  it('в старом походе встреча с королём записана до освобождения кузнецов', () => {
    const old = (id: string) => ['s1', 's2', 'boss1', 's8', 's12', 's16'].includes(id);
    const journey = resumeJourney(undefined, old);
    expect(journey.scenes).toEqual(['intro', 'boss1', 'king', 's8', 's12', 's16']);
    expect(resumeJourney({ ...journey, track: 'king' }, old).track).toBeUndefined();
  });
});
