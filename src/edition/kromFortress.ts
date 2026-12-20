import * as T from 'three';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { randomSequence } from './scenery';
import { catapultImpact, catapultPose } from './catapultMotion';
import { sound } from './sound';

const { sin, cos, PI } = Math;
const basalt = '#37415a',
  slate = '#5b6681',
  grey = '#74839a',
  iron = '#332f40';
const copper = '#af6442',
  trim = '#f2be63',
  oak = '#6e3930',
  beam = '#aa5933';
const sides = [-1, 1];

function banner(p: T.Group, x: number, y: number, z: number, cloth: string) {
  const flag = group(p, x, y, z);
  box(flag, cloth, 0, 0, 0, 1.58, 2.37, 0.09);
  box(flag, cloth, 0, -1.15, 0, 1.11, 1.11, 0.09).rotation.z = PI / 4;
  rod(flag, trim, [-1.12, 1.23, 0.08], [1.12, 1.23, 0.08], 0.076);
  for (const s of sides) {
    box(flag, copper, s * 0.68, 0, 0.05, 0.08, 2.25, 0.04);
    rock(flag, trim, s * 0.29, 0.29, 0.09, 0.13, 0.54, 0.045, true).rotation.z = -s * 0.55;
  }
  rock(flag, trim, 0, -0.07, 0.11, 0.22, 0.9, 0.06, true);
}

function turret(p: T.Group, cloth: string, high: boolean) {
  const h = high ? 8.52 : 6.7;
  taper(p, basalt, 0, 0.94, 0, 2.92, 2.33, 2.1, 10);
  taper(p, slate, 0, h * 0.5, 0, 2.45, 2.22, h, 10);
  for (const y of [2.4, h - 1.2, h - 0.1]) taper(p, grey, 0, y, 0, 2.56, 2.5, 0.32, 10);
  taper(p, basalt, 0, h, 0, 2.36, 2.99, 0.63, 10);
  taper(p, grey, 0, h + 0.39, 0, 3.03, 3.03, 0.28, 10);
  for (let i = 0; i < 10; i++) {
    const post = group(p);
    post.rotation.y = (i * PI) / 5;
    box(post, basalt, 0, 1.08, 2.45, 0.24, 2, 0.31).rotation.x = -0.21;
    if (i % 2) {
      box(post, '#667490', 0, 3.14, 2.23, 1.34, 0.19, 0.15);
      box(post, basalt, 0, h + 0.49, 2.48, 0.34, 0.07, 0.91);
    }
    box(post, basalt, 0, h * 0.61, 2.21, 0.42, 1.43, 0.16);
    box(post, '!#ffb457', 0, h * 0.61, 2.32, 0.17, 1.1, 0.1);
    box(post, slate, 0, h + 0.88, 2.49, 0.98, 1.12, 0.68);
    box(post, grey, 0, h + 1.41, 2.49, 1.06, 0.13, 0.74);
  }
  if (high) {
    taper(p, basalt, 0, h + 1.55, 0, 1.92, 1.92, 2.25, 10);
    for (let j = 0; j < 3; j++) {
      const r = 2.64 - j * 0.78;
      taper(p, '#314574', 0, h + 3.34 + 1.2 * j, 0, r, r - 1.07, 1.66, 10);
      taper(p, copper, 0, h + 2.5 + 1.2 * j, 0, r, r, 0.12, 10);
    }
  }
  const pole = h + (high ? 6.53 : 0.53);
  taper(p, iron, 0, pole + 1.31, 0, 0.093, 0.078, 2.69);
  rock(p, trim, 0, pole + 2.88, 0, 0.19, 0.42, 0.19, true);
  for (let j = 0; j < 6; j++)
    box(
      p,
      j === 1 ? copper : cloth,
      -0.21 - j * 0.4,
      pole + 2.21 - j * 0.05,
      0.2 * sin(j),
      0.48,
      1 - 0.11 * j,
      0.18,
    );
  banner(p, 0, h - 1.77, 2.49, cloth);
}

