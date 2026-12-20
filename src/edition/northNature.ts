import { channelBed } from './northChannels';
import * as T from 'three';
import { bounds, type Zone } from '../core/north';
import { shoreDistance } from '../core/northSites';
import type { Point } from '../core/kingdom';
import { randomSequence } from './scenery';
import { climate, patchSize, terrainClearings, type Biome } from './northSurface';

const { sin, cos, min, abs } = Math;
type Measure = (x: number, z: number) => number;
type Palette = [number, number, number, number, number, number];
const colors: Record<Biome, Palette> = {
  // Shadow, sunlit brush, meadow, blossom, rock and facets.
  pine: [0x163f37, 0x4d873a, 0x96bf43, 0xffdc67, 0x505664, 0xb6b68d],
  amber: [0x592536, 0x9d542c, 0xc0a03b, 0xffce42, 0x623d39, 0xd78a4d],
  fire: [0x302337, 0x833539, 0xcc7136, 0xffaa24, 0x321f33, 0x784044],
  ice: [0x18365a, 0x2d6877, 0x91d5ea, 0xe5faff, 0x405479, 0x9cdbef],
  storm: [0x0d363f, 0x257561, 0xa0ba68, 0x63efd1, 0x30374f, 0x60849a],
  tomb: [0x162136, 0x235565, 0x37888b, 0x85ecff, 0x2e2942, 0x63577f],
};

function canopyMaterial(clock: { value: number }, focus: T.Vector3) {
  const material = new T.MeshStandardMaterial({ roughness: 1, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.natureClock = clock;
    shader.uniforms.traveler = { value: focus };
    shader.vertexShader =
      'uniform float natureClock;uniform vec3 traveler;varying float veil;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    vec3 at = instanceMatrix[3].xyz;
    vec3 gap=at-traveler;
    float top=gap.y+length(instanceMatrix[1].xyz)*.67;
    float cover=smoothstep(.6,1.1,top-gap.z)*smoothstep(-.45,.15,gap.z);
    veil=1.-cover*(1.-smoothstep(1.35,2.4,abs(gap.x)));
    float shift=sin(natureClock*1.56+at.x*.41+at.z*.36)+.24*sin(natureClock*3.3+at.x);
    transformed.x+=.045*shift*max(0.,position.y);
  `,
      );
    shader.fragmentShader =
      'varying float veil;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
    if(veil<1. && fract(dot(floor(gl_FragCoord.xy),vec2(.376,.612)))>mix(.12,1.,veil))discard;
  `,
      );
  };
  return material;
}

