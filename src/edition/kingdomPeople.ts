import type { Group } from 'three';
import { Actor } from './actors';
import { bake, box, group, rock, rod, taper } from './geometry';
import { shadow } from './scenery';
import { groundHeight } from './kingdomHeight';
import { drape } from './kingdomDecal';

type Role = 'player' | 'king' | 'villager' | 'engineer' | 'soldier' | 'lady' | 'merchant' | 'commander';
type Gesture = { cheer?: number; mourn?: number; hop?: number; reach?: number; gaze?: number };
type Animate = (time: number, stride: number, gesture?: Gesture) => void;

const gold = '#ffba42';
const light = '#fff1aa';
const leather = '#59302a';
const steel = '#8aa1bb';
const ink = '#242137';
const red = '#d8322f';
const blue = '#1768c1';
const sides = [-1, 1];

// Coat, facing, hair and complexion. The courier is the only person in bright blue.
const clothes: Record<Role, [string, string, string, string]> = {
  player: [blue, '#46dbfc', '#6e3220', '#ffbc86'],
  king: ['#482582', '#c6525e', '#e3daca', '#e39d70'],
  villager: ['#3d8260', '#fff3cf', '#492827', '#e49963'],
  engineer: ['#9a4824', '#ec9c39', '#c04b27', '#ffd29e'],
  soldier: ['#2f5568', steel, '#47302c', '#9c543e'],
  lady: ['#1e988d', '#fff2ca', '#622432', '#f4ab78'],
  merchant: ['#892743', '#f7ac45', '#ebd6b3', '#bf704e'],
  commander: ['#572336', '#ce2c3b', '#382530', '#dd955e'],
};

