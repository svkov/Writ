import * as T from 'three';
import { glow } from './geometry';
import { randomSequence } from './scenery';
import { catapultImpact, catapultPose } from './catapultMotion';

const { sin, cos, min, max, PI } = Math;
const { smoothstep } = T.MathUtils;

// One draw call per material. The position and size of each fragment are functions
// of its age so skipped frames can't change where the rubble lands.
function particles(parent: T.Group, count: number, geometry: T.BufferGeometry, material: T.Material) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 22);
  mesh.count = 0;
  parent.add(mesh);
  const pose = new T.Object3D();
  const color = new T.Color();
  function emit(
    ink: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    roll = 0,
    spin = 0,
    lean = 0,
  ) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, l);
    pose.rotation.set(lean, spin, roll);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    mesh.setColorAt(mesh.count++, color.setHex(ink));
  }
  function reset() {
    mesh.count = 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { emit, reset, mesh };
}

function sparks(parent: T.Group, n: number) {
  return particles(parent, n, new T.OctahedronGeometry(), new T.MeshBasicMaterial());
}
function fog(parent: T.Group, n: number, opacity: number) {
  return particles(
    parent,
    n,
    new T.IcosahedronGeometry(),
    new T.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }),
  );
}

// A shared emitter for smouldering barricades and the hot edges of a breach.
export function fires(
  parent: T.Group,
  sites: { x: number; y: number; z: number; size: number; smoke: boolean }[],
) {
  const tongues = sparks(parent, sites.length * 12);
  const fumes = fog(parent, sites.length * 7, 0.34);
  const bound = new T.Box3()
    .setFromPoints(sites.map(({ x, y, z }) => new T.Vector3(x, y, z)))
    .getBoundingSphere(new T.Sphere());
  bound.radius += 7 * Math.max(...sites.map((s) => s.size));
  tongues.mesh.boundingSphere = fumes.mesh.boundingSphere = bound;
  const halos = sites.map(({ x, y, z, size }) =>
    glow(parent, '#ff6a17', x, y + size * 0.83, z + size * 0.3, size * 4.65, 0.78),
  );
  return (time: number) => {
    tongues.reset();
    fumes.reset();
    sites.forEach(({ x, y, z, size, smoke }, i) => {
      const t = time + i * 2.7;
      const wind = 0.3 + 0.15 * sin(t * 3);
      for (let j = 0; j < 6; j++) {
        const a = j * 2.4;
        const sway = 0.14 * sin(t * 8 + j);
        const h = size * (0.81 + 0.39 * sin(t * 6.9 + j * 2.3) + 0.12 * sin(t * 17 + j));
        const r = size * (j < 4 ? 0.34 : 0.24);
        tongues.emit(
          j < 4 ? 0xff5715 : 0xffe044,
          x + r * cos(a),
          y + 0.49 * h,
          z + r * sin(a) + (j >= 4 ? size * 0.27 : 0),
          r,
          h,
          r,
          -wind + sway,
        );
        const u = (t * 0.68 + j / 6) % 1;
        const f = size * 0.047 * sin(PI * u);
        tongues.emit(
          j % 2 ? 0xff9121 : 0xffd857,
          x + size * (0.52 * cos(a) + u * 0.8),
          y + size * (0.83 + 2.7 * u),
          z + size * 0.58 * sin(a),
          f,
          f * 2.5,
          f,
          -wind,
        );
      }
      halos[i].material.opacity = 0.69 + 0.14 * sin(t * 9.2) + 0.09 * sin(t * 16.6);
      if (!smoke) return;
      for (let j = 0; j < 7; j++) {
        const u = (t * 0.32 + j / 7) % 1;
        const r = size * (0.41 + 1.14 * u) * sin(PI * Math.sqrt(u));
        fumes.emit(
          j % 3 === 0 ? 0x483a42 : 0x6a5450,
          x + size * (u * u * 3.4 + 0.22 * cos(t * 3 + j)),
          y + size * (0.86 + 5 * u),
          z + size * (sin(t + j) * 0.31 - u),
          r,
          r * 1.25,
          r * 0.87,
          u * 2,
          j,
        );
      }
    });
  };
}