// Batch by patch for frustum culling. Keep the seed independent of which encounters are left.
export function northNature(parent: T.Group, zone: Zone, lift: Measure, clock: { value: number }) {
  const { width, depth } = bounds(zone);
  const biome = climate(zone);
  const bank = channelBed(zone);
  const [dark, mid, grass, tip, stone, cap] = colors[biome];
  const frost = biome === 'ice',
    burnt = biome === 'fire',
    gold = biome === 'amber',
    salt = biome === 'storm',
    crypt = biome === 'tomb';
  const green = biome === 'pine' || gold;
  const forts = zone === 'castle' || zone === 'pursuit';
  const seed = [...zone].reduce((v, s) => 31 * v + s.charCodeAt(0), 143);
  const clearings = terrainClearings(zone);
  const geometry = [
    new T.IcosahedronGeometry(1, 0),
    new T.ConeGeometry(1, 1, 7),
    new T.CylinderGeometry(0.76, 1, 1, 6),
    new T.OctahedronGeometry(1),
  ];
  const focus = new T.Vector3();
  const canopy = canopyMaterial(clock, focus);
  const flora = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
  flora.onBeforeCompile = (shader) => {
    shader.uniforms.natureClock = clock;
    shader.vertexShader =
      'uniform float natureClock;attribute float flex;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    transformed.x+=flex*(sin(position.x*.83+position.z*.46+natureClock*2.9)+.25*sin(natureClock*4.6-position.x*.27));
  `,
      );
  };
  const matrix = new T.Object3D();
  const color = new T.Color();
  function patch(left: number, top: number, road: Measure) {
    if (left >= width || top >= depth || left + patchSize <= 0 || top + patchSize <= 0) return;
    const rand = randomSequence(seed + Math.imul(left + 557, 16777619) + Math.imul(top + 211, 93476161));
    const select = (a: number[]) => a[Math.floor(rand() * a.length)];
    const near = clearings.filter(
      (o) => abs(o.x - left - patchSize / 2) < 25 && abs(o.z - top - patchSize / 2) < 32,
    );
    const allow = (x: number, z: number, rad: number) =>
      min(x, z, width - x, depth - z) > rad &&
      bank(x, z) > rad + 0.7 &&
      !(forts && abs(x - 100) < 34 && z < (zone === 'castle' ? 54 : 76)) &&
      !(zone === 'pursuit' && shoreDistance(x, z) < rad + 1.6) &&
      !near.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (rad + 5.25) ** 2);
    // The camera looks north. A tall tree on a rise south of a marker can cover it
    // even when the trunk is outside the clearing.
    const masksSite = (x: number, z: number) =>
      near.some(
        (p) => abs(p.x - x) < 4.2 && z > p.z && (z - p.z) * 0.95 - (lift(x, z) - lift(p.x, p.z)) < 7.4,
      );
    const batches = geometry.map(() => ({ matrices: [] as number[], colors: [] as number[] }));
    function put(
      shape: number,
      ink: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
      tilt = 0,
      spin = rand() * 6.28,
      brightness = 0.86 + rand() * 0.28,
    ) {
      matrix.position.set(x, y, z);
      matrix.scale.set(w, h, l);
      matrix.rotation.set(0, spin, tilt, 'ZYX');
      matrix.updateMatrix();
      const batch = batches[shape];
      matrix.matrix.toArray(batch.matrices, batch.matrices.length);
      color.setHex(ink).multiplyScalar(brightness).toArray(batch.colors, batch.colors.length);
    }
    function bough(x: number, z: number, k: number) {
      const y = lift(x, z) - 0.1;
      const trunk = gold && rand() < 0.25 ? 0xac8861 : 0x512d33;
      const hues = gold ? select([0xb64214, 0xe16214, 0xdf8616]) : select([0x4f962b, 0x7d9926, 0xce7f24]);
      const canopy = gold ? select([0xffc526, 0xfa9217, 0xe46524]) : select([0xc3b62b, 0x89b632, 0xeb962b]);
      put(2, trunk, x, y + k * 1.15, z, 0.26 * k, 2.95 * k, 0.29 * k);
      for (let i = 0; i < 4; i++) {
        const a = i * 2.4,
          y0 = y + k * (2.15 + rand() * 0.67),
          dx = k * cos(a),
          dz = k * sin(a);
        put(
          2,
          trunk,
          x + dx * 0.32,
          y0 - k * 0.63,
          z + dz * 0.31,
          0.11 * k,
          1.67 * k,
          0.12 * k,
          -0.46 * cos(a),
        );
        const r = k * (0.87 + rand() * 0.47);
        put(0, i === 1 ? mid : hues, x + dx * 0.92, y0, z + dz * 0.89, r, r * (0.75 + rand() * 0.63), r);
      }
      put(0, canopy, x - k * 0.12, y + k * 3.57, z, k * 1.38, k * (1 + rand() * 0.81), k * 1.47);
    }
    function fir(x: number, z: number, k: number) {
      const y = lift(x, z) - 0.11;
      const hues = frost
        ? [0x17304c, 0x184662, 0x3c7886]
        : gold
          ? [0x273b25, 0x4e5e2a, 0x767124]
          : [0x0d3731, 0x175235, 0x437136];
      put(2, 0x4c3431, x, y + 0.8 * k, z, 0.15 * k, 1.86 * k, 0.15 * k);
      const r = k * (1 + rand() * 0.41);
      for (let i = 0; i < 3; i++) {
        const w = r * (1 - 0.225 * i);
        const h = y + (1.54 + i * 0.91) * k;
        put(1, hues[i], x, h, z, w, 2.13 * k, w, 0.032 * (i - 1));
        if (frost) put(1, i === 2 ? 0xe4faff : 0xb8deee, x, h + 0.34 * k, z, w * 0.85, 1.75 * k, w * 0.85);
      }
    }
    function grove(x: number, z: number, k: number) {
      const leaves = gold ? rand() > 0.16 : !frost && rand() < 0.26;
      if (leaves) bough(x, z, k);
      else fir(x, z, k);
      if (rand() < 0.71) fir(x + k * 1.41, z + k * 0.65, k * (0.38 + rand() * 0.32));
      if (rand() < 0.52) fir(x - k * 1.37, z - k * 0.4, k * 0.48);
      for (let i = 0; i < 5; i++) {
        const r = 0.33 + rand() * 0.46,
          u = x + k * (i * 0.62 - 1.22),
          v = z + k * (0.8 + rand() * 0.55);
        put(0, i % 3 ? mid : dark, u, lift(u, v) + r * 0.14, v, r, r * (0.67 + rand() * 0.71), r * 0.85);
        if (frost) put(0, 0xdff4fd, u, lift(u, v) + r * 0.46, v, r * 0.87, r * 0.49, r * 0.72);
      }
    }
    function crag(x: number, z: number, k: number) {
      const peak = frost && rand() < 0.48;
      const snow = peak || frost;
      const count = peak ? 3 : 4 + Math.floor(rand() * 5);
      for (let i = 0; i < count; i++) {
        const a = 2.4 * i,
          r = i === 0 ? 0 : 1.55 * k * Math.sqrt(i / count),
          u = x + r * cos(a),
          v = z + r * sin(a);
        const y = lift(u, v);
        const h = k * (0.8 + rand() * 0.56) * (1 - (i / count) * 0.7) * (peak ? 4.5 : 2.55);
        const w = k * (peak ? 1.54 : 0.73) * (1 - (0.39 * i) / count);
        const spin = rand() * 6.28;
        if (peak) {
          put(1, i === 0 ? stone : 0x456889, u, y + 0.45 * h, v, w, h, w, 0, spin);
          put(1, 0xe3f6ff, u, y + 0.733 * h, v, w * 0.54, h * 0.5, w * 0.54, 0, spin);
        } else {
          put(2, stone, u, y + h * 0.42, v, w, h, w, 0, spin);
          put(
            2,
            snow ? 0xd4eff2 : salt ? 0x2d7569 : cap,
            u,
            y + h * 0.91,
            v,
            w * 0.81,
            0.18 * k,
            w * 0.81,
            0,
            spin,
          );
        }
      }
    }
    function crystals(x: number, z: number, k: number) {
      const y = lift(x, z);
      const tint = burnt ? 0xf08b26 : frost ? 0x74cde7 : 0x44cbbc;
      for (let i = -2; i <= 2; i++) {
        const h = k * (1.17 - 0.26 * abs(i)) * (1.1 + rand());
        put(
          3,
          i === 0 ? tint : cap,
          x + i * 0.39 * k,
          y + 0.34 * h,
          z + rand() * 0.58,
          k * 0.37,
          h,
          k * 0.44,
          -i * 0.25,
        );
      }
    }
    function scrub(x: number, z: number, k: number) {
      const y = lift(x, z);
      const bark = burnt ? 0x3b242d : 0x604040;
      const lean = rand() < 0.5 ? 1 : -1;
      put(2, bark, x, y + k * 0.83, z, 0.19 * k, 2.24 * k, 0.21 * k, 0.19 * lean);
      for (let j = 0; j < 3; j++) {
        const s = j === 0 ? lean : -lean;
        const h = y + k * (1.54 + j * 0.55);
        const end = x + k * (s * 0.87 - j * 0.25 * lean);
        put(
          2,
          bark,
          x + k * (s * 0.34 - j * 0.22 * lean),
          h - 0.37 * k,
          z,
          0.098 * k,
          1.34 * k,
          0.1 * k,
          -s * 0.85,
        );
        put(2, bark, end, h + 0.27 * k, z, 0.065 * k, 0.8 * k, 0.067 * k, s * 0.18);
        if (salt) {
          put(0, j === 2 ? 0x47a779 : mid, end, h + 0.36 * k, z, 1.46 * k, 0.51 * k, 1.18 * k);
          put(0, dark, end - k * 0.54, h + 0.18 * k, z + 0.32 * k, k, 0.51 * k, k * 0.87);
        }
      }
    }
    function cairn(x: number, z: number, k: number) {
      for (let i = 0; i < 4; i++) {
        const r = k * (1 - 0.17 * i),
          u = x + cos(2.42 * i) * i * k * 0.56,
          v = z + sin(2.42 * i) * i * k * 0.55;
        const y = lift(u, v);
        put(0, i === 0 ? stone : cap, u, y - 0.045, v, r, r * (0.52 + rand() * 0.73), r * 0.89);
        if (frost) put(0, tip, u, y + r * 0.48, v, r * 0.84, r * 0.52, r * 0.74);
      }
    }
    function vent(x: number, z: number, k: number) {
      const y = lift(x, z);
      put(2, stone, x, y - 0.12 * k, z, 1.84 * k, 0.85 * k, 1.84 * k);
      put(2, 0xe4390c, x, y + 0.31 * k, z, 1.22 * k, 0.07 * k, 1.22 * k);
      put(2, 0xff9827, x, y + 0.37 * k, z, 0.76 * k, 0.062 * k, 0.76 * k);
      for (let j = 0; j < 8; j++) {
        const a = j * 0.785;
        put(
          0,
          rand() < 0.65 ? stone : cap,
          x + cos(a) * 1.36 * k,
          y + 0.3 * k,
          z + sin(a) * 1.36 * k,
          k * 0.55,
          k * (0.18 + rand() * 0.56),
          0.48 * k,
        );
      }
    }

    const occupied: Point[] = [];
    for (let i = 0; i < 55; i++) {
      const x = left + rand() * patchSize,
        z = top + rand() * patchSize;
      const d = road(x, z);
      if (d < 2.1 || !allow(x, z, 0.15)) continue;
      const terrain = 0.5 + 0.24 * sin(0.25 * x + 0.05 * z) + 0.27 * cos(z * 0.24 + 0.42 * x);
      const large =
        d > 3.74 &&
        allow(x, z, 1.62) &&
        i < 27 &&
        !masksSite(x, z) &&
        !occupied.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 12);
      const k = 0.48 + rand() * 0.61;
      if (large) {
        occupied.push({ x, z });
        if (crypt) {
          if (rand() < 0.3) crystals(x, z, k * 0.72);
        } else if (frost) {
          if (terrain > 0.65) crag(x, z, k);
          else if (rand() < 0.71) grove(x, z, k);
          else crystals(x, z, k);
        } else if (green) {
          if (terrain < 0.21) crag(x, z, k * 0.87);
          else grove(x, z, k * (gold ? 1.1 : 1));
        } else if (burnt) {
          if (terrain < 0.15) vent(x, z, k);
          else if (terrain > 0.55) crag(x, z, k);
          else if (rand() < 0.42) scrub(x, z, k);
          else crystals(x, z, k * 0.8);
        } else {
          if (terrain < 0.38) crag(x, z, k);
          else if (terrain > 0.77) crystals(x, z, k * 0.75);
          else scrub(x, z, k * 1.27);
        }
      } else if (rand() < 0.47) cairn(x, z, k * 0.79);
      else if (!crypt) {
        const u = rand() < 0.43;
        for (let j = 0; j < 4; j++) {
          const a = j * 2.4,
            d = j * k * 0.32,
            xx = x + cos(a) * d,
            zz = z + sin(a) * d,
            r = k * (0.51 + rand() * 0.34);
          put(
            0,
            frost && j === 0 ? tip : j === 0 ? mid : u ? dark : mid,
            xx,
            lift(xx, zz) + 0.08,
            zz,
            r,
            r * 0.79,
            r * 0.78,
          );
        }
      }
    }
    for (const [i, batch] of batches.entries()) {
      if (!batch.colors.length) continue;
      const inst = new T.InstancedMesh(geometry[i], canopy, batch.colors.length / 3);
      inst.instanceMatrix.array.set(batch.matrices);
      inst.instanceColor = new T.InstancedBufferAttribute(new Float32Array(batch.colors), 3);
      inst.computeBoundingSphere();
      parent.add(inst);
    }

    const vertices: number[] = [],
      tints: number[] = [],
      flex: number[] = [];
    function vertex(x: number, y: number, z: number, mul: number, wind = 0) {
      vertices.push(x, y, z);
      tints.push(color.r * mul, color.g * mul, color.b * mul);
      flex.push(wind);
    }
    for (let i = 0; i < 530; i++) {
      const x = left + rand() * patchSize,
        z = top + rand() * patchSize;
      if (
        bank(x, z) < 0.06 ||
        x <= 0 ||
        z <= 0 ||
        x >= width ||
        z >= depth ||
        (zone === 'pursuit' && shoreDistance(x, z) < 0.47)
      )
        continue;
      const d = road(x, z);
      const inside = forts && z < 54 && abs(x - 100) < 27;
      const stones = inside || d < 1.55 || rand() < (green ? 0.21 : 0.46);
      if ((inside || crypt) && rand() < 0.83) continue;
      const r = 0.19 + rand() * 0.51;
      const bloom = !stones && (green || salt) && rand() < 0.18;
      const hue = stones
        ? d < 1.55
          ? frost
            ? 0x435f73
            : 0x8c5142
          : select([stone, cap])
        : select([grass, mid, grass, tip]);
      for (let j = 0; j < (stones ? 2 : 4); j++) {
        const u = x + (rand() - 0.5) * r,
          v = z + (rand() - 0.5) * r;
        const y = lift(u, v) - 0.063;
        const h = r * (0.3 + rand() * 0.7);
        color.setHex(hue);
        if (stones) {
          const w = h * 0.29;
          vertex(u - w, y, v, 0.84);
          vertex(u + w, y, v, 0.92);
          vertex(u, y + w * 0.65, v - w, 1.14);
          vertex(u + w, y, v, 0.59);
          vertex(u - w, y, v, 0.76);
          vertex(u, y + w * 0.44, v + w, 0.9);
        } else {
          const top = u + (rand() - 0.5) * h,
            a = h * 0.138;
          vertex(u - a, y, v, 0.61);
          vertex(u + a, y, v, 0.43);
          vertex(top, y + h, v, 1.34, h * 0.16);
          if (bloom && j < 2) {
            color.setHex(gold ? 0xffba24 : salt ? 0x8af6e8 : select([0xfff9d1, 0xffb92b, 0xba8aff]));
            vertex(top - a * 1.6, y + h, v, 1.18, h * 0.16);
            vertex(top + a * 1.6, y + h, v, 0.8, h * 0.16);
            vertex(top, y + h + a * 1.9, v, 1.41, h * 0.16);
          }
        }
      }
    }
    if (vertices.length) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
      g.setAttribute('flex', new T.Float32BufferAttribute(flex, 1));
      parent.add(new T.Mesh(g, flora));
    }
  }
  return { focus, patch };
}
