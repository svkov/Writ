import { Group, MathUtils, Quaternion, Vector3 } from 'three';
import { arrow, bowRig } from './bow';
import { armourColours, armourDetail, frostCrown, pauldrons, relicClasp } from './kit';
import type { EquipmentVisualComponent } from '../core/components';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { arkat } from './dragon';
import { forgedLook, parts } from '../core/forging';

import { releasePhase as RELEASE } from '../core/actionTiming';
export { arrow, RELEASE };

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
  frost_archer: ['bow', '#417fc7', '#192d63', '#82eeff'],
  frost_reaver: ['axe', '#8e396d', '#503067', '#ff4a96'],
  frost_oracle: ['staff', '#349d94', '#2d4463', '#5effb4'],
  frost_warden: ['sword', '#2153af', '#89cbea', '#a8ffff'],
  frost_queen: ['staff', '#783dbb', '#4b4c97', '#ed95ff'],
  iron_guard: ['axe', '#8e2333', '#25354e', '#f09356'],
  iron_archer: ['bow', '#8e2333', '#512e48', '#ffe165'],
  powder_mage: ['staff', '#a9462f', '#342942', '#ff833a'],
  banner_mage: ['staff', '#e9c485', '#913634', '#ffe963'],
  skeleton: ['sword', '#215752', '#b6a784', '#6effcf'],
  skeleton_archer: ['bow', '#39493b', '#a7b09e', '#73efd8'],
  veir: ['sword', '#961b31', '#362f49', '#ff7749'],
  sap_mage: ['staff', '#618641', '#442837', '#fed247'],
  briar_archer: ['bow', '#523b51', '#7b4241', '#fb9a31'],
  cinder_guard: ['axe', '#883433', '#3c2842', '#ff8e27'],
  mirror: ['staff', '#a5dcf2', '#42519b', '#6df9ff'],
  white_hunter: ['bow', '#bdd9fa', '#5a569a', '#76fcff'],
  squall_mage: ['staff', '#206398', '#27285a', '#9fffed'],
  storm_chime: ['staff', '#ce8337', '#20648a', '#56f5ff'],
  amber_keeper: ['staff', '#3e6e32', '#512d36', '#ffcb47'],
  sulfur_guard: ['axe', '#ad392c', '#362447', '#ff8333'],
  pale_queen: ['staff', '#c4e7fc', '#4a61c0', '#6ff8ff'],
  storm_voice: ['staff', '#3d469e', '#16305e', '#72faff'],
  dragon: ['staff', '#9e2931', '#521e37', '#ff6a21'],
};

function skull(head: Group) {
  const bone = '#ebd6ac';
  rock(head, bone, 0, 3, 0, 20, 19, 19);
  box(head, ink, 0, -11, 12, 21, 10, 7);
  rock(head, bone, 0, -16, 10, 13, 5, 9);
  for (const s of [-1, 1]) {
    rock(head, ink, s * 8, 0, 15, 7, 7, 5);
    rock(head, bone, s * 8, 6, 15, 10, 3, 4, true).rotation.z = 0.21 * s;
    rock(head, bone, s * 14, -7, 10, 5, 5, 6);
  }
  rock(head, ink, 0, -6, 18, 2.4, 3.2, 1.8, true);
  for (let i = -2; i <= 2; i++) box(head, bone, i * 4, -11, 18, 3, 6, 4);
}

