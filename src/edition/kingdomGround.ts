import * as T from 'three';
import { obstacles, roads, places, region, type Point } from '../core/kingdom';
import { randomSequence } from './scenery';
import { biomeBlend, groundHeight, groundInset, groundStep, streamDistance } from './kingdomHeight';

const { smoothstep } = T.MathUtils;
export const seaLevel = -1.62;
const color = (n: number) => new T.Color(n);
const meadow = [0x18443c, 0x8eaf4e, 0xd6a164].map(color);
const fen = [0x2d4840, 0x858045, 0xb38868].map(color);
const caldera = [0x322338, 0x844240, 0xad6a56].map(color);
const glacier = [0x648bab, 0xe3f4fd, 0x66869a].map(color);
const coast = [0x2e4661, 0x647677, 0xa68065].map(color);

function groundColor(x: number, z: number) {
  const { east, south, heat } = biomeBlend(x, z);
  const light =
    0.5 +
    0.13 * Math.sin(x * 0.22 + z * 0.17) +
    0.24 * Math.sin(z * 0.27 - x * 0.16 + 1.5 * Math.sin(x * 0.14)) +
    0.1 * Math.cos(z * 0.83 + x * 0.42);
  const mix = (i: number) => meadow[i].clone().lerp(fen[i].clone().lerp(caldera[i], heat), east);
  const southColor = mix(0).lerp(mix(1), light);
  const northColor = coast[0]
    .clone()
    .lerp(coast[1], light)
    .lerp(glacier[0].clone().lerp(glacier[1], light), east);
  const trail = coast[2].clone().lerp(glacier[2], east).lerp(mix(2), south);
  return { land: northColor.lerp(southColor, south), trail };
}

