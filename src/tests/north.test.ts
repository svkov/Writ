import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  archetype,
  blueprint,
  choices,
  forgeLimit,
  forgePrice,
  forgedLook,
  parts,
  previewDesign,
  setDesigns,
  slots,
  validPlan,
  type Blueprint,
} from '../core/forging';
import { distance, type Point } from '../core/kingdom';
import {
  shipSupplies,
  addStock,
  allowedFight,
  battleParty,
  bounds,
  conquered,
  craft,
  divide,
  flag,
  fronts,
  hasParts,
  landing,
  moveZone,
  newNorth,
  readyForge,
  resumeNorth,
  seals,
  upgrade,
  victory,
  type North,
  type Zone,
} from '../core/north';
import { canCross, northernRoute, northSites, objective, roadsFor, siege } from '../core/northSites';
import { Roster } from '../core/roster';
import { getTree } from '../core/skillTree';
import { WorldMapManager } from '../core/worldMap';

vi.mock('../editionMode', () => ({ is3D: true }));
afterEach(() => setDesigns([]));

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}
const party = ['paladin', 'healer', 'archer'];
const plan: Blueprint = { heart: 'tungsten', body: 'ore', seal: 'pearl' };
const next = (n: North) => objective(n, northSites(n))?.id;
const locations = (n: North) => northSites(n).map((s) => s.id);
const camp = () => resumeNorth({ active: true, zone: 'castle', wins: ['veir'], supplies: 4 });
function siegeParty() {
  const n = resumeNorth({ active: true, zone: 'pursuit', wins: ['chase1', 'chase2', 'chase3'] });
  divide(n, party, ['paladin']);
  delete n.pendingScene;
  n.position = { x: 82, z: 68 };
  return n;
}

describe('Погоня за Вейром и штурм Крома', () => {
  it('показывает очередной заслон только после победы над предыдущим', () => {
    const n = newNorth();
    expect(victory(n, 'chase1')).toBe(false);
    n.active = true;
    expect(divide(n, party, ['paladin'])).toBe(false);
    for (const id of ['chase1', 'chase2', 'chase3']) {
      expect(
        northSites(n)
          .filter((s) => s.kind === 'battle')
          .map((s) => s.id),
      ).toEqual([id]);
      expect(next(n)).toBe(id);
      expect(victory(n, id)).toBe(true);
      expect(victory(n, id)).toBe(false);
    }
    expect(next(n)).toBe('divide');
    expect(divide(n, party, [])).toBe(false);
    expect(divide(n, party, party)).toBe(false);
    expect(divide(n, party, ['paladin', 'paladin', 'unknown'])).toBe(true);
    expect(battleParty(n, 'gate1')).toEqual(['paladin']);
    expect(battleParty(n, 'crypt')).toEqual(['healer', 'archer']);
    expect(battleParty(n, 'veir')).toEqual(['healer', 'archer']);
    expect(battleParty(n, 'mage')).toBeUndefined();
  });

  it('три выстрела и два караула открывают путь к решётке, видению и Вейру', () => {
    const n = siegeParty();
    expect(siege(n)).toBe(true);
    for (const i of [1, 0, 2]) {
      expect(canCross(n, { x: 100, z: 50 })).toBe(n.breaches.includes(1));
      expect(northernRoute(n, { x: 82, z: 43 }).length > 0).toBe(n.breaches.length > 0);
      expect(allowedFight(n, 'gate1')).toBe(n.breaches.includes(0));
      expect(allowedFight(n, 'gate3')).toBe(false);
      expect(locations(n)).toContain('shoot' + i);
      n.breaches.push(i);
      expect(locations(n)).not.toContain('shoot' + i);
    }
    expect(victory(n, 'gate2')).toBe(true);
    expect(victory(n, 'gate3')).toBe(false);
    expect(victory(n, 'gate1')).toBe(true);
    expect(victory(n, 'gate3')).toBe(true);
    expect(siege(n)).toBe(false);
    expect(n.zone).toBe('crypt');
    expect(next(n)).toBe('vision');
    expect(victory(n, 'crypt')).toBe(false);
    expect(divide(n, party, ['archer'])).toBe(true);
    expect(battleParty(n, 'crypt')).toEqual(['paladin', 'healer']);
    expect(flag(n, 'vision')).toBe(true);
    expect(flag(n, 'vision')).toBe(false);
    expect(next(n)).toBe('crypt');
    expect(victory(n, 'crypt')).toBe(true);
    expect(next(n)).toBe('veir');
    expect(canCross(n, n.position)).toBe(true);
    expect(divide(n, party, ['healer', 'paladin'])).toBe(true);
    expect(battleParty(n, 'veir')).toEqual(['archer']);
    expect(victory(n, 'veir')).toBe(true);
    expect(conquered(n)).toBe(true);
    expect(n.zone).toBe('castle');
    expect(n.supplies).toBe(4);
    expect(divide(n, party, ['healer'])).toBe(false);
    expect(victory(n, 'veir')).toBe(false);
  });

  it('из любого пролома можно сменить цель, не упираясь в стену или башню', () => {
    const n = siegeParty();
    expect(northernRoute(n, { x: 118, z: 52 })).toEqual([{ x: 118, z: 52 }]);
    n.breaches = [0, 1, 2];
    expect(canCross(n, { x: 91, z: 50 })).toBe(false);
    expect(canCross(n, { x: 70, z: 42 })).toBe(false);
    const points: Point[] = [
      { x: 82, z: 68 },
      { x: 118, z: 52 },
      { x: 118, z: 43 },
      { x: 100, z: 28 },
      { x: 82, z: 50 },
      { x: 102, z: 48.2 },
      { x: 116, z: 51.8 },
    ];
    for (const from of points)
      for (const to of points) {
        n.position = from;
        const path = northernRoute(n, to);
        expect(path[path.length - 1]).toEqual(to);
        let prev = from;
        for (const p of path) {
          const steps = Math.ceil(distance(prev, p) * 5);
          for (let i = 1; i <= steps; i++) {
            const point = {
              x: prev.x + ((p.x - prev.x) * i) / steps,
              z: prev.z + ((p.z - prev.z) * i) / steps,
            };
            if (!canCross(n, point)) throw Error(JSON.stringify({ from, to, path, point }));
          }
          prev = p;
        }
      }
  });
});