export function fallingWall(parent: T.Group, index: number, captured: boolean) {
  const rand = randomSequence(5881 + index);
  const chips = particles(
    parent,
    66,
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 1, flatShading: true }),
  );
  const masonry = Array.from({ length: 66 }, (_, i) => {
    const row = Math.floor(i / 7);
    const x = ((i % 7) - 3) * 1.12 + (rand() - 0.5) * 0.24;
    const side = x < 0 || (x === 0 && rand() < 0.5) ? -1 : 1;
    const y = 0.42 + row * 0.63;
    const fragments = i >= 49;
    const w = fragments ? 0.11 + 0.32 * rand() : 0.74 + 0.37 * rand();
    const h = w * (0.5 + 0.23 * rand()),
      depth = w * (0.65 + 0.42 * rand());
    const target = side * (3.28 + rand() * 1.04);
    const offset = (rand() - 0.5) * 5.42;
    const base = h * 0.27 + max(0, 1.36 - Math.abs(offset) * 0.56) * (rand() * 0.84);
    return {
      x,
      y,
      z: rand() * 1.72 - 0.37,
      w,
      h,
      depth,
      target,
      offset,
      base,
      color:
        index === 1 && row < 7 && Math.abs(x) < 2.51
          ? [0x874732, 0x572d28, 0x49383a, 0x8e482f][i % 4]
          : [0x535e77, 0x69728a, 0x404961, 0x90949e, 0x4c5064][i % 5],
      push: 0.7 + rand() * 1.65,
      angle: rand() * PI,
      spin: rand() - 0.5,
    };
  });
  const dust = fog(parent, 32, 0.48);
  const motes = sparks(parent, 85);
  const rays = Array.from({ length: 70 }, () => ({
    azimuth: rand() * 2 * PI,
    speed: 5 + rand() * 11,
    up: rand() * 10 - 1,
    life: 0.31 + rand() * 0.85,
  }));
  const rubbleFire = captured
    ? undefined
    : fires(parent, [
        { x: -3.67, y: 0.51, z: 1.55, size: 0.77, smoke: true },
        { x: 3.26, y: 0.57, z: -0.28, size: 0.58, smoke: true },
      ]);
  const flash = glow(parent, '#ffaf37', 0, 3.54, 2.4, 17);
  const flare = glow(parent, '#fff2a1', 0, 3.3, 3.75, 8);
  let settled = false;
  return (t: number, time: number, impact: number) => {
    rubbleFire?.(time);
    // Every subsequent shot resets its own clock. Previously breached sections stay open.
    if (settled) return;
    settled = t > 1.55 || t < 0;
    if (settled) t = Infinity;
    chips.reset();
    dust.reset();
    motes.reset();
    flash.position.x = flare.position.x = impact;
    flash.visible = flare.visible = t < 0.44;
    flash.material.opacity = 1.19 * (1 - smoothstep(t, 0.09, 0.44));
    flare.material.opacity = 1 - smoothstep(t, 0.03, 0.24);
    for (const block of masonry) {
      const { x, y, z, w, h, depth, target, offset, base, push, spin, angle } = block;
      const gap = Math.hypot(x - impact, y - 3);
      const age = max(0, t - gap * 0.028);
      const vy = push * (1 + max(0, 3 - gap) * 0.64);
      const fall = (vy + Math.sqrt(vy * vy + 40 * max(0, y - base))) / 20;
      const u = min(1, age / fall);
      const bounce = smoothstep(age, fall, fall + 0.24);
      const travel = 1 - (1 - u) * (1 - u);
      const Y = y + (base - y) * u + 10 * fall * fall * u * (1 - u) + 0.16 * sin(bounce * PI);
      chips.emit(
        block.color,
        x + (target - x) * travel + spin * sin(bounce * PI) * 0.22,
        Y,
        z + (offset - z) * u,
        w,
        h,
        depth,
        spin * 6.6 * u,
        angle * (u + 0.19 * bounce),
        spin * 2.8 * u,
      );
    }
    if (t > 1.5) return;
    for (let j = 0; j < 32; j++) {
      const a = j * 2.4,
        u = min(1, t / (0.8 + (j % 6) * 0.14)),
        r = (0.57 + (j % 7) * 0.21) * sin(PI * Math.sqrt(u));
      const d = (1 - (1 - u) ** 3) * (j % 2 ? 4.7 : 3.2);
      dust.emit(
        j % 3 ? 0xb5a490 : 0x8e807c,
        impact * (1 - u) + d * cos(a),
        2.6 + u * 3.9 + 1.9 * sin(a * 3.3) - 2.5 * (j % 2),
        1.65 + d * sin(a),
        r * 1.24,
        r,
        r * 0.86,
        a + u * 3,
        a,
      );
    }
    for (const ray of rays) {
      if (t >= ray.life) continue;
      const { azimuth: a, speed, up } = ray;
      const y = 3 + t * up - 7.5 * t * t;
      if (y < 0) continue;
      const r = 0.079 * (1 - t / ray.life);
      motes.emit(
        r > 0.045 ? 0xffec82 : 0xff7926,
        impact + cos(a) * speed * t,
        y,
        2 + sin(a) * speed * t * 0.73,
        r,
        r,
        r * 4,
        0,
        PI / 2 - a,
        Math.atan2(t * 15 - up, speed),
      );
    }
    for (let i = 0; i < 15 && t < 0.39; i++) {
      const a = i * 2.4,
        r = (1 - t / 0.39) * (0.82 + 0.5 * sin(i));
      motes.emit(
        i % 3 ? 0xff9827 : 0xffed85,
        impact + t * 7 * cos(a),
        3 + t * 6 * sin(a * 1.7),
        2 + t * 7 * sin(a),
        r,
        r * 1.53,
        r,
        a,
      );
    }
  };
}

