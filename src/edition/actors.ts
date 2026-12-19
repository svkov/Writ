import { Group } from 'three';
import type { EquipmentVisualComponent } from '../core/components';
import { bake, box, glow, group, rock, rod, taper } from './geometry';

const gold = '#e5a645',
  bright = '#ffe4a0',
  leather = '#572e28',
  ink = '#121425',
  steel = '#9bacc6';
type Weapon = 'bow' | 'staff' | 'sword' | 'axe' | 'vial';
type Costume = [Weapon, string, string, string];
const costumes: Record<string, Costume> = {
  archer: ['bow', '#118578', '#123748', '#80fff1'],
  healer: ['staff', '#f4e3bf', '#355b86', '#62ffcf'],
  paladin: ['sword', '#3356a0', '#e3daca', '#88ddff'],
  kaios: ['axe', '#b72828', '#61454c', '#ffc350'],
  zara: ['vial', '#f17736', '#572344', '#fe7cc1'],
  grim: ['staff', '#463778', '#18213a', '#9cfc5b'],
  thug: ['axe', '#be3729', '#543b45', '#ffb357'],
  guard: ['sword', '#b33336', '#586782', '#ff9961'],
  enemy_healer: ['staff', '#bd508e', '#601f55', '#ff89be'],
  warlock: ['staff', '#672fa1', '#1d2137', '#dd72ff'],
  cave_summoner: ['staff', '#8e536d', '#2c1a38', '#ff879f'],
  swamp_shaman: ['staff', '#628942', '#20313a', '#c4ff55'],
  armor_breaker: ['axe', '#d55218', '#453942', '#ffc338'],
  shield_bearer: ['sword', '#f07423', '#763831', '#ffce61'],
  chapter2_boss: ['sword', '#93246e', '#473a63', '#ef87ff'],
  cave_minion: ['axe', '#94546b', '#553959', '#ffb988'],
  bone_guard_minion: ['sword', '#605163', '#d1bc9e', '#eb6149'],
};

function hood(head: Group, cloth: string, trim: string) {
  rock(head, cloth, 0, 0, -3, 23, 24, 21);
  rock(head, cloth, 0, 11, -9, 17, 15, 17, true).rotation.x = -0.35;
  rock(head, ink, 0, -2, 8, 18, 18, 12);
  for (const side of [-1, 1]) {
    rock(head, cloth, side * 16, -5, 6, 6, 18, 12).rotation.z = side * 0.23;
    rock(head, cloth, side * 8, 12, 9, 14, 8, 13).rotation.z = -side * 0.49;
    rod(head, trim, [0, 13, 20], [side * 14, 6, 17], 1.15);
    rod(head, trim, [side * 14, 6, 17], [side * 17, -12, 14], 0.9);
  }
  rock(head, gold, 0, 13, 21, 3.2, 6, 1.6, true);
}

function helmet(head: Group, plate: string, crest: boolean) {
  rock(head, ink, 0, 0, 0, 21, 19, 20);
  taper(head, plate, 0, 9, 0, 21, 18, 12, 10);
  taper(head, plate, 0, 17, 0, 18, 8, 6, 10);
  taper(head, gold, 0, 4, 0, 22, 21, 3, 10);
  taper(head, plate, 0, -11, 0, 14, 20, 12, 10);
  box(head, gold, 0, 1, 20, 4, 29, 3);
  for (const s of [-1, 1]) {
    box(head, gold, s * 9, 4, 19, 17, 2.4, 2).rotation.z = s * 0.19;
    rock(head, plate, s * 17, -6, 9, 6, 14, 10, true);
    for (let i = 0; i < 3; i++)
      box(head, ink, s * (4 + i * 3), -9, 16.8 - i * 1.1, 1.35, 7 - i, 2).rotation.x = 0.42;
    if (crest) {
      for (let i = 0; i < 3; i++)
        rock(head, gold, s * (23 - i), 7 - i * 4, 5, 4, 12 - i * 2, 3, true).rotation.z =
          -s * (0.47 + i * 0.19);
    }
  }
  if (crest) {
    taper(head, gold, 0, 21, 0, 6, 4, 6);
    rock(head, '#de3635', 0, 25, -5, 5, 10, 14).rotation.x = 0.3;
    rock(head, '#bd2039', 0, 21, -19, 6, 8, 17).rotation.x = -0.48;
    rock(head, '#8e183e', 0, 12, -30, 5, 13, 8, true).rotation.x = 0.54;
  }
}

