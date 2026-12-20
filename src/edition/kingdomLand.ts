import * as T from 'three';
import { distance, obstacles, places, region, type Point } from '../core/kingdom';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { randomSequence } from './scenery';
import { drawGround, seaLevel } from './kingdomGround';
import { groundHeight } from './kingdomHeight';
import { landmarks } from '../core/landmarks';
import { buildLandmark } from './kingdomLandmarks';
import { kingdomVerge } from './kingdomVerge';
import { kingdomStream } from './kingdomStream';
import { kingdomWildlife } from './kingdomWildlife';
import { kingdomNature } from './kingdomNature';
import {
  fortress,
  homestead,
  pavilion,
  lighthouse,
  questSite,
  ferryLanding,
  mechanicStall,
} from './kingdomBuildings';

type Animate = (time: number, liberated: boolean) => void;
type Cover = (typeof obstacles)[number];
type Random = () => number;

function fir(p: T.Group, x: number, z: number, height: number, winter: boolean, dark: boolean) {
  const scale = height / 4.5;
  const tree = group(p, x, 0, z);
  tree.scale.setScalar(scale);
  taper(tree, '#51282b', 0, 0.52, 0, 0.19, 0.11, 1.14, 6);
  const branches = winter
    ? ['#21405d', '#20516a', '#4392a1']
    : dark
      ? ['#0c3737', '#16524a', '#247459']
      : ['#22483b', '#407548', '#689442'];
  for (let i = 0; i < 3; i++) {
    const layer = group(tree, 0, 1.73 + i * 0.89, 0);
    layer.rotation.y = i * 1.72;
    const r = 1.31 - i * 0.27;
    taper(layer, branches[i], 0, 0, 0, r, 0, 2.13, 7);
    if (winter) taper(layer, i === 2 ? '#e4faff' : '#b2d8e6', 0, 0.32, 0, r * 0.82, 0, 1.59, 7);
  }
}

function thicket(parent: T.Group, r: number, random: Random, winter: boolean) {
  parent.rotation.y = (random() - 0.5) * 2.1;
  const h = 2.06 + r + random() * 0.8;
  const copper = !winter && random() < 0.37;
  if (copper) {
    const autumn = random() < 0.69;
    taper(parent, '#5d3136', 0, h * 0.26, 0, 0.42, 0.19, h * 0.55, 7);
    for (let i = -1; i <= 1; i++) {
      const dx = i * r * 0.35;
      rod(parent, '#5d3136', [0, h * 0.29, 0], [dx, h * 0.59, -0.43], 0.13);
      rock(
        parent,
        i === 0 ? (autumn ? '#d48828' : '#a24e50') : autumn ? '#a94324' : '#723141',
        dx,
        h * ((i ? 0.49 : 0.63) + 0.15 * random()),
        -0.31,
        r * 0.52,
        h * 0.24,
        r * 0.55,
      );
    }
    rock(parent, autumn ? '#eab52d' : '#ce4944', -r * 0.11, h * 0.75, -0.18, r * 0.37, h * 0.27, r * 0.4);
  } else fir(parent, 0, -0.79, h, winter, true);
  for (const s of [-1, 1]) {
    if (!copper || s === 1)
      fir(
        parent,
        s * r * 0.64,
        0.1 + r * random() * 0.16,
        h * (0.35 + random() * 0.44),
        winter,
        random() < 0.5,
      );
    if (r > 2.55 && random() < 0.8)
      fir(parent, s * r * 0.45, -r * 0.55, h * (0.6 + random() * 0.26), winter, false);
    for (let j = 0; j < 3; j++) {
      rock(
        parent,
        winter ? '#aacee5' : j === 1 ? '#437844' : '#264f3d',
        s * (r * 0.46 + j * 0.29),
        0.17,
        r * 0.53 - j * 0.21,
        0.59,
        0.46 + random() * 0.38,
        0.55,
      );
    }
  }
}