function face(head: Group, role: Role) {
  const [, accent, hair, skin] = clothes[role];
  const bearded = role === 'king' || role === 'merchant' || role === 'commander';
  const armored = role === 'soldier' || role === 'commander';
  const eyes = group(head);
  const jaw = taper(head, skin, 0, -2, 0, 11.6, 15, 19, 10);
  jaw.rotation.y = Math.PI / 10;
  rock(head, skin, 0, -6.5, 1.8, 11.9, 7.7, 11.3);
  rock(head, skin, 0, -3.2, 13.1, 1.7, 2, 2.4, true);
  box(head, '#883e31', 0, -7, 12.2, 4.1, 0.9, 0.7);
  rock(head, hair, 0, 3, -6, 16, 17, 12);
  for (const s of sides) {
    rock(head, skin, 13 * s, -3, 0, 3, 4, 3);
    rock(head, hair, s * 12.5, 4, 2, 3.8, 9.5, 7).rotation.z = -s * 0.18;
    rock(eyes, ink, s * 5.65, -1.3, 12, 2, 3.1, 1.7);
    rock(eyes, '!#fff8df', s * 5.65 - 0.35, -0.5, 13.5, 0.68, 0.75, 0.45);
    const brow = box(head, hair, s * 5.9, 3.4, 13.1, 5.3, 1.4, 1.6);
    brow.rotation.set(0, 0.22 * s, (role === 'commander' ? 0.27 : -0.13) * s);
    if (bearded) {
      rock(head, hair, 8.5 * s, -9, 6, 6, 9, 8, true).rotation.z = -0.3 * s;
      rock(head, hair, 4 * s, -6.5, 13.5, 5.8, 2.6, 2, true).rotation.z = -s * 0.23;
    }
  }
  if (bearded) rock(head, hair, 0, -13, 8, 11, 9, 8, true);
  if (armored) {
    taper(head, ink, 0, 7.5, 0, 17.4, 14.8, 6, 10);
    taper(head, steel, 0, 12, 0, 17, 10, 11, 10);
    taper(head, gold, 0, 6.5, 0, 18, 17, 2.3, 10);
    for (const s of sides) box(head, steel, s * 14, -1, 4, 5, 16, 11).rotation.z = -s * 0.15;
    rock(head, gold, 0, 7, 17, 3.8, 5, 1.7, true);
    if (role === 'commander') {
      rock(head, red, 0, 21, -6, 4, 8, 19).rotation.x = -0.26;
      rock(head, red, 0, 15, -20, 3, 12, 6, true).rotation.x = 0.7;
    } else {
      rock(head, '#68cee1', 0, 21, -4, 3, 8, 15).rotation.x = -0.28;
      for (let i = 0; i < 4; i++) {
        rock(head, hair, -4 - i * 2.2, -3 - i * 5, -12, 4.7 - 0.4 * i, 5, 5);
      }
      taper(head, gold, -10, -19, -12, 3, 4, 3);
    }
  } else {
    rock(head, hair, 0, 9, -1, 18.5, 12, 17.6);
    rock(head, hair, -8, 8, 9, 10, 6.8, 9).rotation.z = 0.5;
    rock(head, hair, 7, 10, 10, 10, 6, 8).rotation.z = -0.42;
  }
  if (role === 'player') {
    for (const [x, y, z, angle] of [
      [-13, 9, 1, 1.07],
      [7, 16, -2, -1.12],
      [0, 17, -8, -0.32],
      [0, 11, 14, -0.57],
    ]) {
      rock(head, '#8a3c20', x, y, z, 5, 10, 5, true).rotation.z = angle;
    }
    rock(head, '#ad5425', -7, 14, 11, 3.3, 9, 3, true).rotation.z = -0.91;
    rock(head, gold, -14.8, -6, 1.5, 1.4, 2.3, 1.5);
  } else if (role === 'king') {
    taper(head, gold, 0, 15, 0, 15.8, 17, 7, 10);
    for (let i = 0; i < 8; i++) {
      const jewel = group(head);
      jewel.rotation.y = (i * Math.PI) / 4;
      rock(jewel, gold, 0, 18, 16, 5, i ? 7 : 10, 2.6, true);
      rock(jewel, i ? red : '!#50fef1', 0, 15.5, 18, 2, 3.1, 1.2, true);
    }
  } else if (role === 'merchant') {
    rock(head, '#d75240', 0, 15, -3, 21, 12, 21);
    taper(head, '#932743', 0, 10, 0, 19, 20, 7, 12);
    taper(head, gold, 0, 7, 0, 19.3, 19.3, 2, 12);
    rock(head, '#41edce', 0, 11, 19, 4, 5, 2, true);
    rock(head, '#58d8ac', 12, 22, 8, 4, 13, 2, true).rotation.z = -0.49;
  } else if (role === 'engineer') {
    taper(head, leather, 0, 10, 0, 18.8, 18.8, 5);
    for (const s of sides) {
      taper(head, gold, s * 6.5, 11, 16, 6.8, 6.8, 6, 10).rotation.x = Math.PI / 2;
      taper(head, '#155778', s * 6.5, 11, 19.1, 4.8, 4.8, 1, 10).rotation.x = Math.PI / 2;
      rock(head, '!#99f7f5', s * 6.5 - 1, 12.5, 20, 2, 0.86, 0.5, true);
    }
  } else if (role === 'lady') {
    rock(head, hair, 0, 15, -11, 11, 12, 11);
    for (const s of sides) {
      rock(head, hair, s * 13.6, -7, -1, 5, 13, 5);
      rock(head, gold, s * 14, -7, 5, 1.6, 3.2, 1.6, true);
    }
    taper(head, accent, 0, 14, 0, 17, 16, 4);
    for (let i = 0; i < 4; i++) {
      const flower = group(head, 11, 12, 11);
      flower.rotation.z = (i * Math.PI) / 2;
      rock(flower, '#ff8098', 3, 0, 0, 3, 2.3, 2.7);
    }
    rock(head, gold, 11, 12, 14, 2, 2, 2);
  } else if (role === 'villager') {
    taper(head, '#eab95b', 0, 11, 0, 22, 20, 3, 12);
    taper(head, '#d99b42', 0, 17, 0, 17, 12, 10, 10);
    taper(head, '#286443', 0, 13, 0, 17.4, 16.8, 3, 10);
  }
  bake(eyes);
  bake(head);
  return eyes;
}