describe('Кром и четыре рубежа', () => {
  it('первая вылазка освобождает союзника, повторная даёт припасы с учётом улучшений', () => {
    const n = camp();
    expect(next(n)).toBe('engineer');
    expect(readyForge(n)).toBe(false);
    expect(upgrade(n)).toBe(true);
    expect(upgrade(n)).toBe(false);
    for (const [i, id] of (['engineer', 'mage', 'engineer'] as const).entries()) {
      expect(allowedFight(n, id)).toBe(false);
      moveZone(n, id);
      expect(next(n)).toBe(id);
      expect(victory(n, id)).toBe(true);
      expect(n.zone).toBe('castle');
      expect(n.raids).toBe(i + 1);
      expect(n.supplies).toBe((i + 1) * 5);
      expect(readyForge(n)).toBe(i > 0);
      expect(locations(n).includes('smith')).toBe(i > 0);
    }
    const stocked = { ...n, supplies: 5 };
    expect(shipSupplies({ ...stocked, upgrades: 0 })).toBe(0);
    expect(shipSupplies(stocked)).toBe(20);
    expect(shipSupplies(stocked)).toBe(0);
    expect(stocked.supplies).toBe(0);
    expect(n.wins).toEqual(['veir', 'engineer', 'mage']);
    expect(Object.keys(n.stock).sort()).toEqual(Object.keys(parts).sort());
    expect(n.stock.titanium).toBe(2);
    expect(n.stock.tungsten).toBe(1);
    expect(next(n)).toBe('council');
    n.supplies = 30;
    expect(upgrade(n)).toBe(true);
    expect(upgrade(n)).toBe(true);
    expect(upgrade(n)).toBe(false);
    expect(n.supplies).toBe(10);
  });

  it('на каждом рубеже доступны свои задания и однократные залежи', () => {
    const n = camp();
    for (const [i, f] of fronts.entries()) {
      const zone = ('front' + (i + 1)) as Zone;
      moveZone(n, zone);
      const { width, depth } = bounds(zone);
      expect(width * depth).toBe(3 * 200 * 160);
      expect(roadsFor(zone)[0][0]).toEqual(landing(zone));
      const sites = northSites(n);
      expect(new Set(sites.map((s) => s.id)).size).toBe(sites.length);
      expect(sites.every((s) => s.x >= 2 && s.x <= width - 2 && s.z >= 2 && s.z <= depth - 2)).toBe(true);
      expect(sites.find((s) => s.id === 'village')?.name).toBe(f.resident);
      expect(locations(n)).toContain('prisoner');
      expect(locations(n)).not.toContain('parcel');
      const q = zone + '-help';
      flag(n, q);
      expect(northSites(n).find((s) => s.id === 'parcel')?.name).toBe(f.cargo);
      for (const suffix of ['-got', '-done', '-freed']) flag(n, q + suffix);
      for (const id of ['parcel', 'village', 'prisoner']) expect(locations(n)).not.toContain(id);
      const veins = sites.filter((s) => s.material);
      expect(new Set(veins.map((v) => v.material))).toEqual(new Set([f.heart, f.body, f.seal]));
      for (const v of veins) flag(n, v.id);
      expect(northSites(n).some((s) => s.material)).toBe(false);
    }
  });

  it('дракон закрыт до четвёртой печати, боссы рубежей требуют четыре победы каждый', () => {
    const n = camp();
    for (const [count, zone] of (['front4', 'front2', 'front1', 'front3'] as const).entries()) {
      moveZone(n, 'dragon');
      expect(victory(n, 'dragon')).toBe(false);
      moveZone(n, zone);
      for (const i of [2, 4, 3, 1]) {
        expect(locations(n)).not.toContain(zone + '_5');
        expect(victory(n, zone + '_5')).toBe(false);
        expect(victory(n, zone + '_' + i)).toBe(true);
      }
      expect(next(n)).toBe(zone + '_5');
      expect(victory(n, zone + '_5')).toBe(true);
      expect(victory(n, zone + '_5')).toBe(false);
      expect(seals(n)).toBe(count + 1);
      expect(n.supplies).toBe(4 + (count + 1) * 5);
    }
    moveZone(n, 'dragon');
    expect(next(n)).toBe('dragon');
    expect(victory(n, 'dragon')).toBe(true);
    expect(n.zone).toBe('castle');
    moveZone(n, 'dragon');
    expect(victory(n, 'dragon')).toBe(false);
  });
});