function regalia(id: string, head: Group, jewel: string) {
  if (id === 'veir') {
    taper(head, gold, 0, 14, 0, 21, 22, 6, 10);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.6;
      rock(head, gold, Math.sin(a) * 21, 18, Math.cos(a) * 21, 5, i % 2 ? 9 : 15, 4, true);
    }
    rock(head, '!' + jewel, 0, 17, 24, 3, 7, 3, true);
  }
  if (id === 'pale_queen') frostCrown(head, 'frost_queen');
  if (id === 'storm_voice') {
    const halo = group(head, 0, 8, -9);
    for (let i = 0; i < 12; i++) {
      const ray = group(halo);
      ray.rotation.z = (i * Math.PI) / 6;
      box(ray, gold, 0, 28, 0, 16, 2, 2);
      rock(ray, '!' + jewel, 0, 32, 0, 2, i % 2 ? 6 : 11, 2, true);
    }
  }
  for (const s of [-1, 1]) {
    if (id === 'amber_keeper') {
      rod(head, leather, [15 * s, 9, 0], [32 * s, 26, -1], 4);
      rod(head, leather, [32 * s, 26, -1], [29 * s, 36, 0], 3);
      rod(head, leather, [20 * s, 15, 0], [18 * s, 30, 0], 2.7);
      rock(head, '#95b138', 32 * s, 31, 0, 10, 5, 3).rotation.z = s * 0.47;
      rock(head, '!' + jewel, 20 * s, 27, 1, 4, 7, 4, true);
    } else if (id === 'sulfur_guard') {
      rock(head, '#532443', 18 * s, 9, -1, 13, 21, 14).rotation.z = -s * 0.4;
      rock(head, '!' + jewel, 23 * s, 15, 7, 5, 17, 5, true).rotation.z = -s * 0.35;
    } else if (id === 'storm_chime') {
      rod(head, gold, [10 * s, 15, 0], [22 * s, 24, 0], 2.7);
      taper(head, gold, 24 * s, 16, 0, 8, 3, 14, 7);
      rock(head, '!' + jewel, 24 * s, 8, 0, 3, 3, 3);
    }
  }
}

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

function staff(hand: Group, jewel: string, short: boolean, ice: boolean) {
  const shaft = group(hand, -1, 0, 0);
  shaft.rotation.z = 0.085;
  if (short) {
    shaft.scale.set(0.92, 0.68, 0.92);
    for (let i = 0; i < 8; i++) {
      const ray = group(shaft, 0, 53, 0);
      ray.rotation.z = (Math.PI * i) / 4;
      rock(ray, i % 2 ? '#35c4ba' : bright, 0, 13, 0, 3.8, i % 2 ? 7 : 12, 3, true);
    }
    rock(shaft, '#2eb29c', 0, 53, 0, 9, 13, 9, true);
    rock(shaft, '!#edffcf', 0, 53, 6, 6, 10, 5, true);
  }
  if (ice) {
    for (const s of [-1, 1]) {
      rock(shaft, '#a4edff', s * 12, 49, 0, 4, 19, 4, true).rotation.z = -s * 0.32;
    }
    rock(shaft, jewel, 0, 57, 0, 8, 17, 7, true);
  }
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
  return group(shaft, 0, 53, 0);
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
  return axe ? group(grip, 18, 29, 0) : group(grip, 0, 58, 0);
}