function mantle(body: Group, role: Role) {
  const [coat] = clothes[role];
  const cloth = group(body, 0, 24, -10);
  taper(cloth, coat, 0, -21, 0, 22, 14, 42, 8).scale.z = 4;
  taper(cloth, gold, 0, -41, 0, 22.5, 22, 2.3, 8).scale.z = 4.2;
  for (const s of sides) {
    const fold = group(cloth, s * 15, -22, 0);
    fold.rotation.z = s * 0.18;
    taper(fold, coat, 0, 0, 0, 7.5, 3.5, 39, 5).scale.z = 4;
    taper(fold, gold, 0, -19, 0, 8, 7.4, 2.5, 5).scale.z = 4.2;
  }
  if (role === 'player') {
    const quill = group(cloth, 0, -22, -4.1);
    quill.rotation.z = 0.54;
    rod(quill, light, [0, -15, 0], [0, 14, 0], 0.89);
    for (const side of sides) {
      for (let i = 0; i < 4; i++) {
        const barb = rock(quill, gold, 2.5 * side, i * 4 - 3, 0, 2.35, 5.4, 1, true);
        barb.rotation.z = -side * 0.55;
      }
    }
  }
  bake(cloth);
  return cloth;
}

function tunic(body: Group, role: Role) {
  const [coat, accent, , skin] = clothes[role];
  const player = role === 'player';
  const dress = role === 'lady' || role === 'king' || role === 'merchant';
  const hem = dress ? 20 : 15;
  const length = dress ? 28 : 12;
  taper(body, skin, 0, 25, 0, 6, 6, 12);
  taper(body, coat, 0, 6 - length / 2, 0, hem, 11, length).scale.z *= 0.79;
  taper(body, accent, 0, 7 - length, 0, hem, hem, 2).scale.z *= 0.81;
  const breast = player ? '#274165' : role === 'commander' ? '#48566c' : coat;
  taper(body, breast, 0, 14, 0, 11, 15, 20).scale.z *= 0.81;
  taper(body, leather, 0, 4, 0, 12.6, 12.6, 5).scale.z *= 0.83;
  box(body, gold, 0, 4, 10.4, 7.3, 5, 1.8);
  box(body, leather, 0, 4, 11.5, 4.3, 2.4, 1);
  if (player || role === 'merchant' || role === 'villager') {
    box(body, '#984422', 0, 15, 11, 4, 34, 2.4).rotation.z = -0.88;
    const bag = group(body, -14, 1, 9);
    bag.rotation.y = -0.43;
    bag.rotation.z = 0.09;
    box(bag, '#753325', 0, 0, 0, 14, 13, 7);
    box(bag, '#b85a2c', 0, 2, 3.4, 14.3, 7, 2);
    box(bag, '#63251b', 0, -1, 4.9, 3.5, 6, 1.6);
    box(bag, gold, 0, -1, 5.5, 2.6, 2.6, 1);
    rod(bag, '#fff0bd', [-6, 2, 1], [-9, 12, 1], 2.3);
    rod(bag, red, [-7.8, 8, 1], [-8.1, 9, 1], 2.5);
  } else if (role === 'engineer') {
    box(body, leather, 0, 9, 10.3, 17, 28, 3);
    for (const s of sides) {
      box(body, gold, 6 * s, 18, 12, 2, 2, 1);
      box(body, '#ac5f39', 4.3 * s, 4, 12, 7, 8, 2);
    }
  }
  const scarf = player ? red : role === 'king' ? '#fff2d6' : accent;
  taper(body, player ? blue : coat, 0, 21, 0, 19, 13, 8).scale.z *= 0.86;
  taper(body, scarf, 0, 25.6, 0, 15.6, 13.6, 6.7).rotation.z = 0.12;
  rock(body, player ? '#f54a29' : scarf, -3, 23, 11, 13.5, 4, 5).rotation.z = -0.21;
  rock(body, gold, 8, 23, 12, 4, 5, 2, true);
  rock(body, light, 8, 23, 13.7, 1.6, 2.8, 1.2, true);
  bake(body);
}