function horns(head: Group) {
  for (const s of [-1, 1]) {
    rod(head, gold, [15 * s, 9, 2], [25 * s, 17, 0], 5);
    taper(head, bright, 26 * s, 23, 0, 5, 0, 16, 5).rotation.z = -s * 0.18;
  }
}

function bow(hand: Group, crossbow: boolean) {
  const grip = group(hand, -2, 0, 1);
  if (crossbow) {
    grip.rotation.x = Math.PI / 2;
    grip.scale.setScalar(0.68);
    box(hand, leather, 6, 0, 0, 39, 5, 6);
    rod(hand, steel, [-18, 3, 0], [17, 3, 0], 1);
  } else grip.rotation.z = 0.13;
  for (const s of [-1, 1]) {
    rod(grip, gold, [0, 0, 0], [-4, s * 16, 0], 2.4);
    rod(grip, leather, [-4, s * 16, 0], [3, s * 30, 0], 2.2);
    rod(grip, gold, [3, s * 30, 0], [10, s * 36, 0], 1.55);
    rod(grip, bright, [10, s * 36, 0], [13, 0, 0], 0.38);
    rock(grip, gold, -4, s * 15, 0, 4, 9, 3, true);
    rock(grip, '!#80fff1', -4, s * 15, 3, 1.5, 4, 1.5, true);
    rock(grip, gold, 10, s * 36, 0, 2, 5, 2, true).rotation.z = 0.22 * s;
  }
}

function staff(hand: Group, jewel: string, short: boolean) {
  const shaft = group(hand, -1, 0, 0);
  shaft.rotation.z = 0.085;
  if (short) shaft.scale.setScalar(0.72);
  rod(shaft, leather, [0, -35, 0], [0, 40, 0], 2);
  for (const y of [-33, -9, 9, 30, 36]) taper(shaft, gold, 0, y, 0, 3, 3, 3);
  for (const s of [-1, 1]) {
    rod(shaft, gold, [0, 37, 0], [s * 10, 49, 0], 2);
    taper(shaft, bright, s * 10, 54, 0, 2.5, 0, 12, 5);
    rock(shaft, gold, s * 5, 34, 0, 2, 8, 2, true).rotation.z = -s * 0.8;
  }
  rock(shaft, jewel, 0, 53, 0, 6, 11, 6, true);
  rock(shaft, '!#fffbee', 0, 54, 5, 2.2, 6, 1, true);
  glow(shaft, jewel, 0, 53, 7, 50);
}

function sword(hand: Group, axe: boolean, jewel: string) {
  const grip = group(hand);
  grip.rotation.z = -0.37;
  rod(grip, leather, [0, -10, 0], [0, 11, 0], 2);
  rock(grip, gold, 0, -11, 0, 3, 4, 3);
  if (axe) {
    rod(grip, leather, [0, 9, 0], [0, 36, 0], 2.5);
    rock(grip, steel, 8, 29, 0, 12, 11, 4);
    rock(grip, '#3a3647', 5, 29, 1, 11, 9, 4);
    rock(grip, steel, -5, 29, 0, 7, 5, 4, true);
    box(grip, gold, 0, 29, 0, 6, 15, 7);
  } else {
    taper(grip, '#c2daee', 0, 29, 0, 6, 4, 38, 4).scale.z = 2;
    taper(grip, '#e1faff', 0, 53, 0, 4, 0, 10, 4).scale.z = 1.4;
    box(grip, gold, 0, 11, 0, 21, 3, 5);
    for (const s of [-1, 1]) rock(grip, gold, s * 10, 13, 0, 3, 7, 3, true).rotation.z = -s * 0.44;
    rock(grip, gold, 0, 13, 0, 6, 9, 4, true);
    rock(grip, '!' + jewel, 0, 13, 4, 2, 4, 1, true);
  }
}

function shield(hand: Group, cloth: string, jewel: string) {
  const face = group(hand, 7, 0, 9);
  face.rotation.y = -0.23;
  for (const [i, c] of [gold, cloth].entries()) {
    const radius = 18 - i * 2.7;
    const disk = taper(face, c, 0, 0, i * 2.3, radius, radius, 3, 8);
    disk.rotation.x = Math.PI / 2;
    disk.scale.z *= 1.23;
  }
  rock(face, gold, 0, 0, 5, 12, 4, 2, true);
  rock(face, bright, 0, 0, 5, 5, 16, 2, true);
  rock(face, jewel, 0, 0, 7, 3, 5, 2, true);
}

