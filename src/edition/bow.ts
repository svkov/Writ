import { Group, MathUtils, Vector3 } from 'three';
import { bake, group, rock, rod, taper } from './geometry';

const gold = '#e5a645',
  leather = '#572e28',
  ivory = '!#fff1c8';
const length = 59;
const up = new Vector3(0, 1, 0);

// Local +Z points along the shaft. Its tip is the origin used by the flight path.
export function arrow(parent: Group, tint: string) {
  const shaft = group(parent);
  rod(shaft, ivory, [0, 0, -length], [0, 0, -6], 1.15);
  rod(shaft, gold, [0, 0, -14], [0, 0, -8], 1.8);
  const head = taper(shaft, '!' + tint, 0, 0, -5.5, 4.8, 0, 11, 4);
  head.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const vane = group(shaft);
    vane.rotation.z = (i * Math.PI * 2) / 3;
    rock(vane, '#ef7636', 0, 2, -51, 1, 3.2, 8, true).rotation.x = 0.18;
    rod(vane, ivory, [0, 3.8, -56], [0, 1, -45], 0.45);
  }
  bake(shaft);
  return shaft;
}

// Pose pre-baked links by their two endpoints. No vertex buffers change during the draw.
function link(parent: Group, radius: number, colour: string, cuff = false) {
  const segment = group(parent);
  taper(segment, colour, 0, 7.5, 0, radius, radius * 0.85, 15);
  if (cuff) {
    for (const y of [2, 13]) taper(segment, gold, 0, y, 0, radius + 0.6, radius + 0.6, 2);
  }
  bake(segment);
  const direction = new Vector3();
  return (a: Vector3, b: Vector3) => {
    direction.subVectors(b, a);
    segment.position.copy(a);
    segment.scale.y = direction.length() / 15;
    segment.quaternion.setFromUnitVectors(up, direction.normalize());
  };
}

function arm(parent: Group, side: number, plate: string) {
  const upper = link(parent, 5, plate);
  const forearm = link(parent, 4.7, leather, true);
  const hand = group(parent);
  rock(hand, '#161b2c', 0, 0, 0, 6, 6, 6);
  bake(hand);
  const shoulder = new Vector3();
  const elbow = new Vector3();
  const axis = new Vector3();
  const bend = new Vector3();
  return (twist: number, draw: number, wrist: Vector3) => {
    shoulder.set(side * 17 * Math.cos(twist), 50, -side * 17 * Math.sin(twist));
    hand.position.copy(wrist);
    axis.subVectors(wrist, shoulder);
    const reach = axis.length();
    axis.normalize();
    // The string-side elbow rises and draws behind the archer's shoulder.
    bend.set(side * 0.75, -1 + draw * (side > 0 ? 1.3 : 0.5), -draw);
    bend.addScaledVector(axis, -bend.dot(axis)).normalize();
    const depth = 0.5 * Math.sqrt(Math.max(0, 30 * 30 - reach * reach));
    elbow.lerpVectors(shoulder, wrist, 0.5).addScaledVector(bend, depth);
    upper(shoulder, elbow);
    forearm(elbow, wrist);
  };
}