function limb(root: Group, chest: Group, role: Role, side: number) {
  const [coat, facing, , skin] = clothes[role];
  const armored = role === 'commander' || role === 'soldier';
  const thigh = group(root, side * 6.2, 0, 0);
  const shin = group(thigh, 0, -15, 0);
  const foot = group(shin, 0, -15, 0);
  taper(thigh, ink, 0, -7, 0, 4.9, 6.3, 19);
  taper(shin, leather, 0, -7, 0, 5, 5.3, 17);
  taper(shin, '#965231', 0, -2, 0, 5.8, 6.2, 4);
  box(foot, '#462631', 0, -1.7, 2, 10, 7.6, 15.8);
  box(foot, '#291c24', 0, -5.3, 2, 10.4, 1.4, 16.3);
  bake(foot);
  bake(shin);
  bake(thigh);
  const sleeve = group(chest, side * 14, 20, 0);
  const elbow = group(sleeve, side * 3, -12, 0);
  rod(sleeve, role === 'player' ? '#406485' : coat, [0, 0, 0], [side * 3, -12, 0], 4.7);
  rock(sleeve, facing, side * 3, 0.7, 0, 7, 6.2, 8);
  if (armored) {
    rock(sleeve, steel, side * 3, 3, 0, 8, 6, 8.8);
    rock(sleeve, gold, side * 3, 0.3, 0, 8.2, 4, 9);
  }
  taper(elbow, leather, 0, -4.5, 0, 4.3, 4.7, 11);
  taper(elbow, gold, 0, -8.7, 0, 4.5, 4.5, 2);
  rock(elbow, skin, 0, -12.5, 0, 4.7, 5.5, 4.5);
  if (side === 1 && role === 'engineer') {
    rod(elbow, leather, [0, -13, -4], [0, -13, 16], 1.7);
    box(elbow, steel, 0, -13, 16, 6, 16, 7);
    box(elbow, gold, 0, -13, 16, 7, 4, 8);
  }
  bake(elbow);
  bake(sleeve);

  return (pose: number, lift: number, breath: number, run: number, gesture?: Gesture) => {
    const step = pose * side;
    const swing = Math.max(0, lift * side);
    const reach = 13 * step + side * (1 - run) * 2;
    const drop = root.position.y - 6 - 11 * swing;
    // Equal 15-unit links put the boot at the ground contact throughout the stance.
    const bend = Math.acos(Math.min(1, Math.hypot(reach, drop) / 30));
    thigh.rotation.x = -Math.atan2(reach, drop) - bend;
    shin.rotation.x = bend * 2;
    foot.rotation.x = -thigh.rotation.x - shin.rotation.x + swing * 0.54;
    foot.rotation.y = side * 0.13 * (1 - run);
    const satchel = side === -1 && (role === 'player' || role === 'merchant' || role === 'villager');
    sleeve.rotation.x = 0.12 + step * 0.91 + run * 0.25 + 0.04 * breath;
    sleeve.rotation.z = side * (satchel ? 0.29 : 0.095);
    elbow.rotation.x = -0.49 - run * 0.78 - 0.06 * breath;
    if (gesture) {
      const { cheer = 0, mourn = 0, reach = 0 } = gesture;
      const point = side === 1 ? reach : 0;
      sleeve.rotation.x -= cheer * 2.45 + mourn * 0.38 + point * 1.57;
      sleeve.rotation.z += side * (0.53 * cheer - point * 0.16);
      elbow.rotation.x += 0.36 * point - (side === 1 ? 1.37 : -0.28) * mourn;
      elbow.rotation.z = side === 1 ? -0.95 * mourn : 0;
    }
  };
}

export function traveler(parent: Group, role: Role, setting: 'world' | 'stage' | 'spirit' = 'world'): Animate {
  const human = group(parent);
  human.scale.setScalar(role === 'player' ? 0.03 : 0.027);
  const shade = shadow(human, 26);
  shade.visible = setting !== 'spirit';
  shade.position.y = 0.65;
  const hips = group(human);
  const body = group(hips);
  const head = group(body, 0, 41, 0);
  const eyes = face(head, role);
  const cloak = ['player', 'king', 'commander'].includes(role) ? mantle(body, role) : null;
  tunic(body, role);
  const limbs = sides.map((side) => limb(hips, body, role, side));
  const phase = 0.53 + Object.keys(clothes).indexOf(role) * 1.33;
  const animate: Animate = (time, stride, gesture) => {
    if (setting === 'world') drape(shade);
    const { cheer = 0, mourn = 0, hop = 0, gaze = 0 } = gesture ?? {};
    const t = time + phase;
    const breath = Math.sin(t * 2.65);
    const step = Math.cos(t * 12) * stride;
    const lift = -Math.sin(t * 12) * stride;
    hips.position.y = 35.6 - 3.3 * stride + 2.8 * lift * lift - mourn * 4 + hop * 13;
    body.position.y = 0.6 * breath;
    body.rotation.set(stride * 0.23 + mourn * 0.39 - cheer * 0.12, step * 0.19 + breath * 0.045, -0.06 * step);
    head.rotation.set(
      -0.2 - stride * 0.11 + 0.05 * breath + mourn * 0.59 - cheer * 0.16 + gaze,
      0.19 * Math.sin(t * 1.38) - step * 0.15,
      0.03 * breath,
    );
    eyes.scale.y = Math.min(1, 0.12 + Math.abs((t % 4.7) - 0.09) * 11);
    eyes.scale.y *= 1 - mourn * 0.87;
    shade.material.opacity = 0.48 - hop * 0.24;
    if (cloak)
      cloak.rotation.set(0.33 + 0.37 * stride + 0.08 * Math.sin(4 * t), 0, 0.11 * step + 0.06 * breath);
    for (const move of limbs) move(step, lift, breath, stride, gesture);
  };
  animate(0, 0);
  return animate;
}

