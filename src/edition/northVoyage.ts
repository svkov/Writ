import * as T from 'three';
import { getEquipmentVisual } from '../core/equipment';
import { roster } from '../core/roster';
import { Actor } from './actors';
import { daylight } from './daylight';
import { bake, box, dispose, glow, group, rock, rod, taper } from './geometry';
import { lighthouse } from './kingdomBuildings';
import { traveler } from './kingdomPeople';
import { dust, pine, randomSequence, shadow } from './scenery';

const { sin, cos, PI } = Math;
const brass = '#efaf50',
  oak = '#70372b',
  cream = '#fff0bd',
  ink = '#16345a';
const deckY = 1.65;
const ribs = [
  [-7.95, 0, 1.0],
  [-6.91, 1.94, 0.43],
  [-4.6, 2.71, 0.09],
  [-2.4, 2.95, 0],
  [1.2, 2.94, 0],
  [4.1, 2.5, 0.15],
  [6.5, 1.52, 0.47],
  [8.52, 0, 1.34],
] as const;

function squareSail(mast: T.Group) {
  const cloth = new T.BufferGeometry();
  const position: number[] = [],
    color: number[] = [];
  function seam(i: number, j: number) {
    const height = 0.7 * j;
    return [
      i * (0.69 - 0.025 * height),
      7.87 + height + 0.003 * i * i,
      0.13 + 0.72 * (1 - (j / 3.5) ** 2) + 0.018 * sin(2 * i),
    ];
  }
  for (let i = -5; i <= 5; i++) {
    const tint = new T.Color(Math.abs(i) === 5 ? ink : Math.abs(i) === 4 ? cream : '#1c808a');
    for (let j = -3; j <= 3; j++) {
      const a = seam(i - 0.5, j - 0.5),
        b = seam(i + 0.5, j - 0.5);
      const c = seam(i + 0.5, j + 0.5),
        d = seam(i - 0.5, j + 0.5);
      position.push(...a, ...b, ...c, ...c, ...d, ...a);
      for (let v = 0; v < 6; v++) color.push(tint.r, tint.g, tint.b);
    }
  }
  cloth.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  cloth.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  cloth.computeVertexNormals();
  mast.add(
    new T.Mesh(
      cloth,
      new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
    ),
  );
}