function shield(hand: Group, cloth: string, jewel: string, sun: boolean, ice: boolean, trial: boolean) {
  const face = group(hand, 7, 0, 9);
  face.rotation.y = -0.23;
  for (const [i, c] of [ice ? '#acfcff' : gold, trial ? '#235387' : sun ? '#7b2819' : cloth].entries()) {
    const radius = 18 - i * 2.7;
    const disk = taper(face, c, 0, 0, i * 2.3, radius, radius, 3, 8);
    disk.rotation.x = Math.PI / 2;
    disk.scale.z *= 1.23;
  }
  if (sun || ice || trial) {
    face.scale.setScalar(1.24);
    for (let i = 0; i < 8; i++) {
      const ray = group(face, 0, 0, 6);
      ray.rotation.z = (i * Math.PI) / 4;
      rock(ray, ice ? '#6fe9ff' : i % 2 ? gold : bright, 0, 11, 0, 3.8, ice ? 12 : 7, 3, true);
    }
    rock(face, ice ? '#3779de' : trial ? '#8e6234' : '#f76616', 0, 0, 9, 9, 10, 4);
    rock(face, ice ? '!#98faff' : '!#ffda5f', 0, 0, 12, 6, 8, 3, true);
    return;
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
  private readonly legs: Group[] = [];
  readonly muzzle = new Group();
  readonly weapon: Weapon;
  private readonly bow?: ReturnType<typeof bowRig>;
  private readonly dragon?: ReturnType<typeof arkat>;
  private readonly orientation = new Quaternion();
  private readonly direction = new Vector3();
  readonly tint: string;
  private readonly phase: number;

  constructor(
    id: string,
    enemy: boolean,
    readonly equipment?: EquipmentVisualComponent,
  ) {
    const forged = enemy ? undefined : forgedLook(id);
    id = forged?.model ?? id;
    const [weapon, baseCloth, basePlate, baseEyes] = costumes[id] ?? costumes[enemy ? 'thug' : 'archer'];
    const eyes = forged?.glow ?? baseEyes;
    const kit = equipment?.loadout;
    const {
      cloth,
      plate,
      trim: edging,
    } = armourColours(kit?.armor, forged?.color ?? baseCloth, forged?.color ?? basePlate);
    const jewel =
      kit?.weapon === 'trial_bow'
        ? '#9aebff'
        : kit?.weapon === 'demon_hunter_bow'
          ? '#ff548c'
          : kit?.weapon === 'hunter_bow'
            ? '#a4ff64'
            : kit?.weapon === 'pathfinder_bow'
              ? '#ffcb5b'
              : kit?.weapon === 'restoration_wand'
                ? '#63ffcb'
                : eyes;
    const ice = id.startsWith('frost_') || id === 'pale_queen' || id === 'mirror' || id === 'white_hunter';
    this.phase = (id.charCodeAt(0) || 0) + id.length;
    this.weapon = weapon;
    this.tint = jewel;
    if (id === 'dragon') {
      this.dragon = arkat(this.body, this.muzzle);
      this.animate(0, null, 0, false);
      return;
    }
    const knight = weapon === 'sword';
    const robed = weapon === 'staff' || weapon === 'vial';
    const trim = forged ? parts[forged.seal][2] : (edging ?? (ice ? '#b9efff' : enemy ? '#b37650' : gold));
    const heavy = knight || equipment?.armorWeight === 'heavy' || equipment?.armorWeight === 'medium';
    const { head, body, torso, mantle } = this;

    for (const s of [-1, 1]) {
      const boot = group(body, s * 9, 0, s * 2);
      this.legs.push(boot);
      boot.rotation.y = s * 0.18;
      taper(boot, ink, 0, 18, 0, 6, 7, 23);
      box(boot, leather, 0, 5, 3, 13, 10, 19);
      taper(boot, heavy ? plate : leather, 0, 12, 0, 7, 8, 11);
      taper(boot, trim, 0, 17, 0, 8, 8, 2);
      if (heavy) rock(boot, plate, 0, 7, 8, 8, 6, 7);
      bake(boot);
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

    if (kit?.armor) armourDetail(torso, mantle, kit.armor);
    if (id.startsWith('skeleton')) skull(head);
    else if (knight) helmet(head, plate, id === 'paladin');
    else hood(head, cloth, trim);
    regalia(id, head, eyes);
    if (forged) {
      for (const s of [-1, 1]) {
        rod(head, trim, [16 * s, 8, 2], [22 * s, 21, 0], 3);
        rock(head, '!' + eyes, 22 * s, 21, 0, 3.3, 5.5, 3.3, true);
      }
      rock(torso, '!' + eyes, 0, 46, 22, 5, 8, 4, true);
      glow(torso, eyes, 0, 46, 25, 30, 0.4);
    }
    if (kit?.relic) relicClasp(head, torso, kit.relic);
    if (ice) frostCrown(head, id);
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
      const eye = rock(head, '!' + eyes, s * 7, -0.5, 19, 2.1, 3.5, 1.6);
      eye.rotation.z = -s * 0.2;
      if (id === 'zara') taper(head, gold, s * 7, 0, 19, 6, 6, 1, 10).rotation.x = Math.PI / 2;
    }
    if (weapon === 'bow') {
      const quiver = group(torso, 15, 53, -16);
      quiver.rotation.z = -0.42;
      taper(quiver, leather, 0, 0, 0, 6, 8, 34);
      taper(quiver, gold, 0, 16, 0, 8, 8, 3);
      for (let i = -1; i <= 1; i++) {
        const feather = group(quiver, 4 * i, 15, 0);
        feather.rotation.z = i * 0.13;
        rod(feather, bright, [0, 0, 0], [0, 23, 0], 0.7);
        rock(feather, ice || kit?.weapon ? jewel : '#ef7636', 0, 20, 0, 2.7, 7, 1, true);
      }
    }

    for (const arm of [this.left, this.right]) {
      const sign = arm === this.left ? -1 : 1;
      const hand = arm === this.left ? this.offhand : this.grip;
      if (weapon !== 'bow') rod(arm, plate, [0, 0, 0], [sign * 8, -13, 10], 6);
      rock(arm, trim, sign * 3, -1, 0, heavy ? 13 : 9, 8, 11);
      rock(arm, heavy ? plate : cloth, sign * 3, 2, 0, heavy ? 13 : 9, 8, 11);
      if (kit?.armor) pauldrons(arm, sign, kit.armor);
      if (id === 'frost_reaver') {
        rock(arm, '#fa91bb', sign * 8, 9, 0, 4, 11, 3, true).rotation.z = -sign * 0.6;
        rock(arm, '!#fe3c7b', sign * 5, 1, 11, 4, 5, 3, true);
      }
      if (weapon === 'bow') continue;
      rock(hand, ink, 0, 0, 0, 6, 6, 6);
      if (sign === -1) {
        const sun = equipment?.weaponStyle === 'shield_blade';
        if (knight || sun) shield(hand, cloth, jewel, sun, ice, kit?.weapon === 'trial_aegis');
        if (weapon === 'staff') staff(hand, jewel, equipment?.weaponStyle === 'wand', ice).add(this.muzzle);
      } else {
        if (weapon === 'axe' || knight) sword(hand, !knight, jewel).add(this.muzzle);
        if (weapon === 'vial') {
          rock(hand, jewel, 0, 7, 0, 8, 9, 8);
          taper(hand, gold, 0, 16, 0, 4, 4, 5);
          glow(hand, jewel, 0, 7, 8, 35);
          group(hand, 0, 7, 0).add(this.muzzle);
        }
      }
    }
    for (const part of [this.grip, this.offhand, this.left, this.right, head, mantle, torso, body])
      bake(part);
    if (weapon === 'bow') {
      this.bow = bowRig(body, this.muzzle, jewel, plate, ice ? id : kit?.weapon);
      this.animate(0, null, 0, false);
    }
  }

  animate(
    seconds: number,
    action: 'attack' | 'spell' | null,
    progress: number,
    hit: boolean,
    aim?: Vector3,
    stride = 0,
    running = 0,
  ) {
    const t = seconds + this.phase;
    const breath = Math.sin(t * 2.6);
    const p = action ? MathUtils.clamp(progress, 0, 1) : 0;
    const smooth = (a: number, b: number) => MathUtils.smoothstep(p, a, b);
    const prepare = smooth(0, 0.28) - smooth(0.28, RELEASE);
    const thrust = smooth(0.28, RELEASE) - smooth(0.54, 0.93);
    const follow = smooth(RELEASE, 0.63) - smooth(0.63, 1);
    const pose = smooth(0, 0.29) - smooth(0.64, 1);
    const cast = action === 'spell';
    const melee = this.weapon === 'sword' || this.weapon === 'axe';
    let yaw = 0,
      pitch = 0;
    if (action && aim?.lengthSq()) {
      // The arena already rotates the root toward the opposing team.
      const d = this.direction
        .copy(aim)
        .applyQuaternion(this.root.getWorldQuaternion(this.orientation).invert());
      yaw = Math.atan2(d.x, d.z);
      pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    }

    if (this.dragon) {
      this.dragon(t, pose * yaw, pose * pitch, prepare, thrust, hit, stride, running);
      return;
    }
    this.body.rotation.set(hit && !this.bow ? -0.13 : 0, pose * yaw, 0, 'YXZ');
    this.body.position.z = hit ? -4 : 0;
    this.body.position.y = Math.abs(Math.sin(stride)) * running * 3;
    this.body.rotation.x += running * 0.16;
    this.legs.forEach((leg, index) => {
      const side = index ? 1 : -1;
      const swing = side * Math.sin(stride) * running;
      // Pivot at the hip; the foot lifts on the forward half of the stride.
      leg.rotation.x = -swing * 0.62;
      leg.position.z = side * 2 - 26 * Math.sin(leg.rotation.x);
      leg.position.y =
        26 * (1 - Math.cos(leg.rotation.x)) + Math.max(0, side * Math.cos(stride)) * running * 5;
    });
    this.torso.position.y = breath * 0.85 + prepare * 2 - thrust * 1.5;
    this.head.rotation.set(
      0.025 * breath - pitch * pose - prepare * 0.12,
      Math.sin(t * 1.4) * 0.08,
      0.025 * Math.cos(t),
    );
    this.mantle.rotation.x = running * 0.5 + 0.075 * Math.sin(t * 3) + thrust * 0.35 + follow * 0.17;
    this.mantle.rotation.z = 0.05 * Math.cos(t * 2.5) + follow * 0.12;
    if (this.bow) {
      const twist = cast ? 0 : 1.24 * pose;
      this.torso.rotation.y = twist;
      this.head.rotation.y -= twist * 0.91;
      this.bow(this.torso.position.y, breath, twist, pitch, cast ? 0 : p, RELEASE);
      return;
    }

    const lunge = melee && !cast ? 11 : 4;
    this.body.position.x = Math.sin(yaw) * lunge * thrust;
    this.body.position.z += Math.cos(yaw) * lunge * thrust;
    this.body.rotation.x += -0.07 * prepare + 0.11 * thrust;
    this.left.rotation.x = -0.06 * breath;
    this.right.rotation.x = 0.045 * breath;
    if (melee && !cast) {
      // Bring the blade above the shoulder, then cut through the target and recover.
      this.torso.rotation.y = 0.46 * prepare - 0.57 * thrust - 0.48 * follow;
      this.right.rotation.x -= 1.58 * prepare + 0.96 * thrust + 0.47 * follow;
      this.grip.rotation.x =
        -this.right.rotation.x + 0.05 * breath - 0.38 * prepare + (1.43 - pitch) * thrust + 1.05 * follow;
      this.grip.rotation.z = -0.37 * prepare + 0.32 * thrust + 0.76 * follow;
      this.left.rotation.x -= 0.46 * prepare - 0.25 * thrust;
      this.offhand.rotation.x = -0.55 * this.left.rotation.x;
    } else {
      this.torso.rotation.y = (this.weapon === 'staff' ? 1 : -1) * (0.31 * thrust - 0.27 * prepare);
      const left = this.weapon === 'staff';
      const arm = left ? this.left : this.right;
      const wrist = left ? this.offhand : this.grip;
      const other = left ? this.right : this.left;
      const otherWrist = left ? this.grip : this.offhand;
      arm.rotation.x -= 1.94 * prepare + 1.04 * thrust + 0.5 * follow;
      other.rotation.x -= 0.63 * pose;
      otherWrist.rotation.set(0.6 * pose, 0, 0);
      wrist.rotation.set(
        -arm.rotation.x * pose - 0.32 * prepare + (cast ? 0.46 : 0.97 - pitch) * thrust + 0.28 * follow,
        0,
        left ? -0.18 * pose : 0.19 * pose,
      );
    }
    this.left.rotation.x += running * Math.sin(stride) * 0.44;
    this.right.rotation.x -= running * Math.sin(stride) * 0.44;
    this.head.rotation.y -= this.torso.rotation.y * 0.76;
  }
}