function peaks(parent: T.Group, r: number, random: Random) {
  for (const i of [0, -1, 1]) {
    const h = r * (i ? 1.15 + random() * 0.48 : 2.19);
    const mountain = group(parent, i * r * 0.49, -0.23, r * (i ? 0.16 : -0.28));
    mountain.rotation.y = random() * 1.5;
    mountain.rotation.z = (random() - 0.5) * 0.32;
    const width = r * (i ? 0.6 : 0.84);
    taper(mountain, i ? '#47647d' : '#405775', 0, h * 0.5, 0, width, 0, h, 7);
    const snow = i ? 0.37 : 0.48;
    taper(mountain, '#d8f6ff', 0, h * (1 - snow / 2), 0, width * (snow + 0.035), 0, h * snow, 7);
  }
  for (let i = -2; i < 3; i++) {
    const x = r * i * 0.34;
    const z = r * (0.8 - Math.abs(i) * 0.1);
    if (i % 2) fir(parent, x, z, r * (0.44 + random() * 0.49), true, false);
    else rock(parent, '#7da1b4', x, 0.11, z, r * 0.27, r * 0.23, r * 0.27);
  }
}

function columnCliffs(parent: T.Group, r: number, random: Random, winter: boolean, coast: boolean) {
  parent.rotation.y = (random() - 0.5) * 1.6;
  const wall = winter ? '#436680' : coast ? '#3b4662' : '#422638';
  const cap = winter ? '#d2f3ff' : coast ? '#43807b' : '#74414b';
  const needles = winter && random() < 0.4;
  const boulders = !needles && random() < 0.41;
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i;
    const along = r * Math.sqrt(i / 9) * 0.82,
      x = Math.cos(a) * along,
      z = Math.sin(a) * along;
    const h = (0.43 + r * 0.93) * (1.08 + random() * 0.42 - i * 0.094);
    const radius = r * (0.47 - i * 0.028);
    if (needles) {
      rock(parent, i % 2 ? '#79cbe4' : '#3e94c6', x, h * 0.37, z, radius, h * 0.98, radius, true).rotation.z =
        -x * 0.14;
      continue;
    }
    if (boulders) {
      rock(parent, i % 3 ? wall : cap, x, h * 0.16, z, radius * 1.12, h * 0.47, radius * 1.16);
      continue;
    }
    taper(parent, wall, x, h * 0.5 - 0.12, z, radius, radius * 0.74, h, 6);
    taper(parent, cap, x, h - 0.08, z, radius * 0.764, radius * 0.72, 0.19, 6);
  }
  if (needles) glow(parent, '#8ff5ff', 0, r * 0.91, r * 0.32, r * 2.7, 0.41);
  if (!coast && !needles && !boulders) {
    for (let i = 0; i < 3; i++) {
      const width = r * (0.05 + random() * 0.038);
      const spike = rock(
        parent,
        winter ? '#41dfef' : '#ed6731',
        (i - 1) * r * 0.26,
        r * 0.41,
        r * 0.67,
        width,
        r * (i === 1 ? 0.64 : 0.37),
        width,
        true,
      );
      spike.rotation.z = (1 - i) * 0.36;
    }
    glow(parent, winter ? '#00fffe' : '#ff4612', 0, r * 0.53, r * 0.7, r * 2.7, 0.36);
  }
}

function pool(parent: T.Group, r: number, random: Random, lava: boolean) {
  parent.rotation.y = (random() - 0.5) * 1.4;
  parent.scale.z = 0.56 + random() * 0.39;
  const colors = lava
    ? ['#472536', '!#b53524', '!#ed5a23', '!#ff983a']
    : ['#38382b', '!#2f614e', '!#3c8263', '!#60a570'];
  colors.forEach((c, i) => {
    const span = r * (1 - i * 0.17);
    taper(parent, c, -i * 0.06, 0.02 + i * 0.046, 0, span, span, 0.1, 10);
  });
  for (let i = 0; i < 15; i++) {
    const a = (i * 2 * Math.PI) / 15;
    const x = Math.cos(a) * r * 0.86,
      z = Math.sin(a) * r * 0.86;
    const stone = rock(
      parent,
      lava ? '#4c2b37' : '#314637',
      x,
      0.08,
      z,
      r * 0.21,
      (z < 0 ? 0.42 : 0.18) * r * random() + 0.16,
      r * 0.23,
    );
    stone.rotation.y = a;
  }
  for (let i = 0; i < 9; i++) {
    const a = random() * Math.PI * 2;
    const distance = random() * r * 0.75;
    const width = (0.04 + random() * 0.16) * r;
    rock(
      parent,
      lava ? (i % 2 ? '!#f25c15' : '!#fff287') : i % 2 ? '#638954' : '#427453',
      Math.sin(a) * distance,
      0.224,
      Math.cos(a) * distance,
      width,
      0.069,
      width * 0.51,
      true,
    );
  }
  if (lava) {
    glow(parent, '#ff4400', 0, 0.43, 0, r * 3.48, 0.53);
  } else {
    for (const s of [-1, 1]) {
      const trunk = group(parent, s * r * 0.61, 0, -r * 0.47);
      taper(trunk, '#654143', 0, 1.19, 0, 0.25, 0.084, 2.57, 6).rotation.z = -s * 0.11;
      for (let j = 0; j < 3; j++) {
        const branch = group(trunk);
        branch.rotation.y = j * 2.4;
        rod(branch, '#53393c', [0, 0.87 + j * 0.41, 0], [0.83, 1.25 + j * 0.42, 0], 0.095);
        rod(branch, '#605043', [0.83, 1.25 + j * 0.42, 0], [1.01, 1.89 + j * 0.42, 0], 0.063);
      }
    }
  }
}