export function longboat(ship: T.Group) {
  const fixtures = group(ship);
  const wood = ['#572e35', '#7b3b32', '#b05731', ink, '#134468', '#96472f'];
  const hull = new T.BufferGeometry();
  const positions: number[] = [],
    colors: number[] = [];
  const plank = (i: number, x: number, w: number, h: number, side: number) => [
    x,
    deckY + h + 0.31 - (wood.length - i) * 0.52,
    side * w * (1 - 0.015 * (wood.length - i) ** 2),
  ];
  for (let j = 1; j < ribs.length; j++) {
    const [x0, w0, h0] = ribs[j - 1],
      [x, w, h] = ribs[j];
    for (const s of [-1, 1]) {
      for (let i = 0; i < wood.length; i++) {
        const a = plank(i, x0, w0, h0, s),
          b = plank(i, x, w, h, s);
        const c = plank(i + 1, x, w, h, s),
          d = plank(i + 1, x0, w0, h0, s);
        const tint = new T.Color(wood[i]);
        positions.push(...a, ...b, ...c, ...c, ...d, ...a);
        for (let v = 0; v < 6; v++) colors.push(tint.r, tint.g, tint.b);
      }
      for (const i of [3, 5, 6]) {
        rod(
          fixtures,
          i === 6 ? '#ffbd61' : brass,
          plank(i, x0, w0, h0, s),
          plank(i, x, w, h, s),
          i === 6 ? 0.112 : 0.05,
        );
      }
      rod(fixtures, oak, plank(2, x, w, h, s), plank(6, x, w, h, s), 0.09);
      rock(fixtures, brass, x, deckY + h + 0.45, w * s, 0.13, 0.17, 0.13, true);
    }
    const count = Math.ceil((x - x0) / 0.43);
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const beam = w0 + t * (w - w0);
      box(
        fixtures,
        k % 2 ? '#a95934' : '#c07542',
        x0 + t * (x - x0),
        deckY - 0.09,
        0,
        (x - x0) / count,
        0.18,
        Math.max(0.03, beam * 1.96 - Math.abs(w - w0) / count - 0.36 * (h0 + t * (h - h0))),
      );
    }
  }
  hull.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  hull.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  hull.computeVertexNormals();
  ship.add(
    new T.Mesh(
      hull,
      new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
    ),
  );
  for (const s of [-1, 1]) {
    const prow = group(fixtures, 8.19 * s, 2.5, 0);
    rod(prow, oak, [s * -0.91, -2.95, 0], [s * 0.39, 1.42, 0], 0.21);
    rod(prow, brass, [s * -0.69, -2.6, 0], [s * 0.62, 1.77, 0], 0.105);
    rock(prow, brass, s * 0.57, 1.68, 0, 0.44, 0.69, 0.44, true);
    rock(prow, '!#70ffe6', s * 0.57, 1.72, 0.22, 0.2, 0.4, 0.26, true);
    glow(prow, '#57ffdc', s * 0.57, 1.72, 0.37, 1.6, 0.52);
    for (const [x, width, slope] of [
      [-3.6, 2.73, 0.1],
      [-0.52, 2.87, 0],
      [2.56, 2.65, -0.15],
    ]) {
      const buckler = group(fixtures, x, 1.19, s * width);
      buckler.rotation.set(PI / 2 + 0.24 * s, -s * slope, 0, 'YXZ');
      rod(fixtures, oak, [x, 1.25, s * (width - 0.2)], [x, 2, s * (width + 0.12)], 0.09);
      for (const [r, z, tint] of [
        [0.59, 0, brass],
        [0.51, 0.07, '#b43824'],
        [0.34, 0.14, ink],
      ] as const)
        taper(buckler, tint, 0, z * s, 0, r, r, 0.12, 10);
      rock(buckler, brass, 0, 0.24 * s, 0, 0.23, 0.19, 0.23, true);
    }
  }
  const mast = group(fixtures, -2.56, 0, -0.84);
  taper(mast, oak, 0, 6.46, 0, 0.185, 0.108, 10.1);
  for (const y of [2.41, 5.02, 10.41, 11.5]) taper(mast, brass, 0, y, 0, 0.2, 0.21, 0.13);
  for (const s of [-1, 1]) {
    rod(mast, '#5e342a', [0, 10.38, 0], [s * 4.27, 10.38, 0], 0.095);
    rod(mast, '#e2bb79', [0, 11.18, 0], [s * 4.18, 10.38, 0], 0.034);
    rod(mast, '#e2bb79', [s * 3.8, 10.38, 0], [s * 4.55, 5.39, 0.26], 0.034);
    rod(mast, '#d7a665', [0, 11.28, 0], [s * 8 + 1.4, 2.25, -0.5], 0.037);
  }
  squareSail(mast);
  for (let i = 0; i < 8; i++) {
    const ray = group(mast, 0, 7.86, 0.96);
    ray.rotation.z = (i * PI) / 4;
    rock(ray, i % 2 ? '#ffc155' : cream, 0, i % 2 ? 0.81 : 0.97, 0, 0.21, i % 2 ? 0.45 : 0.89, 0.085, true);
  }
  rock(mast, ink, 0, 7.86, 1.05, 0.67, 0.67, 0.08, true);
  rock(mast, brass, 0, 7.86, 1.12, 0.41, 0.41, 0.08, true);
  bake(fixtures);
  const flag = group(ship, -2.56, 11.08, -0.84);
  const folds = Array.from({ length: 10 }, (_, i) => {
    const stripe = group(flag, -0.32 * i, 0, 0);
    box(stripe, i === 2 ? brass : '#e53929', -0.16, 0, 0, 0.35, 0.8 - 0.065 * i, 0.08);
    bake(stripe);
    return stripe;
  });
  return (time: number) => {
    folds.forEach((s, i) => {
      s.position.z = sin(7 * time - i * 0.7) * (i / 9) * 0.25;
      s.position.y = cos(5 * time - i * 0.36) * 0.13;
    });
  };
}

function sea(parent: T.Group) {
  const water = new T.PlaneGeometry(104, 96, 99, 89).rotateX(-PI / 2).translate(0, 0, -7);
  const v = water.getAttribute('position');
  const paint = new T.Color(),
    shallows = new T.Color(0x18888e),
    colors = new Float32Array(v.count * 3);
  const wave = (x: number, z: number, t: number) =>
    sin(x * 0.66 - z * 0.62 + 2.2 * t) * 0.16 + cos(z * 1.3 + 0.37 * x + 1.9 * t) * 0.095;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = v.getZ(i);
    const depth = 0.51 + 0.31 * sin(x * 0.19 + z * 0.23) + 0.17 * cos(z * 0.76 - x * 0.09);
    paint
      .setHex(0x0d4268)
      .lerp(shallows, depth)
      .toArray(colors, i * 3);
  }
  water.setAttribute('color', new T.BufferAttribute(colors, 3));
  if (v instanceof T.BufferAttribute) v.setUsage(T.DynamicDrawUsage);
  parent.add(new T.Mesh(water, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })));
  const random = randomSequence(384);
  const foam = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshStandardMaterial({ color: '#b5ffee' }),
    406,
  );
  const bits = Array.from({ length: foam.count }, (_, i) => ({
    side: i % 2 ? 1 : -1,
    wake: i < 200,
    x: random() * 40,
    z: random() * 25 - 13,
    w: random() * 0.65 + 0.25,
  }));
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage);
  foam.frustumCulled = false;
  parent.add(foam);
  const point = new T.Object3D();
  return (time: number) => {
    for (let i = 0; i < v.count; i++) v.setY(i, wave(v.getX(i), v.getZ(i), time));
    v.needsUpdate = true;
    bits.forEach((b, i) => {
      const d = (b.x + time * (b.wake ? 5.2 : 3.6)) % (b.wake ? 25 : 40);
      const x = (b.wake ? 8.6 : 20) - d;
      const z = b.wake ? b.side * (2.65 * (1 - Math.exp(-d * 0.42)) + d * 0.12 + b.z * 0.062) : b.z;
      point.position.set(x, wave(x, z, time) + (b.wake ? 0.08 : 0), z);
      const k = b.wake ? 1 - d / 31 : 0.39;
      point.rotation.y = b.wake ? b.side * (0.13 + 0.61 * Math.exp(-d * 0.36)) : 0;
      point.scale.set(b.w * k * 1.04, 0.095 * k, 0.139 * k);
      point.updateMatrix();
      foam.setMatrixAt(i, point.matrix);
    });
    foam.instanceMatrix.needsUpdate = true;
  };
}