export class Actor {
  readonly root = new Group();
  private readonly body = group(this.root);
  private readonly torso = group(this.body);
  private readonly head = group(this.torso, 0, 73, 0);
  private readonly mantle = group(this.torso, 0, 52, -9);
  private readonly left = group(this.torso, -17, 50, 0);
  private readonly right = group(this.torso, 17, 50, 0);
  private readonly grip = group(this.right, 8, -13, 10);
  private readonly offhand = group(this.left, -8, -13, 10);
  readonly weapon: Weapon;
  readonly tint: string;
  private readonly phase: number;

  constructor(id: string, enemy: boolean, equipment?: EquipmentVisualComponent) {
    const [weapon, cloth, plate, jewel] = costumes[id] ?? costumes[enemy ? 'thug' : 'archer'];
    this.phase = (id.charCodeAt(0) || 0) + id.length;
    this.weapon = weapon;
    this.tint = jewel;
    const knight = weapon === 'sword';
    const robed = weapon === 'staff' || weapon === 'vial';
    const trim = enemy ? '#b37650' : gold;
    const heavy = knight || equipment?.armorWeight === 'heavy' || equipment?.armorWeight === 'medium';
    const { head, body, torso, mantle } = this;

    for (const s of [-1, 1]) {
      const boot = group(body, s * 9, 0, s * 2);
      boot.rotation.y = s * 0.18;
      taper(boot, ink, 0, 18, 0, 6, 7, 23);
      box(boot, leather, 0, 5, 3, 13, 10, 19);
      taper(boot, heavy ? plate : leather, 0, 12, 0, 7, 8, 11);
      taper(boot, trim, 0, 17, 0, 8, 8, 2);
      if (heavy) rock(boot, plate, 0, 7, 8, 8, 6, 7);
      const fold = group(mantle, s * 9, -22, -9);
      fold.rotation.set(0.35, 0, s * 0.26);
      taper(fold, cloth, 0, 0, 0, 15, 8, 47, 5).scale.z *= 0.43;
      taper(fold, trim, 0, -22, 0, 15.3, 15, 2, 5).scale.z *= 0.43;
    }
    taper(torso, robed ? cloth : plate, 0, robed ? 22 : 27, 0, robed ? 22 : 18, 13, robed ? 29 : 15);
    taper(torso, trim, 0, robed ? 10 : 21, 0, robed ? 22 : 18, robed ? 21 : 17, 2);
    taper(torso, plate, 0, 43, 0, 14, 18, 24);
    taper(torso, leather, 0, 34, 0, 16, 16, 6);
    box(torso, trim, 0, 34, 16, 8, 5, 3);
    box(torso, ink, 0, 34, 18, 5, 2, 1);
    taper(torso, cloth, 0, 55, 0, 21, 17, 9).rotation.z = 0.08;
    taper(torso, trim, 0, 51, 0, 21, 21, 1.8).rotation.z = 0.08;
    rock(torso, trim, 0, 51, 20, 6, 8, 3, true);
    rock(torso, '!' + jewel, 0, 51, 23, 3, 4, 1, true);

    if (knight) helmet(head, plate, id === 'paladin');
    else hood(head, cloth, trim);
    if (['kaios', 'chapter2_boss', 'swamp_shaman', 'armor_breaker', 'warlock'].includes(id)) horns(head);
    if (id === 'thug') {
      rock(head, cloth, 0, -12, 13, 16, 7, 8).rotation.z = 0.1;
      rock(head, cloth, -19, -9, 3, 11, 3, 3, true).rotation.z = 0.55;
    }
    if (id === 'grim' || id === 'cave_summoner') {
      taper(head, plate, 0, 13, 0, 30, 27, 3, 10);
      taper(head, cloth, -3, 23, -2, 19, 5, 21).rotation.z = 0.33;
      rock(head, trim, -7, 34, -2, 4, 7, 4, true);
    }
    if (id === 'enemy_healer') {
      box(head, bright, 0, 14, 23, 11, 3, 2);
      box(head, bright, 0, 14, 23, 3, 11, 2);
    }
    if (id === 'healer') {
      for (let i = -3; i <= 3; i++) {
        const tooth = rock(
          head,
          bright,
          i * 5,
          16 - i * i * 0.55,
          15 - i * i * 0.7,
          3.8,
          11 - Math.abs(i) * 1.6,
          2,
          true,
        );
        tooth.rotation.z = -i * 0.24;
      }
    }
    for (const s of [-1, 1]) {
      const eye = rock(head, '!' + jewel, s * 7, -0.5, 19, 2.1, 3.5, 1.6);
      eye.rotation.z = -s * 0.2;
      if (id === 'zara') taper(head, gold, s * 7, 0, 19, 6, 6, 1, 10).rotation.x = Math.PI / 2;
    }
    if (weapon === 'bow') {
      const quiver = group(torso, 15, 53, -16);
      quiver.rotation.z = -0.42;
      taper(quiver, leather, 0, 0, 0, 6, 8, 34);
      taper(quiver, gold, 0, 16, 0, 8, 8, 3);
      for (let i = -1; i <= 1; i++) {
        const arrow = group(quiver, 4 * i, 15, 0);
        arrow.rotation.z = i * 0.13;
        rod(arrow, bright, [0, 0, 0], [0, 23, 0], 0.7);
        rock(arrow, '#ef7636', 0, 20, 0, 2.7, 7, 1, true);
      }
    }

    for (const arm of [this.left, this.right]) {
      const sign = arm === this.left ? -1 : 1;
      const hand = arm === this.left ? this.offhand : this.grip;
      rod(arm, plate, [0, 0, 0], [sign * 8, -13, 10], 6);
      rock(arm, trim, sign * 3, -1, 0, heavy ? 13 : 9, 8, 11);
      rock(arm, heavy ? plate : cloth, sign * 3, 2, 0, heavy ? 13 : 9, 8, 11);
      rock(hand, ink, 0, 0, 0, 6, 6, 6);
      if (sign === -1) {
        if (knight) shield(hand, cloth, jewel);
        if (weapon === 'bow') bow(hand, equipment?.weaponStyle === 'crossbow');
        if (weapon === 'staff') staff(hand, jewel, equipment?.weaponStyle === 'wand');
      } else {
        if (weapon === 'axe' || knight) sword(hand, !knight, jewel);
        if (weapon === 'vial') {
          rock(hand, jewel, 0, 7, 0, 8, 9, 8);
          taper(hand, gold, 0, 16, 0, 4, 4, 5);
          glow(hand, jewel, 0, 7, 8, 35);
        }
      }
    }
    for (const part of [this.left, this.right, head, mantle, torso, body]) bake(part);
  }