function wreck(shore: T.Group, r: number) {
  taper(shore, '#427e89', 0, -0.05, 0, r, r, 0.12, 12);
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i;
    rock(
      shore,
      i % 2 ? '#435274' : '#90b4c7',
      r * 0.83 * Math.cos(a),
      0,
      r * 0.84 * Math.sin(a),
      r * 0.16,
      r * 0.13,
      r * 0.17,
    );
  }
  const p = group(shore);
  p.rotation.y = -0.5;
  p.rotation.z = -0.33;
  const timber = '#57313b';
  const hull = taper(p, timber, 0, 0.47, 0, r * 0.73, r, 1.23, 9);
  hull.scale.z *= 0.48;
  taper(p, '#9b6647', 0, 1.1, 0, r * 0.98, r * 0.99, 0.18, 9).scale.z *= 0.48;
  box(p, timber, 0, 2.65, 0, 0.21, 4.83, 0.21);
  box(p, timber, 0, 3.98, 0, 3.35, 0.18, 0.18);
  for (let i = -2; i <= 2; i++) {
    const h = 1.63 + 0.29 * Math.sin(i * 2.36);
    box(p, i === 0 ? '#8a3543' : '#e5ad7f', i * 0.49, 3.91 - h / 2, 0.27, 0.49, h, 0.13).rotation.x = -0.21;
  }
  taper(p, '#93293c', 0.71, 4.76, 0, 0.39, 0, 1.4, 4).rotation.z = -1.52;
  for (const sign of [-1, 1]) rod(p, timber, [0, 4.09, 0], [sign * r * 0.83, 1.03, 0], 0.034);
}

function feature(p: T.Group, o: Cover, random: Random, animations: Animate[]) {
  const district = region(o),
    r = o.r;
  if (distance(places.broker, o) < 5.5) {
    animations.push(mechanicStall(p));
    return;
  }
  if (distance(places.start, o) < 9 && o.x < places.start.x) {
    animations.push(homestead(p));
    return;
  }
  if (distance(places.king, o) < 6) {
    pavilion(p);
    return;
  }
  if (distance(places.s16, o) < 7) {
    animations.push(lighthouse(p));
    return;
  }
  if (['boss1', 's8', 's12'].some((id) => distance(places[id], o) < 7)) {
    fortress(p, district);
    return;
  }
  const host = Object.keys(places).find((id) => id.startsWith('npc_') && distance(places[id], o) < 5.5);
  if (host) {
    questSite(p, host);
    return;
  }
  if (district === 2 && random() < 0.54) {
    pool(p, r, random, o.x > 145);
  } else if (district === 3 && r > 2.75) {
    peaks(p, r, random);
  } else if (district === 4 && r > 2.51 && Math.min(o.x, o.z) < 10) {
    wreck(p, r);
  } else if (district === 2 || (district === 4 && random() < 0.8) || (district === 3 && random() < 0.49)) {
    columnCliffs(p, r, random, district === 3, district === 4);
  } else {
    thicket(p, r, random, district === 3);
  }
}

