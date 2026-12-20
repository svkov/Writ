import { describe, expect, it } from 'vitest';
import { distance } from '../core/kingdom';
import { fronts, moveZone, newNorth, regionNumber, resumeNorth, type Zone } from '../core/north';
import { discoveries, recordDiscovery } from '../core/northDiscoveries';
import { canCross, frontLayout, northSites, northernRoute } from '../core/northSites';
import { questTargets, stepPatrol, travelRoute, type Patrol } from '../core/northTravel';

function start(zone: Zone) {
  const n = newNorth();
  n.active = true;
  n.wins = ['veir'];
  moveZone(n, zone);
  return n;
}
const regions = ['front1', 'front2', 'front3', 'front4'] as const;

describe('Северные тропы', () => {
  it('приводят к действующим целям и сохраняют прямой путь по клику на землю', () => {
    for (const zone of regions) {
      const n = start(zone);
      const [a, b] = frontLayout(regionNumber(zone));
      const first = travelRoute(n, a);
      expect(first.length).toBeGreaterThan(1);
      expect(first[first.length - 1]).toEqual(a);
      expect(northernRoute(n, a)).toEqual([a]);
      n.position = a;
      expect(travelRoute(n, b).length).toBeGreaterThan(2);
      n.flags.push(zone + '-help');
      for (const site of northSites(n)) {
        const route = travelRoute(n, site);
        expect(route[route.length - 1]).toEqual(site);
        expect(route.every((p) => canCross(n, p))).toBe(true);
        const length = route.reduce((sum, p, i) => sum + distance(i ? route[i - 1] : a, p), 0);
        expect(length).toBeLessThanOrEqual(distance(a, site) * 1.23 + 0.01);
      }
    }
  });
  it('штурм использует проломы и не позволяет пройти сквозь целую стену', () => {
    const n = start('pursuit');
    n.wins = ['chase1', 'chase2', 'chase3'];
    n.group = ['archer'];
    const target = { x: 82, z: 43 };
    expect(travelRoute(n, target)).toEqual([]);
    n.breaches = [0, 1, 2];
    expect(travelRoute(n, target)).toEqual(northernRoute(n, target));
  });
  it('путевые заметки уникальны, отмечаются только на месте, дают по одному материалу за полный рубеж', () => {
    const all = new Set<string>();
    for (const zone of ['pursuit', ...regions] as const) {
      const n = start(zone);
      const notes = discoveries(zone);
      const idx = regionNumber(zone);
      expect(notes.length).toBe(idx ? 3 : 2);
      expect(recordDiscovery(n, 'front5-nope')).toBeUndefined();
      expect(n.flags).toHaveLength(0);
      for (const note of notes) {
        expect(northSites(n)).toContainEqual(note);
        expect(canCross(n, note)).toBe(true);
        all.add(note.id);
        if (note !== notes[notes.length - 1]) expect(recordDiscovery(n, note.id)).toBeUndefined();
        else recordDiscovery(n, note.id);
      }
      const saved = resumeNorth(n);
      for (const note of notes) expect(recordDiscovery(saved, note.id)).toBeUndefined();
      expect(saved.stock).toEqual(idx ? { [fronts[idx - 1].seal]: 1 } : {});
      expect(saved.flags).toHaveLength(notes.length);
    }
    expect(all.size).toBe(14);
  });
  it('после визита в Кром восстанавливает место на каждом рубеже и отбрасывает испорченные координаты', () => {
    const n = start('front1');
    n.position = { x: 222, z: 140 };
    moveZone(n, 'front4');
    n.position = { x: 83, z: 21 };
    moveZone(n, 'castle');
    const back = resumeNorth({ ...n, returnPoints: { ...n.returnPoints, front3: { x: 1, z: Infinity } } });
    moveZone(back, 'front3');
    expect(back.position).toEqual({ x: 23, z: 210 });
    moveZone(back, 'front4');
    expect(back.position).toEqual({ x: 83, z: 21 });
    moveZone(back, 'front1');
    expect(back.position).toEqual({ x: 222, z: 140 });
  });
  it('ведёт к грузу, за наградой и к пленнику даже после победы над боссом', () => {
    let n = start('front2');
    const current = () => questTargets(n, northSites(n)).current?.id;
    n.flags.push('front2-help', 'front2-help-rescue');
    expect(current()).toBe('parcel');
    n.flags.push('front2-help-got');
    expect(current()).toBe('village');
    n.tracking = { front2: 'captive' };
    n = resumeNorth(n);
    expect(current()).toBe('front2_3');
    n.wins.push(...[1, 2, 3, 4, 5].map((i) => 'front2_' + i));
    expect(current()).toBe('prisoner');
    n.flags.push('front2-help-freed');
    expect(current()).toBe('village');
    n.flags.push('front2-help-done');
    expect(current()).toBeUndefined();
  });
  it('общий противник не меняет выбранную ветку дневника', () => {
    const n = start('front1');
    n.wins.push('front1_1', 'front1_2');
    n.flags.push('front1-help-rescue');
    const sites = northSites(n);
    const targets = questTargets(n, sites);
    expect(targets.captive).toBe(targets.main);
    expect(targets.currentKey).toBe('captive');
    n.tracking = { front1: 'main' };
    expect(questTargets(n, sites).currentKey).toBe('main');
    expect(resumeNorth({ ...n, position: { x: 0, z: 100 } }).position).toEqual({ x: 23, z: 210 });
  });
  it('дозор патрулирует, преследует Яна, возвращается и не затягивает повторно в бой после отмены', () => {
    const site = northSites(start('front3')).find((s) => s.id === 'front3_1')!;
    const home = { x: site.x, z: site.z };
    const u: Patrol = { site, home, chasing: false, retreat: undefined };
    const approach = (x: number) => stepPatrol(u, { x: home.x + x, z: home.z }, false, 0.1, 1);
    expect(approach(25)).toBe(false);
    expect(distance(site, home)).toBeGreaterThan(0);
    expect(approach(8)).toBe(false);
    expect(u.chasing).toBe(true);
    expect(approach(35)).toBe(false);
    expect(u.chasing).toBe(false);
    expect(approach(1)).toBe(true);
    u.retreat = distance(home, site);
    expect(approach(0)).toBe(false);
    expect(approach(2)).toBe(false);
    expect(approach(1)).toBe(true);
  });
});
