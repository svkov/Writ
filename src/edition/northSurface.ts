import { channelBed } from './northChannels';
import * as T from 'three';
import { bounds, regionNumber, type Zone } from '../core/north';
import { northGroundClearings, roadsFor, shoreDistance } from '../core/northSites';
import { trailDistance } from './kingdomGround';

const { sin, cos, abs, min, max } = Math;
const { smoothstep, clamp, lerp } = T.MathUtils;
const step = 0.8;
export const patchSize = 32;
const palettes = {
  pine: [0x153f3d, 0x93af4f, 0xd3a36a, 0x52654e, 0xdda95b],
  amber: [0x373f29, 0xb6ab48, 0xce9050, 0x82604a, 0xe68825],
  fire: [0x201c33, 0x914238, 0xba7455, 0x412435, 0xff6820],
  ice: [0x416380, 0xe3f6fe, 0x7898ae, 0x467c9c, 0xafeafa],
  storm: [0x143948, 0x478578, 0xd19c69, 0x425069, 0x67dcbe],
  tomb: [0x101a2b, 0x3c465e, 0x736060, 0x4d446a, 0x4cb8b5],
};
export type Biome = keyof typeof palettes;
export function climate(zone: Zone): Biome {
  if (zone === 'crypt') return 'tomb';
  if (zone === 'mage') return 'storm';
  if (zone === 'dragon' || zone === 'engineer') return 'fire';
  return (['pine', 'amber', 'fire', 'ice', 'storm'] as const)[regionNumber(zone)];
}
function heightField(zone: Zone) {
  const { width, depth } = bounds(zone);
  const biome = climate(zone);
  const cols = width / step + 1,
    rows = Math.ceil(depth / step) + 1;
  const heights = new Float32Array(cols * rows);
  const bank = channelBed(zone);
  const offset = regionNumber(zone) * 39.1;
  const grade = biome === 'ice' ? 1.26 : biome === 'storm' ? 0.79 : 1;
  if (zone !== 'crypt' && zone !== 'castle') {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = i * step,
          z = j * step;
        const nearWall = zone === 'pursuit' ? smoothstep(z, 82, 106) : 1;
        const shore = zone === 'pursuit' ? shoreDistance(x, z) : 50;
        const waves =
          0.95 * sin(x * 0.172 + z * 0.13 + offset) +
          1.2 * cos(z * 0.24 - 0.076 * x) +
          0.43 * sin(x * 0.342 + z * 0.18 - offset) +
          0.21 * cos(z * 0.57 - x * 0.24);
        const ridge = sin(x * 0.057 + cos(z * 0.083) + offset) + cos(z * 0.099 + x * 0.072);
        const reach = min(x, z, width - x, depth - z, shore - 5.4);
        const h = 2.65 + grade * (waves + 3.1 * smoothstep(ridge, 0.01, 1.93));
        const inset = bank(x, z);
        heights[j * cols + i] =
          max(0, h) *
          smoothstep(reach, 0, 15) *
          nearWall *
          (biome === 'storm'
            ? smoothstep(inset, 1.3, 6)
            : biome === 'fire'
              ? 0.63 + 0.37 * smoothstep(inset, -1, 6)
              : 1);
      }
    // Grade the sites before limiting the slope. Terrain and routes stay stable when a patrol is defeated.
    for (const p of terrainClearings(zone)) {
      const cx = Math.round(p.x / step),
        cz = Math.round(p.z / step);
      const level = heights[cz * cols + cx];
      for (let j = max(0, cz - 10); j < min(rows, cz + 11); j++)
        for (let i = max(0, cx - 10); i < min(cols, cx + 11); i++) {
          const blend = smoothstep((i - cx) ** 2 + (j - cz) ** 2, 7, 100);
          heights[j * cols + i] = lerp(level, heights[j * cols + i], blend);
        }
    }
    // Site grading may lift a bank into a mooring. Both landing decks share sea level.
    if (biome === 'storm') {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x = i * step,
            z = j * step;
          const dock =
            zone === 'front4'
              ? min(Math.hypot(x - 15, z - 212), Math.hypot(x - 68, z - 54), Math.hypot(x - 63, z - 60))
              : 20;
          heights[j * cols + i] *= smoothstep(bank(x, z), 0.3, 4) * smoothstep(dock, 5.1, 10);
        }
    }
    // Bound both orthogonal slopes so a cursor ray resolves to a unique point on a hillside.
    for (const direction of [1, -1]) {
      for (let t = 0; t < heights.length; t++) {
        const i = direction > 0 ? t : heights.length - t - 1;
        const prev = i - direction;
        if (direction > 0 ? i % cols > 0 : i % cols < cols - 1)
          heights[i] = min(heights[i], heights[prev] + step * 0.52);
        if (i - direction * cols >= 0 && i - direction * cols < heights.length)
          heights[i] = min(heights[i], heights[i - direction * cols] + step * 0.44);
      }
    }
  }
  return (x: number, z: number) => {
    const u = clamp(x / step, 0, cols - 1),
      v = clamp(z / step, 0, rows - 1);
    const i = min(cols - 2, Math.floor(u)),
      j = min(rows - 2, Math.floor(v));
    const k = j * cols + i,
      a = u - i,
      b = v - j;
    if (a + b <= 1) return heights[k] * (1 - a - b) + heights[k + 1] * a + heights[k + cols] * b;
    return heights[k + 1] * (1 - b) + heights[k + cols] * (1 - a) + heights[k + cols + 1] * (a + b - 1);
  };
}