function hall(p: T.Group, cloth: string) {
  for (const s of sides) {
    turret(group(p, s * 10, 0, 0), cloth, true);
    turret(group(p, s * 24, 0, 0), cloth, false);
    box(p, basalt, s * 16.8, 2.68, 0, 12, 5.4, 2.41);
    for (const y of [0.55, 4.77]) box(p, slate, s * 17, y, 0, 12, 0.38, 2.89);
    for (let j = 0; j < 5; j++) {
      const x = s * (12.57 + j * 2.12);
      box(p, iron, x, 3.14, 1.27, 0.61, 1.56, 0.23);
      box(p, '!#ffbc63', x, 3.14, 1.39, 0.25, 1.36, 0.08);
      box(p, grey, x, 2.28, 1.39, 0.84, 0.19, 0.48);
    }
    for (let i = 0; i < 8; i++) box(p, slate, s * (11.4 + i * 1.45), 5.72, 0, 0.74, 0.81, 2.46);
  }
  box(p, slate, 0, 4.93, 0, 17.8, 9.91, 6);
  box(p, grey, 0, 9.93, 0, 18.06, 0.45, 6.6);
  for (let row = 0; row < 3; row++) {
    const roof = group(p, 0, 11.1 + row * 1.54);
    const r = 5.76 - row * 1.58;
    roof.scale.x = 2.48;
    taper(roof, '#26365f', 0, 0, 0, r, r - 2.27, 2.07, 4).rotation.y = PI / 4;
    taper(roof, copper, 0, -1, 0, r, r, 0.14, 4).rotation.y = PI / 4;
  }
  for (const side of sides) {
    box(p, basalt, side * 4.15, 4.97, 3.07, 1.22, 10, 1.36);
    banner(p, side * 4.15, 6.78, 3.84, cloth);
    const bowl = group(p, side * 4.15, 1.57, 4.18);
    taper(bowl, basalt, 0, -0.83, 0, 0.63, 0.42, 1.64);
    taper(bowl, copper, 0, 0, 0, 0.47, 0.89, 0.62);
    taper(bowl, trim, 0, 0.28, 0, 0.91, 0.91, 0.18);
    rock(bowl, '!#ff8b38', 0, 0.79, 0, 0.57, 1.21, 0.58, true);
    rock(bowl, '!#fff391', 0, 0.63, 0.31, 0.35, 0.92, 0.37, true);
    glow(bowl, '#ff712a', 0, 0.87, 0.45, 5.3, 0.81);
    for (const offset of [1.64, 5.46, 6.58, 7.7]) {
      const y = offset < 2 ? 8.34 : 6.15;
      box(p, basalt, side * offset, y, 3.08, 0.92, 2.96, 0.38);
      box(p, '!#ffbe61', side * offset, y, 3.28, 0.49, 2.49, 0.09);
      box(p, copper, side * offset, y, 3.39, 0.6, 0.14, 0.1);
    }
  }
  for (let i = 0; i < 5; i++)
    box(p, i % 2 ? slate : grey, 0, 0.1 + 0.18 * i, 4.72 - i * 0.32, 7.33 - i * 0.24, 0.21, 0.42);
  box(p, iron, 0, 3.64, 3.17, 5.5, 6.58, 0.34);
  for (let i = -5; i <= 5; i++) {
    const stone = group(p, 0, 4.36, 3.44);
    stone.rotation.z = (i * PI) / 11;
    box(stone, i % 2 ? basalt : grey, 0, 2.77, 0, 0.75, 0.66, 0.61);
  }
  for (let i = -4; i <= 4; i++)
    box(p, i % 2 ? beam : oak, i * 0.5, 3.19, 3.46, 0.47, 4.47 + 0.54 * cos((i * PI) / 8), 0.25);
  for (const y of [1.76, 4.56]) box(p, iron, 0, y, 3.61, 4.4, 0.26, 0.12);
  for (const s of sides) rock(p, trim, s * 0.53, 3, 3.76, 0.16, 0.39, 0.12, true);
  rock(p, trim, 0, 6.41, 3.7, 0.63, 1.08, 0.5, true);
  bake(p);
}