  animate(seconds: number, action: 'attack' | 'spell' | null, progress: number, hit: boolean) {
    const t = seconds + this.phase;
    const breath = Math.sin(t * 2.6);
    const beat = action ? Math.sin(Math.PI * progress) : 0;
    const cast = action === 'spell' ? beat : 0;
    const strike = action === 'attack' ? beat : 0;
    const swing = this.weapon === 'sword' || this.weapon === 'axe';
    this.torso.position.y = breath * 0.85 + cast * 2;
    this.body.position.z = strike * (swing ? 12 : 3) - (hit ? 4 : 0);
    this.body.rotation.x = strike * 0.18 - (hit ? 0.14 : 0);
    this.head.rotation.set(0.025 * breath - cast * 0.16, Math.sin(t * 1.4) * 0.08, 0.025 * Math.cos(t));
    this.torso.rotation.y = strike * (swing ? -0.42 : 0.36);
    this.mantle.rotation.x = 0.075 * Math.sin(t * 3) + beat * 0.36;
    this.mantle.rotation.z = 0.05 * Math.cos(t * 2.5);
    this.left.rotation.x = -0.06 * breath - cast * 0.82 - (swing ? 0 : strike * 0.85);
    this.left.rotation.z = -beat * 0.27;
    this.right.rotation.x = 0.045 * breath - beat * 0.75;
    const slash = swing ? strike * Math.sin((progress - 0.32) * Math.PI) : 0;
    this.right.rotation.z = cast * 0.52 - strike * (swing ? 0.25 : 0.45) - slash * 0.6;
    this.grip.rotation.x = strike * 0.75 + slash * 1.6;
    this.offhand.rotation.x = cast * 0.88 + (swing ? 0 : strike * 0.85);
  }
}