function limb(parent: Group, side: number, tint: string, style?: string | null) {
  const limb = group(parent);
  const moon = style === 'trial_bow';
  const amber = style === 'pathfinder_bow';
  const rim = moon ? '#dff7ff' : gold;
  const scale = moon ? 1.06 : 1;
  limb.scale.setScalar(scale);
  const ice = style === 'frost_archer';
  const thorn = style === 'demon_hunter_bow';
  rod(limb, ice ? '#47b0e8' : thorn ? '#94355d' : rim, [0, 0, 0], [0, side * 16, 4], 2.4);
  rod(
    limb,
    ice ? '#beeaff' : thorn ? '#2b1835' : moon ? '#3275be' : amber ? '#562832' : leather,
    [0, side * 16, 4],
    [0, side * 30, -3],
    2.2,
  );
  rod(limb, rim, [0, side * 30, -3], [0, side * 36, -10], 1.55);
  rock(limb, rim, 0, side * 15, 4, 3, 9, 4, true);
  for (const s of [-1, 1]) rock(limb, '!' + tint, s * 3, side * 15, 4, 1.5, 4, 1.5, true);
  rock(limb, rim, 0, side * 36, -10, 2, 5, 2, true).rotation.x = side * 0.22;
  if (amber || moon) {
    // The pair of outer arcs stays attached to the flexing limb during the draw.
    const tip = side * 29;
    rod(limb, rim, [0, side * 7, 2], [0, side * 18, 11], 1.25);
    rod(limb, rim, [0, side * 18, 11], [0, tip, -2], 1.25);
    rock(limb, '!' + tint, 0, side * 18, 7, 2.8, 5, 3.2, true);
    rock(limb, moon ? '#80dcff' : '#da6826', 0, side * 30, -1, 2.3, 8, 2, true).rotation.x = side * 0.45;
    if (moon) {
      for (const sign of [-1, 1])
        rock(limb, rim, sign * 2.5, side * 21, 10, 1.5, 9, 2, true).rotation.x = side * 0.68;
    }
  } else if (style) {
    for (let i = 0; i < 3; i++) {
      const shade = thorn || ice ? tint : '#72c854';
      const fin = rock(
        limb,
        i === 1 ? '!' + shade : shade,
        0,
        side * (15 + 6 * i),
        7 - i * 2,
        3,
        thorn || ice ? 12 - i * 1.6 : 8 - i,
        3,
        true,
      );
      fin.rotation.x = side * (thorn || ice ? 0.87 : 0.54);
    }
    rock(limb, '!' + tint, 0, side * 33, -5, 2, 6, 2, true).rotation.x = -side * 0.81;
  }
  bake(limb);
  const string = link(parent, 0.66, ivory);
  const tip = new Vector3();
  const radius = scale * Math.hypot(36, 10);
  const rest = 10 * scale;
  const restingAngle = Math.asin(rest / radius);
  return (nock: Vector3) => {
    // Intersect the limb's arc with the fixed-length half-string around the nock.
    const distance = -nock.z;
    const depth = (distance * distance + rest * rest) / (2 * distance);
    limb.rotation.x = -side * (Math.asin(depth / radius) - restingAngle);
    tip
      .set(0, side * 36, -10)
      .multiplyScalar(scale)
      .applyQuaternion(limb.quaternion);
    if (side > 0) string(nock, tip);
    else string(tip, nock);
  };
}

export function bowRig(parent: Group, muzzle: Group, tint: string, plate: string, style?: string | null) {
  const rig = group(parent);
  const hold = arm(rig, -1, plate);
  const pull = arm(rig, 1, plate);
  const bow = group(rig);
  const limbs = group(bow);
  const upper = limb(limbs, 1, tint, style);
  const lower = limb(limbs, -1, tint, style);
  rod(bow, leather, [0, -8, 0], [0, 6, 0], 2.5);
  bake(bow);
  bow.add(muzzle);
  const projectile = arrow(muzzle, tint);
  const nock = new Vector3();
  const hand = new Vector3();
  const wrist = new Vector3();

  return (y: number, breath: number, twist: number, pitch: number, p: number, release: number) => {
    const smooth = (a: number, b: number) => MathUtils.smoothstep(p, a, b);
    const raise = smooth(0, 0.28) - smooth(0.68, 1);
    const reach = smooth(0.1, 0.37) - smooth(0.58, 0.92);
    const draw = smooth(0.17, 0.36);
    const lift = smooth(0.035, 0.13) - smooth(0.13, 0.215);
    const snap = smooth(release - 0.045, release);
    const recoil = snap - smooth(release, 0.67);
    const tension = draw - snap;
    const cocked = 37;
    const rest = 10;
    const flutter = Math.sin(Math.max(0, p - release) * 90) * recoil * 1.9;
    const distance = rest + tension * (cocked - rest) + flutter;

    rig.position.y = y;
    bow.position.set(
      -26 + 41 * raise,
      41 + 0.7 * breath + 17 * raise + 2 * recoil,
      11 + 12 * raise + 14 * reach + lift * 7 - recoil * 2,
    );
    bow.rotation.set(
      -pitch * raise - recoil * smooth(release, 0.54) * 0.06,
      -1.53 * (1 - raise),
      0.12 * (1 - raise),
      'YXZ',
    );
    nock.set(0, 0, -distance);
    upper(nock);
    lower(nock);
    muzzle.position.set(0, 0, length - distance);
    projectile.visible = p >= 0.14 && p < release;

    hand.set(0, -5, 0).applyQuaternion(bow.quaternion).add(bow.position);
    hold(twist, reach, hand);
    // Keep the drawing fingers at the cheek as the string springs forward.
    hand.set(2, -1, -rest - draw * (cocked - rest));
    hand.applyQuaternion(bow.quaternion).add(bow.position);
    wrist.set(25, 37 - 0.7 * breath, 10);
    wrist.lerp(hand, smooth(0, 0.17) - smooth(0.55, 0.91));
    wrist.z -= recoil * 5;
    pull(twist, reach, wrist);
  };
}
