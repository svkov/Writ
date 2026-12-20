import type { Group } from 'three';
import { box, glow, group, rock, rod, taper } from './geometry';
import { gems } from './relicPalette';

const brass = '#eca645';
const ivory = '#fff6c1';
const ice = '#a4edff';
const dark = '#1b263e';

export function armourColours(armour: string | null | undefined, cloth: string, plate: string) {
  switch (armour) {
    case 'leather_jerkin':
      return { cloth, plate: '#a0542c', trim: '#ffcb78' };
    case 'scale_mail':
      return { cloth, plate: '#6888b9', trim: '#c4f6ff' };
    case 'sage_cloak':
      return { cloth: '#41348d', plate: '#176883', trim: '#76fadc' };
    default:
      return { cloth, plate };
  }
}

export function armourDetail(torso: Group, mantle: Group, armour?: string | null) {
  if (armour === 'leather_jerkin') {
    for (const s of [-1, 1]) {
      const strap = group(torso, 8 * s, 44, 13);
      strap.rotation.z = s * 0.69;
      box(strap, '#643425', 0, 0, 0, 6, 20, 4);
      box(strap, '#c77532', 0, 0, 1, 4, 20, 4);
      for (let i = -1; i <= 1; i++) rock(strap, ivory, 0, i * 6, 3, 1.4, 1.4, 1);
    }
    taper(torso, '#77391c', 0, 29, 0, 19, 17, 7);
    taper(torso, '#efa357', 0, 26, 0, 19, 19, 1.8);
  }
  if (armour === 'scale_mail') {
    for (let j = 0; j < 3; j++) {
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.45 + (j % 2) * 0.2;
        const scale = group(torso, 16 * Math.sin(a), 38 + j * 4, 16 * Math.cos(a));
        scale.rotation.y = a;
        rock(scale, '#c6ecff', 0, 0, 0, 5, 6, 3, true);
        rock(scale, j % 2 ? '#749ac1' : '#40709c', 0, 1.4, 1.2, 4, 5, 2, true);
      }
    }
  }
  if (armour === 'sage_cloak') {
    for (const s of [-1, 1]) {
      const tail = group(mantle, s * 12, -21, -19);
      tail.rotation.set(0.36, 0, s * 0.36);
      taper(tail, '#6554c7', 0, 0, 0, 16, 11, 51, 5).scale.z = 0.45;
      taper(tail, '#68f3de', 0, -25, 0, 16, 16, 3, 5).scale.z = 0.45;
      rock(tail, '!#9df7ff', 0, -13, -7, 4, 9, 2, true);
      rod(torso, brass, [s * 13, 51, 15], [s * 10, 12, 20], 1.25);
      rock(torso, '#2eb7b5', s * 11, 23, 18, 3, 9, 2, true);
    }
  }
}

export function pauldrons(arm: Group, s: number, armour?: string | null) {
  const part = group(arm, s * 4, 3, 1);
  if (armour === 'leather_jerkin') {
    rock(part, '#663822', 0, 0, 0, 11, 9, 12);
    rock(part, '#c67136', s * 2, 1, 0, 10, 8, 12);
    for (let i = 0; i < 3; i++) rock(part, brass, s * (i - 1) * 5, 3, 10.5, 1.7, 1.7, 1.7);
  }
  if (armour === 'scale_mail') {
    for (let i = 0; i < 3; i++) {
      const layer = group(part, s * (i - 1) * 2, 5 - 4 * i, 0);
      layer.rotation.z = -s * 0.18;
      taper(layer, '#d2f3ff', 0, 0, 0, 14, 14, 2);
      taper(layer, '#356a9b', 0, 3, 0, 14, 7, 5);
    }
    rock(part, '!#8cffff', s * 2, 4, 13.3, 3, 5, 2, true);
  }
  if (armour === 'sage_cloak') {
    rock(part, '#7461c5', 0, 0, 0, 11, 9, 12);
    rock(part, brass, 0, 0, 11, 6, 8, 2, true);
    rock(part, '!#6bffe9', 0, 0, 13, 4, 6, 2, true);
  }
}