// Apply the narrow wheel ruts and the waterline after interpolation so they
// follow the spline without needing a much denser terrain mesh.
function surfaceMaterial() {
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 soil; varying vec2 worldXZ; varying vec2 margins;\n';
    shader.vertexShader =
      varying +
      'attribute vec3 dirt;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsoil = dirt; worldXZ = position.xz; margins = uv;',
      );
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec3 cell = fract(floor(worldXZ.xyx * 10.0) * vec3(0.1031, 0.1137, 0.0973));
      cell += dot(cell, cell.yzx + 33.33);
      float grain = fract((cell.x + cell.y) * cell.z) - 0.5;
      float trail = margins.x + grain * 0.11;
      float track = 1.0 - smoothstep(0.045, 0.17, abs(trail - 0.69));
      float verge = smoothstep(0.90, 1.45, trail);
      vec3 dirtColor = soil * (1.03 - 0.19 * track - 0.29 * verge);
      vec3 ground = mix(dirtColor, vColor.rgb, smoothstep(1.16, 1.52, trail));
      float bank = margins.y + grain * 0.07;
      vec3 stream = mix(vec3(0.009, 0.167, 0.25), vec3(0.095, 0.62, 0.5), smoothstep(-1.6, 0.0, bank));
      ground = mix(stream, ground, smoothstep(-0.15, 0.07, bank));
      diffuseColor.rgb *= ground * (1.0 + grain * 0.057);
    `,
      );
  };
  return material;
}

function buildTrails() {
  // Subdivide once to keep the verge, the grass and the footprints on the same curve.
  const segments: { x: number; z: number; dx: number; dz: number; lengthSq: number }[] = [];
  for (const route of [...roads, [places.start, { x: places.start.x - 5.8, z: places.start.z - 3.1 }]]) {
    const curve = new T.SplineCurve(route.map((p) => new T.Vector2(p.x, p.z)));
    const points = curve.getPoints((route.length - 1) * 6);
    // Keep tight bends inside the walkable strip reserved around each straight road.
    for (let i = 1; i < points.length - 1; i++) {
      const segment = Math.floor(i / 6),
        a = route[segment],
        b = route[segment + 1];
      points[i].lerp(
        new T.Vector2(a.x + ((b.x - a.x) * (i % 6)) / 6, a.z + ((b.z - a.z) * (i % 6)) / 6),
        0.52,
      );
    }
    for (let i = 1; i < points.length; i++) {
      const { x, y: z } = points[i - 1];
      const dx = points[i].x - x,
        dz = points[i].y - z;
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq) segments.push({ x, z, dx, dz, lengthSq });
    }
  }
  return segments;
}

export const trailSegments = buildTrails();

export function trailDistance(x: number, z: number, trails: typeof trailSegments) {
  let nearest = 36;
  for (const seg of trails) {
    const rx = x - seg.x,
      rz = z - seg.z;
    const t = T.MathUtils.clamp((rx * seg.dx + rz * seg.dz) / seg.lengthSq, 0, 1);
    nearest = Math.min(nearest, (rx - seg.dx * t) ** 2 + (rz - seg.dz * t) ** 2);
  }
  return Math.sqrt(nearest);
}

function shade(x: number, z: number, nearby: typeof obstacles) {
  let strength = 1;
  for (const o of nearby) {
    const dx = x - (o.x + o.r * 0.31),
      dz = z - (o.z - o.r * 0.22);
    const d = (dx * dx + dz * dz) / (o.r + 0.55) ** 2;
    strength = Math.min(strength, 0.49 + 0.51 * smoothstep(d, 0.27, 1.64));
  }
  return strength;
}

type Vertex = [number, number, number];
const blades = [0, 0x83a948, 0xb88245, 0x93d9ed, 0x789789].map(color);
const flowers = [0xffac4d, 0xffdc6b, 0xfff6d5, 0xb8a0f4].map(color);
const trailStones = [0, 0xb5774a, 0x9c594a, 0x537899, 0x794f41].map(color);
const stones = [0, 0x617254, 0x583f48, 0x93bad2, 0x63758a].map(color);

// One small triangle buffer per patch for the plants and loose gravel.
function scatter(parent: T.Group, corner: Point, trails: typeof trailSegments, random: () => number) {
  const vertices: number[] = [],
    colors: number[] = [];
  function tri(a: Vertex, b: Vertex, c: Vertex, tint: T.Color, intensity: number) {
    vertices.push(...a, ...b, ...c);
    for (const k of [0.83, 0.87, 1.17]) {
      colors.push(tint.r * k * intensity, tint.g * k * intensity, tint.b * k * intensity);
    }
  }
  for (let i = 0; i < 465; i++) {
    const cx = corner.x + random() * 32,
      cz = corner.z + random() * 32;
    if (cx < 0 || cz < 0 || cx > 200 || cz > 160 || streamDistance(cx, cz) < 0.3) continue;
    const distance = trailDistance(cx, cz, trails);
    const zone = region({ x: cx, z: cz });
    const gravel = distance < 1.82;
    if (gravel && distance < 0.83 && random() < 0.56) continue;
    if (!gravel && zone !== 1 && random() < 0.32) continue;
    const bloom = !gravel && zone === 1 && i % 8 === 0;
    const stone = gravel || (!bloom && random() < (zone === 1 ? 0.14 : 0.48));
    const tint = gravel ? trailStones[zone] : stone ? stones[zone] : blades[zone];
    const flower = flowers[i % flowers.length];
    const size = random() * 0.77 + 0.23;
    for (let j = 0; j < (stone ? 2 : 4); j++) {
      const x = cx + (random() - 0.5) * size * 0.87,
        z = cz + (random() - 0.5) * size * 0.82;
      const h = (0.25 + random() * 0.43) * size;
      const before = groundHeight(x, z) - (gravel ? 0.046 : 0.095);
      if (stone) {
        const r = (gravel ? 0.55 : 0.48) * h;
        const top: Vertex = [x, (gravel ? 0.18 : 0.92) * r + before, z];
        const a: Vertex = [x - r, before, z - r * 0.42],
          b: Vertex = [x + r * 0.7, before, z - r * 0.61];
        const c: Vertex = [x + r, before, z + 0.33 * r],
          d: Vertex = [x - 0.54 * r, before, z + 0.87 * r];
        const lit = 0.73 + random() * 0.56;
        tri(a, b, top, tint, lit);
        tri(b, c, top, tint, lit * 0.65);
        tri(c, d, top, tint, lit * 0.88);
        tri(d, a, top, tint, lit * 1.4);
      } else {
        const tip = x + (random() - 0.5) * h;
        const top = before + h;
        tri([x - h * 0.19, before, z], [x + h * 0.19, before, z], [tip, top, z], tint, 0.38 + random());
        if (bloom && j % 2 === 0) {
          const r = 0.119;
          const left: Vertex = [tip - r, top, z],
            right: Vertex = [tip + r, top, z];
          tri(left, right, [tip, top - r, z], flower, 0.87);
          tri(left, right, [tip, top + r, z], flower, 1.31);
        }
      }
    }
  }
  if (!vertices.length) return;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  parent.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
}

function coastDistance(x: number, z: number) {
  const edge = Math.min(x, z, 200 - x, 160 - z);
  const shore = 1.55 + 0.64 * Math.sin(0.61 * (x + z)) + 0.73 * Math.sin(0.32 * (x - z));
  // The cove starts beyond z=158 so the last walkable row stays above water.
  const inlet = z < 140 ? 0 : 1 - smoothstep(Math.abs(x - places.npc_side2.x), 6, 16);
  return edge + T.MathUtils.lerp(shore, -1.2 + 0.25 * Math.sin(x * 0.73), inlet);
}

export function drawGround(parent: T.Group) {
  const random = randomSequence(63846);
  const trails = trailSegments;
  const rock = color(0x514255),
    sand = color(0xd6ac77);
  const material = surfaceMaterial();
  const shadow = new T.ShadowMaterial({ color: 0x101028, opacity: 0.42, depthWrite: false });
  const shelf = [0, 0x735640, 0x60303a, 0x5d809a, 0x404963].map(color);
  // Clipping the island into independently culled patches keeps the cost local to the camera.
  for (let left = -12; left < 204; left += 32) {
    for (let top = -16; top < 172; top += 32) {
      const near = (x: number, z: number) => Math.abs(x - left - 16) < 27 && Math.abs(z - top - 16) < 27;
      const nearby = obstacles.filter((p) => near(p.x, p.z));
      const localTrails = trails.filter((p) => near(p.x, p.z) || near(p.x + p.dx, p.z + p.dz));
      const g = new T.PlaneGeometry(32, 32, 32 / groundStep, 32 / groundStep).rotateX(-Math.PI / 2);
      const positions = g.getAttribute('position');
      const colors = new Float32Array(positions.count * 3);
      const dirt = new Float32Array(positions.count * 3);
      for (let i = 0; i < positions.count; i++) {
        const x = left + 16 + positions.getX(i),
          z = top + 16 + positions.getZ(i);
        const edge = coastDistance(x, z);
        const y = groundHeight(x, z) - groundInset - (1 - smoothstep(edge, -1.6, 0)) * 2.65;
        positions.setXYZ(i, x, y, z);
        const bank = streamDistance(x, z);
        const dist = trailDistance(x, z, localTrails) + Math.sin(1.7 * x + 1.1 * z) * 0.095;
        g.getAttribute('uv').setXY(i, dist, Math.min(3, bank));
        const dx = (groundHeight(x + groundStep, z) - groundHeight(x - groundStep, z)) / (groundStep * 2);
        const dz = (groundHeight(x, z + groundStep) - groundHeight(x, z - groundStep)) / (groundStep * 2);
        const slope = Math.hypot(dx, dz);
        const sun = T.MathUtils.clamp(1 + 0.91 * dx - 0.72 * dz - 0.58 * slope * slope, 0.34, 1.51);
        const grain = 0.092 * Math.sin(x * 2835 + z * 182.3);
        const brightness = (sun + grain) * shade(x, z, nearby);
        const { land, trail } = groundColor(x, z);
        trail.multiplyScalar(brightness).toArray(dirt, i * 3);
        land
          .lerp(shelf[region({ x, z })], smoothstep(slope, 0.29, 0.58) * 0.76)
          .lerp(sand, 1 - smoothstep(bank, 0.03, 0.59))
          .multiplyScalar(brightness)
          .lerp(sand, 1 - smoothstep(edge, -0.2, 1.1))
          .lerp(rock, 1 - smoothstep(edge, -0.8, 0))
          .toArray(colors, i * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
      g.setAttribute('dirt', new T.BufferAttribute(dirt, 3));
      g.computeVertexNormals();
      const shadeLayer = new T.Mesh(g, shadow);
      shadeLayer.receiveShadow = true;
      shadeLayer.position.y = 0.005;
      parent.add(new T.Mesh(g, material), shadeLayer);
      scatter(parent, { x: left, z: top }, localTrails, random);
    }
  }

  const water = new T.PlaneGeometry(380, 340, 89, 77).rotateX(-Math.PI / 2);
  const positions = water.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const deep = color(0x113154),
    surf = color(0x31a6ac),
    foam = color(0xa6e9d8);
  for (let i = 0; i < positions.count; i++) {
    const x = 100 + positions.getX(i),
      z = 80 + positions.getZ(i);
    const edge = coastDistance(x, z);
    positions.setXYZ(i, x, seaLevel, z);
    deep
      .clone()
      .lerp(surf, smoothstep(edge, -18, -2.63))
      .lerp(foam, smoothstep(edge, -3.2, 0.21))
      .multiplyScalar(0.74 + 0.5 * random())
      .toArray(colors, i * 3);
  }
  water.setAttribute('color', new T.BufferAttribute(colors, 3));
  parent.add(new T.Mesh(water, new T.MeshBasicMaterial({ vertexColors: true })));
}