function court(parent: T.Group, cloth: string) {
  const floor = group(parent);
  const mosaic = group(floor, 0, -0.07, -14.84);
  taper(mosaic, basalt, 0, 0, 0, 5.14, 5.14, 0.04, 24);
  taper(mosaic, copper, 0, 0.016, 0, 4.64, 4.64, 0.033, 24);
  taper(mosaic, slate, 0, 0.035, 0, 4.51, 4.51, 0.024, 24);
  for (let i = 0; i < 24; i++) {
    const stone = group(mosaic);
    stone.rotation.y = (i * PI) / 12;
    box(stone, i % 3 ? grey : copper, 0, 0.028, 4.89, 1.16, 0.026, 0.37);
    if (i % 3 === 0)
      rock(stone, i % 6 ? '#b59863' : trim, 0, 0.054, 2.43, 0.49, 0.02, i % 6 ? 1.06 : 1.64, true);
  }
  taper(mosaic, cloth, 0, 0.05, 0, 1.26, 1.26, 0.023, 8);
  rock(mosaic, trim, 0, 0.068, 0, 0.57, 0.018, 0.92, true);
  const rand = randomSequence(3227);
  for (const x of [-18, 0, 18]) {
    for (let i = 0; i < 85; i++) {
      const z = rand() * 32 - 17;
      if (!x && z < -9) continue;
      const side = i % 2 ? 1 : -1;
      const color = z < 3 ? '#78808b' : '#9d906d';
      const paving = box(
        floor,
        color,
        x + side * (1.57 + rand() * 0.74),
        -0.082,
        z,
        0.19 + rand() * 0.55,
        0.06,
        0.19 + rand() * 0.5,
      );
      paving.rotation.y = rand() * 0.47 - 0.24;
    }
  }
  bake(floor);
}

export function reveal(piece: T.Group) {
  bake(piece);
  const materials: T.Material[] = [];
  piece.traverse((node) => {
    if (node instanceof T.Mesh) {
      // The baked material is otherwise shared with every minion and structure.
      node.material = node.material.clone();
      materials.push(node.material);
    }
  });
  let faint = false;
  return (blocked: boolean) => {
    if (faint === blocked) return;
    faint = blocked;
    for (const material of materials) {
      material.transparent = faint;
      material.depthWrite = !faint;
      material.opacity = faint ? 0.14 : 1;
      material.needsUpdate = true;
    }
  };
}

function parapet(p: T.Group, width: number) {
  box(p, basalt, 0, 2.76, 0, width, 5.63, 2.59);
  for (const y of [0.41, 4.89, 5.52]) box(p, grey, 0, y, 0, width, 0.31, 2.91);
  const count = Math.round(width / 1.45);
  for (let i = 0; i < count; i++) {
    const x = width * ((i + 0.5) / count - 0.5);
    box(p, slate, x, 6.06, 0, 0.77, 0.86, 2.78);
    for (let row = 0; row < 5; row++) {
      const c = (i + row) % 3 === 1 ? '#56617c' : '#505b74';
      box(p, c, x, 1.05 + row * 0.79, 1.31, width / count - 0.03, 0.77, 0.16);
    }
  }
}