const elevationFields = new Map<Zone, ReturnType<typeof heightField>>();
export function elevation(zone: Zone, x: number, z: number) {
  let field = elevationFields.get(zone);
  if (!field) {
    field = heightField(zone);
    elevationFields.set(zone, field);
  }
  return field(x, z);
}

function surfaceMaterial(zone: Zone) {
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  const clock = { value: 0 };
  material.customProgramCacheKey = () => 'north-' + zone;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.northTime = clock;
    const varying = 'varying float bank; varying vec3 lane; varying vec2 worldXZ; varying vec2 margin;\n';
    shader.vertexShader =
      varying +
      'attribute vec3 dirt; attribute float channelDepth;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n bank=channelDepth; lane=dirt; worldXZ=position.xz; margin=uv;',
      );
    shader.fragmentShader =
      varying +
      'uniform float northTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    vec3 hash = fract(floor(worldXZ.xyx * 12.0) * vec3(0.1031,0.1137,0.0973));
    hash += dot(hash,hash.yzx + 33.33);
    float grain = fract((hash.x + hash.y)*hash.z)-.5;
    float trail = margin.x + .14*grain;
    float rut = 1.0-smoothstep(.03,.16,abs(trail-.7));
    float verge = smoothstep(.96,1.45,trail);
    vec3 road = lane * (1.07-.225*rut-.31*verge);
    vec3 earth = mix(road, vColor.rgb,smoothstep(1.13,1.52,trail));
    ${
      zone === 'crypt' || zone === 'pursuit' || zone === 'castle'
        ? `
     if(${zone === 'crypt' ? 'true' : 'worldXZ.y < 51. && abs(worldXZ.x-100.) < 26.'}){
       vec2 tile = worldXZ*vec2(.51,.73);
       tile.x+=mod(floor(tile.y),2.)*.5;
       vec2 gap=abs(fract(tile)-.5);
       float line=smoothstep(.459,.492,max(gap.x,gap.y)+.015*grain);
       float nearEdge=1.-smoothstep(.0,.04,abs(gap.y-.44));
       float shade=sin(dot(floor(tile),vec2(34.56,24.132)));
       earth=mix(vColor.rgb,lane,.29*(1.-smoothstep(.85,1.13,trail)));
       earth*=1.+shade*.11+nearEdge*.14-line*.42;
       float border=abs(margin.x-1.22);
       earth=mix(earth,vec3(.56,.34,.15),.41*(1.-smoothstep(.035,.105,border)));
       ${
         zone === 'crypt'
           ? `
       vec2 delta=worldXZ-vec2(100.,91.);
       float r=length(delta);
       if(r<3.75){
         float angle=atan(delta.y,delta.x);
         float ray=pow(max(0.,cos(8.*angle)),3.);
         float spokes=step(1.15,r)*step(r,1.9+ray*1.1);
         float rings=min(abs(r-3.54),min(abs(r-3.24),abs(r-1.1)));
         vec3 brass=vec3(.65,.39,.13);
         earth=mix(earth,vec3(.035,.083,.11),.67);
         earth=mix(earth,brass,.3*spokes+.6*(1.-smoothstep(.025,.081,rings)));
       }`
           : ''
       }
     }`
        : ''
    }
    ${
      climate(zone) === 'fire'
        ? `
    if(bank<1.){
      vec2 p=worldXZ*.54+vec2(.09*sin(worldXZ.y*1.3),.12*cos(worldXZ.x*1.15));
      vec2 cell=floor(p);
      vec2 nearest=vec2(8.);
      for(int ix=-1;ix<=1;ix++)for(int iy=-1;iy<=1;iy++){
        vec2 shift=vec2(float(ix),float(iy));
        vec3 h=fract((cell+shift).xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        vec2 seed=fract((h.xx+h.yz)*h.zy);
        vec2 offset=shift+.1+.8*seed-fract(p);
        float dist2=dot(offset,offset);
        nearest=vec2(min(dist2,nearest.x),min(nearest.y,max(dist2,nearest.x)));
      }
      float crust=sqrt(nearest.y)-sqrt(nearest.x)+grain*.025;
      float fissure=(1.-smoothstep(.0,.075,crust))*smoothstep(1.53,2.4,trail);
      float heat=.61+.23*sin(dot(worldXZ,vec2(.74,.97))+northTime*1.53)+.14*sin(northTime*.8);
      vec3 basalt=vec3(.044,.027,.039)*(.96+crust*.38);
      vec3 seam=basalt+vec3(1.,.165,.008)*heat*(fissure+.14);
      earth=mix(earth,seam,(1.-smoothstep(-.4,.93,bank+grain*.29))*smoothstep(1.,1.61,trail));
    }`
        : ''
    }
    float waterline=${climate(zone) === 'storm' ? 'min(margin.y,bank)' : 'margin.y'};
    if(waterline<.85){
      float ripple=sin(worldXZ.y*2.6+cos(worldXZ.x*1.4)+northTime*1.5);
      float tide=waterline+.11*ripple+.12*sin(dot(worldXZ,vec2(.5,.71))+northTime*1.65)+.073*grain;
      float crest=1.-smoothstep(.03,.15,abs(tide+.35+.26*sin(northTime*2.1)));
      vec3 sea=mix(vec3(.016,.14,.245),vec3(.073,.52,.52),smoothstep(-6.,-.25,tide));
      float glint=sin(worldXZ.y*8.6+sin(worldXZ.x*1.2)+northTime*1.25);
      sea+=vec3(.11,.29,.26)*smoothstep(1.72,1.98,glint+ripple)*smoothstep(.4,.96,sin(worldXZ.x*3.1+worldXZ.y+sin(northTime)));
      sea*=1.+.045*ripple+.04*glint;
      sea=mix(sea,vec3(.79,.98,.91),.73*crest);
      if(bank<.85 && margin.y>.85){
        sea=mix(sea,vec3(.15,.43,.42),.34+.1*grain);
        vec2 stone=worldXZ*vec2(1.17,1.56);
        stone.x+=mod(floor(stone.y),2.)*.5;
        float gap=max(abs(fract(stone.x)-.5),abs(fract(stone.y)-.5));
        float block=1.-smoothstep(.4,.48,gap+.081*grain);
        vec3 granite=vec3(.29,.26,.24)*(.96+.17*sin(dot(floor(stone),vec2(45.,74.))));
        sea=mix(sea,granite,(1.-smoothstep(1.08,1.43,trail))*block);
      }
      earth=mix(sea,earth,smoothstep(-.15,.22,tide));
    }
    diffuseColor.rgb*=earth*(1.+grain*.073);
  `,
      );
  };
  return { material, clock };
}

export function northSurface(parent: T.Group, zone: Zone) {
  const biome = climate(zone),
    { width, depth } = bounds(zone);
  const [low, high, road, shelf, accent] = palettes[biome].map((c) => new T.Color(c));
  const sand = new T.Color(0xe4be80),
    c = new T.Color();
  const { material, clock } = surfaceMaterial(zone);
  const shadow = new T.ShadowMaterial({ opacity: 0.39, color: 0x11112a, depthWrite: false });
  const lift = (x: number, z: number) => elevation(zone, x, z);
  const bank = channelBed(zone);
  const roads = roadsFor(zone);
  if (zone === 'pursuit') roads[0].unshift({ x: 23.1, z: 145 });
  const trails = roads
    .flatMap((path) =>
      path.slice(1).map((b, i) => {
        const { x, z } = path[i],
          dx = b.x - x,
          dz = b.z - z;
        return { x, z, dx, dz, lengthSq: dx * dx + dz * dz };
      }),
    )
    .filter((s) => s.lengthSq > 0);
  function surface(left: number, top: number) {
    const segments = trails.filter(
      (s) =>
        max(s.x, s.x + s.dx) > left - 9 &&
        min(s.x, s.x + s.dx) < left + patchSize + 9 &&
        max(s.z, s.z + s.dz) > top - 9 &&
        min(s.z, s.z + s.dz) < top + patchSize + 9,
    );
    const roadAt = (x: number, z: number) => trailDistance(x, z, segments);
    const g = new T.PlaneGeometry(patchSize, patchSize, patchSize / step, patchSize / step).rotateX(
      -Math.PI / 2,
    );
    const pos = g.getAttribute('position'),
      uv = g.getAttribute('uv');
    const colors = new Float32Array(pos.count * 3),
      dirt = new Float32Array(pos.count * 3),
      beds = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = left + patchSize / 2 + pos.getX(i),
        z = top + patchSize / 2 + pos.getZ(i);
      const y = lift(x, z),
        d = roadAt(x, z);
      const dx = (lift(x + step, z) - lift(x - step, z)) / (2 * step),
        dz = (lift(x, z + step) - lift(x, z - step)) / (2 * step);
      const steep = dx * dx + dz * dz;
      const sun = clamp(1 + 0.98 * dx - 0.74 * dz - 0.61 * steep, 0.36, 1.51);
      const wave =
        sin(x * 0.231 + z * 0.14) + cos(z * 0.31 + 1.65 * cos(x * 0.21)) + sin(x * 0.56 - z * 0.71) * 0.4;
      const value = clamp(
        0.47 + 0.17 * wave + 0.12 * sin(x * 0.078 + z * 0.112) + 0.11 * sin(z * 0.92 - x * 0.38),
        0,
        1,
      );
      c.copy(low)
        .lerp(high, value)
        .lerp(shelf, 0.83 * smoothstep(steep, 0.089, 0.29));
      if (biome === 'fire' || biome === 'storm' || biome === 'ice') {
        const vein =
          sin(x * 0.27 + z * 0.095 + 1.54 * sin(z * 0.32)) +
          cos(z * 0.41 - x * 0.26) +
          0.25 * sin(x * 0.65 + z * 0.62);
        const band = smoothstep(d, 2.1, 4.75);
        c.lerp(accent, band * smoothstep(vein, 1.6, 2.13) * 0.81);
        if (biome === 'storm') c.lerp(sand, smoothstep(-vein, 0.94, 2.2) * 0.73);
      } else if (biome === 'amber') c.lerp(accent, 0.48 * smoothstep(wave, 0.79, 2.3));
      const edge = min(x, z, width - x, depth - z);
      const coastX = zone === 'pursuit' ? shoreDistance(x, z) : 50;
      const shore = min(edge, coastX) - 0.46 * max(0, 1 - abs(edge - coastX) / 5) ** 2;
      const bed = bank(x, z);
      if (biome === 'storm') c.lerp(sand, 0.89 * (1 - smoothstep(bed + wave * 0.21, 0, 1.88)));
      if (shore < 4 && biome !== 'tomb')
        c.lerp(biome === 'fire' ? shelf : sand, 1 - smoothstep(shore + wave * 0.4, 1, 4));
      if ((zone === 'castle' || zone === 'pursuit') && z < 52 && abs(x - 100) < 27) c.setHex(0x687076);
      const shade = sun * (1 + 0.069 * sin(x * 137.1 - z * 281.98));
      c.multiplyScalar(shade).toArray(colors, i * 3);
      c.copy(road)
        .multiplyScalar(shade * (0.95 + 0.071 * wave))
        .toArray(dirt, i * 3);
      const coast = biome === 'tomb' ? 50 : shore;
      const pavement = zone === 'crypt' || ((zone === 'castle' || zone === 'pursuit') && z < 52);
      uv.setXY(i, pavement ? d : d + sin(x * 1.72 - z * 1.01) * 0.088, min(6, coast));
      beds[i] = bed;
      pos.setXYZ(i, x, y - 0.06 - 0.8 * smoothstep(-coast, 0.02, 1.6), z);
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.setAttribute('dirt', new T.BufferAttribute(dirt, 3));
    g.setAttribute('channelDepth', new T.BufferAttribute(beds, 1));
    g.computeVertexNormals();
    const receiver = new T.Mesh(g, shadow);
    receiver.receiveShadow = true;
    receiver.position.y = 0.006;
    parent.add(new T.Mesh(g, material), receiver);
    return roadAt;
  }
  return { surface, clock, lift };
}

export function terrainClearings(zone: Zone) {
  const footprints =
    zone === 'pursuit'
      ? [
          [38, 130],
          [65, 115],
          [93, 105],
          [94, 79],
          [115, 94],
          [57, 124],
          [129, 108],
          [34, 145],
        ]
      : ['crypt', 'mage', 'engineer', 'dragon'].includes(zone)
        ? [
            [100, 18],
            [88, 62],
            [103, 49],
            [117, 45],
            [93, 35],
            [114, 69],
            [89, 84],
            [107, 84],
            [95, 75],
            [82, 73],
          ]
        : [];
  return [...northGroundClearings(zone), ...footprints.map(([x, z]) => ({ x, z }))];
}