const patrol: Record<string, string[]> = {
  s1: ['thug'],
  s2: ['thug', 'enemy_healer'],
  side1: ['thug', 'enemy_healer'],
  s3: ['thug', 'thug', 'enemy_healer'],
  farm1: ['thug', 'thug', 'enemy_healer'],
  s4: ['enemy_healer', 'thug', 'enemy_healer'],
  s4b: ['guard', 'thug', 'enemy_healer'],
  boss1: ['warlock', 'thug', 'enemy_healer'],
  s5: ['swamp_shaman', 'thug', 'guard'],
  side2: ['swamp_shaman', 'guard'],
  s6: ['cave_summoner', 'swamp_shaman', 'guard'],
  s7: ['armor_breaker', 'shield_bearer', 'swamp_shaman'],
  side3: ['shield_bearer', 'armor_breaker'],
  s8: ['chapter2_boss', 'shield_bearer', 'cave_summoner'],
  s9: ['frost_reaver', 'frost_archer', 'frost_oracle'],
  s10: ['frost_oracle', 'frost_reaver', 'frost_archer'],
  s11: ['frost_warden', 'frost_archer', 'frost_reaver'],
  s12: ['frost_queen', 'frost_warden', 'frost_oracle'],
  s13: ['guard', 'warlock', 'frost_archer'],
  s14: ['guard', 'frost_oracle', 'frost_archer'],
  s15: ['cave_summoner', 'warlock', 'frost_archer'],
  s16: ['chapter2_boss', 'frost_oracle', 'cave_summoner'],
  trial_lyra: ['thug'],
  trial_eitan: ['frost_reaver', 'frost_archer'],
};

export function wanderers(parent: Group, id: string, commanded: boolean): Animate {
  const kinds = patrol[id] ?? ['thug', 'guard'];
  const boss = ['boss1', 's8', 's12', 's16'].includes(id);
  const party = commanded ? ['commander', ...kinds.slice(0, 2)] : kinds;
  const members = party.map((kind, i): Animate => {
    const side = party.length === 2 ? i * 2 - 1 : i === 0 ? 0 : i * 2 - 3;
    const z = party.length === 1 ? 0 : i ? -0.64 : 0.53;
    const base = group(parent, side * (party.length === 2 ? 0.75 : 1.21), 0, z);
    base.rotation.y = side * 0.22;
    function onSlope(move: Animate): Animate {
      return (time, stride) => {
        const c = Math.cos(parent.rotation.y),
          s = Math.sin(parent.rotation.y);
        const x = parent.position.x + base.position.x * c + z * s;
        const depth = parent.position.z + z * c - base.position.x * s;
        base.position.y = groundHeight(x, depth) - parent.position.y;
        move(time, stride);
      };
    }
    if (kind === 'commander') return onSlope(traveler(base, 'commander'));
    const actor = new Actor(kind, true);
    const leader = i === (commanded ? 1 : 0);
    base.scale.setScalar(leader && boss ? 0.025 : leader ? 0.021 : 0.0195);
    base.add(actor.root);
    const shade = shadow(base, 35);
    shade.position.y = 1;
    return onSlope((time, stride) => {
      drape(shade);
      const t = time + 0.43 * i;
      actor.animate(t, null, 0, false, undefined, t * 13, stride);
    });
  });
  return (time, stride) => {
    for (const move of members) move(time, stride);
  };
}