function weakWall(p: T.Group, number: number) {
  const wall = group(p);
  parapet(wall, 8);
  for (const side of sides) {
    box(wall, grey, 2.8 * side, 2.49, 1.46, 0.58, 4.95, 0.43);
    for (const y of [0.5, 3.8]) box(wall, basalt, 2.8 * side, y, 1.46, 0.79, 0.43, 0.7);
  }
  const target = group(wall, 0, 2.9, 1.62);
  for (const [r, z, c] of [
    [1.82, 0, iron],
    [1.56, 0.16, trim],
    [1.37, 0.29, '#b13025'],
  ] as const)
    taper(target, c, 0, 0, z, r, r, 0.21, 8).rotation.x = PI / 2;
  for (let i = 0; i <= number; i++)
    box(target, '!#ffedb9', (i - number / 2) * 0.52, 0, 0.43, 0.23, 1.49, 0.13);
  bake(wall);
  const broken = group(p);
  const rand = randomSequence(2536 + number);
  const rubble = Array.from({ length: 19 }, (_, i) => {
    const side = i % 2 ? -1 : 1;
    const kind = group(broken);
    const s = 0.31 + rand() * 0.44;
    if (i % 3 === 0) box(kind, basalt, 0, 0, 0, s * 2.2, s * 1.4, s * 1.42);
    else rock(kind, i % 2 ? grey : slate, 0, 0, 0, s, s * 0.77, s);
    kind.rotation.y = rand() * PI;
    bake(kind);
    return {
      kind,
      start: new T.Vector3((rand() - 0.5) * 6.8, 2 + rand() * 3.81, rand()),
      end: new T.Vector3(side * (3.51 + rand() * 0.77), 0.24 + rand() * 0.32, rand() * 5.72 - 2.86),
      peak: 0.42 + rand() * 2.1,
    };
  });
  const puff = glow(p, '#ff7430', 0, 2.3, 1.7, 11);
  let wasOpen: boolean | undefined;
  let start = -Infinity;
  return (time: number, open: boolean) => {
    if (open && wasOpen === false) {
      if (time > 0) start = time;
      sound.cue('impact', 0.78, (number - 1) * 0.46, -9);
    }
    wasOpen = open;
    wall.visible = !open;
    broken.visible = open;
    const t = time > 0 ? time - start : Infinity;
    puff.visible = open && t < 0.36;
    if (puff.visible) puff.material.opacity = 0.96 - t * 2.6;
    if (open)
      for (const { kind, start, end, peak } of rubble) {
        const u = Math.min(1, t / (0.39 + 0.15 * peak));
        kind.position.lerpVectors(start, end, u);
        kind.position.y += 4 * peak * u * (1 - u);
        kind.rotation.x = u * peak * 3;
      }
  };
}

export function kromFortress(parent: T.Group, captured = false) {
  const cloth = captured ? '#127577' : '#992039';
  hall(group(parent, 0, 0, -30.4), cloth);
  court(parent, cloth);
  const towers = [-28, -9, 9, 28].map((x) => {
    const p = group(parent, x);
    const high = Math.abs(x) > 20;
    turret(p, cloth, high);
    return { x, high, fade: reveal(p) };
  });
  const sections = [-25, -12, -6.5, 6.5, 12, 25].map((x) => {
    const width = Math.abs(x) === 25 ? 6 : Math.abs(x) === 12 ? 4 : 5;
    const p = group(parent, x);
    parapet(p, width);
    return { x, fade: reveal(p) };
  });
  const gates = [-18, 0, 18].map((x, i) => weakWall(group(parent, x), i));
  return (time: number, breached: readonly number[], px = Infinity, pz = Infinity) => {
    for (const { x, high, fade } of towers)
      fade(Math.abs(px - x) < 3.52 && pz < 1 && pz > (high ? -17 : -10));
    for (const { x, fade } of sections) fade(Math.abs(px - x) < 3.36 && pz < 1 && pz > -7);
    gates.forEach((animate, i) => animate(time, breached.includes(i)));
  };
}