describe('Чертежи миньонов', () => {
  it('все 36 сочетаний дают характеристики, модель и отдельное дерево умений', () => {
    const variants = choices.heart.flatMap((heart) =>
      choices.body.flatMap((body) => choices.seal.map((seal) => ({ heart, body, seal }))),
    );
    expect(variants).toHaveLength(36);
    expect(validPlan(null)).toBe(false);
    expect(validPlan({ ...plan, heart: 'coal' })).toBe(false);
    expect(validPlan({ heart: 'jade' })).toBe(false);
    for (const recipe of variants) {
      expect(validPlan(recipe)).toBe(true);
      const design = blueprint(recipe, 1);
      const { def } = design;
      for (const k of slots) expect(def.passiveDesc).toContain(parts[recipe[k]][1]);
      expect(design.glow).toBe(parts[recipe.heart][2]);
      expect(design.color).toBe(parts[recipe.body][2]);
      setDesigns([recipe]);
      expect(archetype(def.id)).toBe(design.model);
      expect(getTree(def.id)?.charId).toBe(def.id);
      if (recipe.body === 'silk') expect(def.baseCd).toBeCloseTo(0.68);
    }
    expect(blueprint(plan, 1).def).toMatchObject({ characterClass: 'mage', baseAtk: 42 });
    expect(blueprint({ heart: 'titanium', body: 'plate', seal: 'amber' }, 1).def).toMatchObject({
      characterClass: 'warrior',
      baseDef: 25,
      baseHp: 548,
    });
    expect(blueprint({ heart: 'jade', body: 'ore', seal: 'coal' }, 1).def).toMatchObject({
      characterClass: 'support',
      baseAtk: 52,
    });
    previewDesign(plan);
    expect(forgedLook('craft-preview')?.heart).toBe(plan.heart);
    previewDesign();
    expect(forgedLook('craft-preview')).toBeUndefined();
  });

  it('списывает детали и эссенции только за успешную сборку в пределах лимита', () => {
    const n = camp(),
      roster = new Roster();
    const assemble = vi.fn(() => !!roster.assemble(plan));
    addStock(n, 'ore', forgeLimit + 1);
    addStock(n, 'pearl', forgeLimit + 1);
    n.wins.push('engineer', 'mage');
    expect(hasParts(n, plan)).toBe(false);
    expect(craft(n, plan, assemble)).toBe(false);
    expect(assemble).not.toHaveBeenCalled();
    addStock(n, 'tungsten', forgeLimit + 1);
    n.wins.pop();
    expect(craft(n, plan, assemble)).toBe(false);
    expect(assemble).not.toHaveBeenCalled();
    n.wins.push('mage');
    expect(craft(n, plan, assemble)).toBe(false);
    expect(assemble).toHaveBeenCalledOnce();
    expect(roster.hasWorkshopNews()).toBe(false);
    roster.addEssence(forgePrice * (forgeLimit + 1));
    for (let i = 1; i <= forgeLimit; i++) {
      expect(craft(n, plan, assemble)).toBe(true);
      expect(roster.getState('crafted' + i)?.unlocked).toBe(true);
    }
    expect(craft(n, plan, assemble)).toBe(false);
    expect(roster.getPlans()).toHaveLength(forgeLimit);
    expect(roster.getEssence()).toBe(forgePrice);
    expect(n.stock).toEqual({ ore: 1, tungsten: 1, pearl: 1 });
  });
});