export function relicClasp(head: Group, torso: Group, relic: string) {
  // Two matching settings keep the relic visible both in profile and underneath a hood.
  for (const setting of [group(torso, 0, 49, 23), group(head, 0, 9, 21)]) {
    if (gems[relic]) {
      const [stone, shade, pale] = gems[relic];
      const flared = ['master_healer','master_archer','master_zara','master_grim'].includes(relic);
      for (const s of [-1,1]) {
        rock(setting, brass, s * 6, 2, 0, 5, 10, 4, true).rotation.z = -s * (flared ? 0.81 : 0.29);
        rock(setting, pale, s * 8, 3, 1, 2.7, 7, 4, true).rotation.z = -s * (flared ? 0.81 : 0.29);
        rock(setting, shade, s * 7, -2, 2, 3, 7, 4, true).rotation.z = -s * 1.1;
      }
      if (relic === 'sun_dial' || relic === 'master_paladin') {
        rock(setting, brass, 0, 0, 0, 5, 14, 3, true);
        rock(setting, ivory, 0, 0, 1, 14, 3, 2, true);
      }
      rock(setting, dark, 0, 0, 3, 8, 10, 3, true);
      rock(setting, stone, 0, 0, 4, 6, 8, 3, true);
      rock(setting, '!' + pale, 0, 1, 6, 3, 5, 2, true);
      glow(setting, stone, 0, 0, 7, 31, 0.35);
    } else if (relic === 'bloodstone') {
      rock(setting, '#731b3d', 0, 0, 0, 8, 10, 3, true);
      rock(setting, brass, 0, 0, 1, 7, 9, 3, true);
      rock(setting, '#d1194e', 0, 0, 3, 6, 8, 3, true);
      rock(setting, '!#ff4475', 0, -1, 4, 4, 6, 3, true);
      rock(setting, '!#ffe0ce', -1, 1, 6, 1.7, 3, 1, true);
      glow(setting, '#ff2558', 0, 0, 7, 28, 0.32);
    } else if (relic === 'speed_rune') {
      rock(setting, dark, 0, 0, 0, 7, 8, 4, true);
      for (const sign of [-1, 1]) {
        rock(setting, '#3bbff3', sign * 8, 2, 0, 4, 10, 3, true).rotation.z = -sign * 1.03;
        rock(setting, ice, sign * 6, -1, 0, 3, 8, 3, true).rotation.z = -sign * 1.2;
      }
      rod(setting, '!#4debff', [4, 7, 5], [-3, 0, 5], 1.7);
      box(setting, '!#4debff', 0, 0, 5, 7, 3, 2);
      rod(setting, '!#4debff', [3, 0, 5], [-4, -7, 5], 1.7);
    } else if (relic === 'hunter_sigil') {
      for (const sign of [-1, 1]) {
        rod(setting, brass, [sign * 4, 0, 0], [sign * 10, 8, 0], 2);
        rod(setting, ivory, [sign * 10, 8, 0], [sign * 8, 12, 0], 1.1);
        rod(setting, brass, [sign * 7, 4, 0], [sign * 13, 5, 0], 1.7);
      }
      rock(setting, brass, 0, 0, 1, 10, 7, 3, true);
      rock(setting, dark, 0, 0, 2, 8, 6, 3, true);
      rock(setting, '!#bdea40', 0, 0, 4, 6, 4, 2, true);
      rock(setting, dark, 0, 0, 5.5, 1.6, 4, 1, true);
    }
  }
}

export function frostCrown(head: Group, id: string) {
  if (id === 'frost_queen') {
    taper(head, '#5271c4', 0, 11, 0, 23, 24, 5, 12);
    for (let i = -4; i <= 4; i++) {
      const tooth = group(head, 22 * Math.sin(i * 0.48), 12, 22 * Math.cos(i * 0.48));
      tooth.rotation.y = i * 0.48;
      tooth.rotation.x = 0.22;
      const h = i === 0 ? 14 : i % 2 ? 8 : 11;
      rock(tooth, '#6fb9ee', 0, h - 2, 0, 6, h, 5, true);
      rock(tooth, ice, 0, h + 2, 1.8, 4, h - 1, 4, true);
    }
    rock(head, '!#e8c1ff', 0, 10, 25, 5, 8, 3, true);
    glow(head, '#e468ff', 0, 10, 26, 38, 0.44);
  } else if (id === 'frost_reaver') {
    rock(head, '!#fe3c7b', 0, 14, 22, 4, 8, 3, true);
    for (const s of [-1, 1]) {
      rock(head, '#954b88', s * 21, 8, 0, 6, 10, 6, true).rotation.z = -s * 0.68;
      rock(head, '#f87bb1', s * 24, 13, 0, 4, 9, 5, true).rotation.z = -s * 0.63;
    }
  } else if (id === 'frost_oracle') {
    taper(head, '#4299a2', 0, 11, 0, 24, 20, 7, 12);
    rock(head, '!#6dfcd6', 0, 12, 23, 4, 9, 3, true);
    for (const s of [-1, 1]) rock(head, ice, s * 12, 15, 19, 3, 9, 3, true).rotation.z = -s * 0.6;
  } else if (id === 'frost_archer') {
    for (let i = 0; i < 3; i++)
      rock(head, i === 1 ? ice : '#609acd', 15 + i * 3, 17 - i * 3, -5, 4, 14 - i, 4, true).rotation.z =
        -0.42 - 0.2 * i;
  }
}