function shore(scene: T.Scene) {
  const shore = group(scene);
  const random = randomSequence(217);
  for (let i = 0; i < 22; i++) {
    const x = (i - 7) * 5 + random() * 3;
    const z = -31 - random() * 16;
    const peak = group(shore, x, -0.21, z);
    peak.rotation.z = (random() - 0.5) * 0.35;
    const h = random() * 11 + 3;
    taper(peak, '#455679', 0, h / 2, 0, h * 0.63, 0, h, 6);
    taper(peak, '#c6e1ef', 0, h * 0.84, 0, h * 0.22, 0, h * 0.36, 6);
  }
  const island = group(shore, -19.3, 0, -16.8);
  island.scale.setScalar(0.76);
  for (let i = 0; i < 17; i++) {
    const x = (random() - 0.5) * 13,
      z = (random() - 0.5) * 8;
    rock(island, i % 2 ? '#414961' : '#567680', x, -0.94, z, 2.57, 2.8, 2);
    if (Math.abs(x) > 2.7 && i % 2) pine(island, x, 1, z, 3.82, '#234a49', '#4b8279');
  }
  const beacon = lighthouse(group(island, 0, 1.37, 0));
  bake(shore);
  return (t: number) => {
    shore.position.x = -2.7 * t + 6.4 * Math.max(0, 1 - innerWidth / innerHeight);
    beacon(t, true);
  };
}

export function voyage(party: string[]) {
  const scene = new T.Scene();
  const fog = new T.Fog('#92b7cd', 27, 82);
  scene.fog = fog;
  const stars = dust(scene, 2400, 620, 185, '#e2e8ff');
  stars.scale.set(0.054, 0.054, 0.054);
  stars.position.set(0, 13, -17);
  const range = group(scene);
  rock(range, '!#5d6e87', 0, -3, -50, 86, 4, 5);
  bake(range);
  const lighting = daylight(scene, { range, stars });
  const coast = shore(scene);
  const swell = sea(group(scene));
  const ship = group(scene);
  const flag = longboat(ship);
  const yan = group(ship, 4.76, deckY, 0.36);
  const gesture = traveler(yan, 'player', 'stage');
  const crew = party.slice(0, 6).map((id, i) => {
    const x = [-5.1, -2.05, 1.04, -3.64, -0.52, 2.54][i];
    const base = group(ship, x, deckY, i < 3 ? 1.05 : -1.13);
    base.rotation.y = 0.64 + i * 0.085;
    const actor = new Actor(id, false, getEquipmentVisual(roster.getState(id)?.equipment));
    actor.root.scale.setScalar(0.022);
    base.add(actor.root);
    shadow(base, 0.77).position.y = 0.016;
    return actor;
  });
  const eye = new T.PerspectiveCamera(42, 1, 0.1, 128);
  function draw(renderer: T.WebGLRenderer, t: number) {
    const dolly = T.MathUtils.smootherstep(t, 0.1, 11.3);
    const angle = 0.21 + 0.53 * dolly;
    const aspect = innerWidth / innerHeight;
    const range = Math.max(20.6 - 5.4 * dolly, (26.5 - 8 * dolly) / aspect);
    fog.near = Math.max(27, range + 6.4);
    fog.far = fog.near + 55;
    eye.far = fog.far + 46;
    eye.aspect = aspect;
    eye.position.set(range * sin(angle), 4.5 + range * (0.25 + 0.078 * dolly), range * cos(angle));
    eye.lookAt(1.41 * dolly, 4.05 - dolly * 0.96, 0);
    eye.updateProjectionMatrix();
    coast(t);
    swell(t);
    flag(t);
    ship.position.y = 0.14 * sin(1.71 * t);
    ship.rotation.set(sin(1.6 * t) * 0.041, 0.08 * cos(0.37 * t), 0.035 * cos(t * 1.55));
    yan.rotation.y = 0.84 + 0.18 * cos(t * 0.84);
    gesture(t, 0, { reach: T.MathUtils.smoothstep(t, 5.9, 7.3) * T.MathUtils.smoothstep(11 - t, 0, 1) });
    crew.forEach((actor, i) => actor.animate(t + i * 0.37, null, 0, false));
    lighting(renderer.domElement);
    renderer.render(scene, eye);
  }
  return {
    draw,
    destroy() {
      scene.traverse((node) => {
        if (node instanceof T.InstancedMesh) node.dispose();
      });
      dispose(scene);
    },
  };
}