function occlusion(p: T.Group, o: Cover) {
  // All baked pieces normally share materials. A tree between the camera and the
  // traveller must fade independently without also affecting the traveller.
  const meshes: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  const sprites: T.Sprite[] = [];
  p.traverse((node) => {
    if (node instanceof T.Sprite) sprites.push(node);
    if (node instanceof T.Mesh) meshes.push(node);
  });
  const height = Math.max(
    0,
    ...meshes
      .filter((m) => m.parent === p)
      .map((m) => {
        m.geometry.computeBoundingBox();
        return m.geometry.boundingBox!.max.y;
      }),
  );
  const materials = meshes.map((m) => m.material);
  let dim = false;
  return (focus: Point, focusY: number, slope: number) => {
    const behind = o.z - focus.z;
    const blocked =
      behind > 0 &&
      Math.abs(focus.x - o.x) < o.r * 0.98 &&
      behind * slope < p.position.y - focusY + height + 0.6;
    if (dim === blocked) return;
    dim = blocked;
    meshes.forEach((mesh, i) => {
      if (dim) {
        mesh.material = materials[i].clone();
        mesh.material.transparent = true;
        mesh.material.depthWrite = false;
        mesh.material.opacity = 0.11;
      } else {
        mesh.material.dispose();
        mesh.material = materials[i];
      }
    });
    for (const sprite of sprites) sprite.visible = !dim;
  };
}

function floaters(parent: T.Group) {
  const random = randomSequence(32177);
  // Diamonds projected onto two fixed planes, for snow, sparks and breaking waves.
  function field(air: boolean) {
    const positions: number[] = [],
      colors: number[] = [];
    for (let i = 0; i < (air ? 1230 : 2450); i++) {
      const x = random() * 256 - 28,
        z = random() * 210 - 25;
      if (air !== (x > -3 && z > -3 && x < 203 && z < 163)) continue;
      const winter = x >= 100 && z < 80;
      const r = winter ? 0.057 : 0.044;
      const w = air ? r : random() * 1.14 + 0.31,
        h = air ? r * 2.02 : 0.085;
      const y = air ? groundHeight(x, z) + 0.45 + random() * 4 : seaLevel + 0.06;
      const tip = air ? y + h : y,
        far = air ? z : z - h;
      const tint = new T.Color(
        air
          ? winter
            ? 0xf3ffff
            : x >= 100
              ? 0xff9b3b
              : z < 80
                ? 0x99e7ff
                : 0xfff69e
          : i % 3
            ? 0x3988a3
            : 0x72c9d0,
      );
      positions.push(
        x - w,
        y,
        z,
        x,
        tip,
        far,
        x + w,
        y,
        z,
        x - w,
        y,
        z,
        x,
        2 * y - tip,
        2 * z - far,
        x + w,
        y,
        z,
      );
      for (let j = 0; j < 6; j++) colors.push(tint.r, tint.g, tint.b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    parent.add(mesh);
    return mesh;
  }
  const sky = field(true),
    foam = field(false);
  return (t: number) => {
    sky.position.set(1.11 * Math.sin(0.54 * t), 0.24 * Math.sin(t * 0.73), 0.43 * Math.sin(t * 0.46));
    foam.position.set(0.49 * Math.sin(0.89 * t), 0.03 * Math.sin(t), 0.15 * Math.cos(t * 0.67));
  };
}

export function kingdomLand(parent: T.Group) {
  drawGround(parent);
  kingdomNature(parent);
  kingdomVerge(parent);
  const random = randomSequence(7463191);
  const dock = group(parent, places.npc_side2.x, 0, places.npc_side2.z);
  const animations: Animate[] = [floaters(parent), ferryLanding(dock, seaLevel), kingdomStream(parent)];
  const wildlife = kingdomWildlife(parent);
  const cover = obstacles.map((o) => {
    const p = group(parent, o.x, groundHeight(o.x, o.z), o.z);
    const site = landmarks.find(({ point }) => point === o);
    if (site) {
      const tick = buildLandmark(p, site.id, o.r);
      if (tick) animations.push(tick);
    } else feature(p, o, random, animations);
    bake(p);
    return occlusion(p, o);
  });
  return (time: number, focus: Point, liberated: boolean, tilt: number) => {
    wildlife(time, focus);
    animations.forEach((tick) => tick(time, liberated));
    const focusY = groundHeight(focus.x, focus.z);
    const slope = Math.tan(tilt);
    cover.forEach((reveal) => reveal(focus, focusY, slope));
  };
}