export function fireballTrail(parent: T.Group) {
  const light = sparks(parent, 38);
  const vapor = fog(parent, 16, 0.22);
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 13),
    new T.MeshBasicMaterial({ transparent: true, color: 0x251220, depthWrite: false }),
  );
  shade.rotation.x = -PI / 2;
  parent.add(shade);
  shade.visible = false;
  return (time: number, target: T.Vector3, current: ReturnType<typeof catapultPose>) => {
    if (!current.flying && !shade.visible) return;
    light.reset();
    vapor.reset();
    shade.visible = current.flying;
    if (!current.flying) return;
    shade.position.set(current.position.x, 0.05, current.position.z);
    shade.scale.setScalar(0.54 + 0.055 * current.position.y);
    shade.material.opacity = 0.32 - 0.024 * current.position.y;
    for (let i = 0; i < 38; i++) {
      const u = i / 38;
      const history = catapultPose(time - (0.015 + u * 0.285) * catapultImpact, target);
      if (!history.flying) break;
      const { x, y, z } = history.position;
      const a = 55 * u + time * 11;
      const ember = i % 3 === 0;
      const r = (ember ? 0.11 : 0.57) * (1 - u);
      const spread = ember ? u * 1.25 : 0.19;
      light.emit(
        ember || u < 0.21 ? 0xffeb7a : u < 0.51 ? 0xff921b : 0xec4313,
        x + spread * cos(a),
        y + spread * sin(a),
        z,
        r,
        r,
        r * 1.5,
        0,
        a,
      );
      if (i % 2 === 0 && i >= 6) {
        const size = 0.68 * sin(PI * u);
        vapor.emit(
          i % 4 ? 0x745451 : 0x4d4247,
          x + 0.17 * cos(a),
          y + 0.41 + u * 0.44,
          z,
          size,
          size,
          size,
          a,
        );
      }
    }
  };
}