export function siegeEngine(parent: T.Group) {
  const frame = group(parent);
  const arm = group(parent, 0, 1.46);
  const pallet = group(frame, 3.12, 0, 0.52);
  pallet.rotation.y = 0.16;
  for (const side of sides) {
    box(pallet, oak, side * 0.99, 0.18, 0, 0.16, 0.34, 2.12);
    box(pallet, beam, 0, 0.21, side * 0.99, 1.89, 0.39, 0.16);
    for (const end of sides) rock(pallet, '#44445a', 0.47 * side, 0.39, 0.47 * end, 0.56, 0.54, 0.56);
  }
  rock(pallet, '#594d54', 0, 1.04, 0, 0.54, 0.58, 0.57);
  const pennant = group(frame, -3.32, 0, -1.05);
  taper(pennant, oak, 0, 1.64, 0, 0.095, 0.077, 3.47);
  rock(pennant, trim, 0, 3.57, 0, 0.15, 0.39, 0.15, true);
  banner(pennant, 0, 2.37, 0.11, '#12636b');
  pennant.scale.setScalar(0.8);
  for (const s of sides) {
    box(frame, oak, s * 0.97, 0.71, 0, 0.35, 0.32, 4.37);
    for (const n of sides) {
      const z = n * 1.4;
      rod(frame, beam, [s * 0.95, 0.82, n * 1.3], [s * 0.95, 1.61, 0], 0.163);
      const wheel = group(frame, s * 1.31, 0.66, z);
      taper(wheel, iron, 0, 0, 0, 0.69, 0.69, 0.3, 12).rotation.z = PI / 2;
      taper(wheel, oak, 0.12 * s, 0, 0, 0.54, 0.54, 0.18, 12).rotation.z = PI / 2;
      for (let i = 0; i < 5; i++) {
        const spoke = group(wheel);
        spoke.rotation.x = (i * PI) / 5;
        box(spoke, copper, 0.23 * s, 0, 0, 0.11, 1.07, 0.13);
      }
      taper(wheel, trim, 0.29 * s, 0, 0, 0.21, 0.19, 0.23).rotation.z = PI / 2;
    }
    rod(frame, oak, [-1.1, 0.65, 1.34 * s], [1.1, 0.65, 1.34 * s], 0.17);
    box(frame, beam, s * 0.93, 1.25, 0, 0.46, 1.35, 0.46);
    for (const h of [1.39, 1.78]) box(frame, iron, s * 0.93, h, 0, 0.51, 0.12, 0.5);
  }
  rod(frame, iron, [-1.49, 1.46, 0], [1.49, 1.46, 0], 0.21);
  for (const x of [-0.66, 0.66])
    for (let i = 0; i < 6; i++)
      taper(frame, '#e2af6f', x + (i - 2.5) * 0.09, 1.46, 0, 0.27, 0.27, 0.077).rotation.z = PI / 2;
  box(arm, beam, 0, 0, 0.65, 0.34, 0.32, 3.33);
  for (const z of [-0.77, 0.28, 1.58]) box(arm, iron, 0, 0, z, 0.41, 0.37, 0.16);
  taper(arm, iron, 0, 0.06, 2.17, 0.33, 0.66, 0.32, 10);
  taper(arm, copper, 0, 0.23, 2.17, 0.69, 0.69, 0.12, 10);
  box(arm, iron, 0, 0, -1.02, 0.76, 0.78, 0.62);
  box(arm, trim, 0, 0, -1.02, 0.18, 0.83, 0.68);
  const stone = group(parent);
  rock(stone, '#373649', 0, 0, 0, 0.53, 0.54, 0.53);
  rock(stone, '#66504d', 0.15, 0.18, 0.1, 0.37, 0.39, 0.41);
  const trail = glow(stone, '#ff9539', 0, 0, 0.24, 2.64);
  bake(frame);
  bake(arm);
  bake(stone);
  let previous: boolean | undefined;
  let start = -Infinity;
  return (time: number, fired: boolean, target: T.Vector3) => {
    if (fired && previous === false && time > 0) {
      start = time;
      sound.cue('draw', 0.72, 0, -9);
    }
    previous = fired;
    const elapsed = !fired ? 0 : time > 0 ? Math.min(catapultImpact, time - start) : catapultImpact;
    const pose = catapultPose(elapsed, target);
    arm.rotation.x = pose.angle;
    stone.visible = !pose.hit;
    trail.visible = pose.flying;
    stone.position.copy(pose.position);
    stone.rotation.x = -7.3 * elapsed;
  };
}