describe('Сохранения', () => {
  it('переносит в новый сеанс сборку, снаряжение, навыки и прочтение известий', () => {
    const store = storage();
    const roster = new Roster(store);
    roster.addEssence(forgePrice);
    const id = roster.assemble(plan)!.id;
    const node = getTree(id)!.branches[0].nodes[0];
    expect(roster.unlockSkillNode(id, node.id)).toBe(true);
    roster.addItem('speed_rune');
    expect(roster.setEquipment(id, 'relic', 'speed_rune')).toBe(true);
    roster.addXp(id, roster.xpThreshold(roster.getState(id)!.level));
    expect(roster.levelUp(id)?.newLevel).toBe(9);
    const saved = new Roster(store);
    expect(saved.getPlans()).toEqual([plan]);
    expect(saved.getState(id)).toMatchObject({
      unlocked: true,
      level: 9,
      unlockedNodes: [node.id],
      equipment: { relic: 'speed_rune' },
    });
    expect(saved.getEffectiveStats(id)).toEqual(roster.getEffectiveStats(id));
    expect(saved.getItemOwner('speed_rune')).toBe(id);
    expect(saved.getEssence()).toBe(0);
    expect(saved.hasWorkshopNews()).toBe(true);
    saved.readWorkshopNews();
    expect(new Roster(store).hasWorkshopNews()).toBe(false);
    saved.reset();
    expect(forgedLook(id)).toBeUndefined();
    expect(new Roster(store).getDef(id)).toBeUndefined();
  });

  it('сохраняет Арден и север раздельно, не выдаёт наград за поражение', () => {
    const store = storage();
    const world = new WorldMapManager(store);
    const journey = { position: { x: 22, z: 24 }, scenes: ['s16'], quests: [], looted: ['ranger'] };
    world.saveJourney(journey);
    world.markCompleted('s16');
    expect(new WorldMapManager(store).north).toEqual(newNorth());
    const n = (world.north = siegeParty());
    flag(n, 'sailed');
    n.breaches = [0, 1, 2];
    n.stock = { ice: 2 };
    world.saveNorth();
    world.markFailed('gate2');
    expect(new WorldMapManager(store).north).toEqual(n);
    for (const id of ['gate2', 'gate1', 'gate3']) world.markCompleted(id);
    const loaded = new WorldMapManager(store);
    expect(loaded.north).toMatchObject({
      zone: 'crypt',
      group: n.group,
      rear: n.rear,
      stock: n.stock,
      breaches: n.breaches,
    });
    expect(loaded.getState('s16')).toBe('completed');
    expect(loaded.getJourney()).toEqual(journey);
    loaded.north.active = false;
    loaded.saveJourney({ ...journey, looted: [] });
    const back = new WorldMapManager(store);
    expect(back.north).toMatchObject({ active: false, zone: 'crypt', flags: ['sailed'] });
    expect(back.getJourney()?.looted).toEqual([]);
    back.reset();
    expect(new WorldMapManager(store).north).toEqual(newNorth());
  });

  it('проверяет координаты, удаляет повторы и игнорирует некорректные запасы', () => {
    const n = resumeNorth({
      zone: 'front1',
      position: { x: 9999, z: -2 },
      group: ['a', 'a'],
      rear: ['b', 'a'],
      wins: ['veir', 'veir'],
      stock: { pearl: -5, ore: NaN, coal: 2 },
      breaches: [2, 7, 2],
      raids: 2.5,
    });
    expect(n.position).toEqual(landing('front1'));
    expect(n).toMatchObject({ group: ['a'], rear: ['b'], wins: ['veir'], breaches: [2], raids: 0 });
    expect(n.stock).toEqual({ coal: 2 });
  });
});
