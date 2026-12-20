import * as T from 'three';
import { Actor } from './actors';
import { bake, box, dispose, glow, group, rock, rod, taper } from './geometry';
import { traveler } from './kingdomPeople';
import { dust, randomSequence } from './scenery';

const { sin, cos, PI } = Math;
const fade = T.MathUtils.smootherstep;
const slate = '#282d50',
  basalt = '#414561',
  bronze = '#be8050',
  gold = '#ffbc62';
const sealColors = ['#52f0da', '#ff8847', '#8ccaff', '#cf8cff'];

function tomb(scene: T.Scene) {
  const chamber = group(scene);
  const random = randomSequence(80253);
  const halo = group(chamber, 1.28, 4.12, -4.85);
  for (let i = 0; i < 32; i++) {
    const arc = group(halo);
    arc.rotation.z = (i * PI) / 16;
    box(arc, i % 2 ? slate : basalt, 0, 3.79, 0, 0.72, 0.49, 0.71);
    for (const r of [3.58, 4.03]) box(arc, bronze, 0, r, 0.37, 0.81, 0.084, 0.11);
    rock(arc, i % 4 === 0 ? '!#ffdc80' : gold, 0, 3.79, 0.38, 0.11, 0.17, 0.1, true);
    if (i % 4 === 0) rock(arc, bronze, 0, 4.52, 0, 0.32, 0.83, 0.22, true);
  }
  for (let x = -6; x <= 6; x++) {
    for (let z = -5; z <= 9; z++)
      box(
        chamber,
        [basalt, '#373d5a', '#252e4d'][Math.floor(random() * 3)],
        x * 1.56,
        -0.21,
        z * 1.56,
        1.54,
        0.4,
        1.54,
      );
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const col = group(chamber, 1.24 + s * (5.76 + 0.65 * i), 0, 2.4 * i - 6.24);
      taper(col, slate, 0, 5, 0, 0.72, 0.63, 10, 8);
      for (const y of [0.24, 0.71, 5.3, 5.62, 9.1]) {
        taper(col, basalt, 0, y, 0, 0.96, 0.91, 0.31, 8);
        taper(col, bronze, 0, y + 0.16, 0, 0.94, 0.97, 0.08, 8);
      }
      const torch = group(col, -0.45 * s, 2.4, 0.77);
      rod(torch, bronze, [0, -0.5, -0.52], [0, 0, 0], 0.08);
      taper(torch, gold, 0, 0, 0, 0.11, 0.36, 0.28);
      rock(torch, '!#ffaa39', 0, 0.43, 0, 0.17, 0.42, 0.17, true);
      rock(torch, '!#fff29a', 0, 0.22, 0.1, 0.18, 0.26, 0.14);
      glow(torch, '#ff7519', 0, 0.44, 0.25, 2.65);
    }
    const banner = group(chamber, s * 4.62 + 1.22, 5.6, -5.32);
    box(banner, '#74244c', 0, -0.64, 0, 1.35, 3.62, 0.08);
    box(banner, bronze, 0, 1.14, 0, 1.9, 0.11, 0.18);
    for (const side of [-1, 1]) {
      box(banner, bronze, side * 0.54, -0.61, 0.054, 0.04, 3.54, 0.05);
      rock(banner, gold, 0.27 * side, -0.29, 0.08, 0.11, 0.51, 0.08, true).rotation.z = -side * 0.54;
    }
    rock(banner, gold, 0, -0.57, 0.08, 0.2, 0.8, 0.09, true);
  }
  const plinth = group(chamber, 1.28, 0, -1.03);
  for (const [r, h, y, c] of [
    [3.48, 0.23, 0.1, slate],
    [3.21, 0.18, 0.31, basalt],
    [2.91, 0.08, 0.41, bronze],
    [2.82, 0.09, 0.49, slate],
  ] as const)
    taper(plinth, c, 0, y, 0, r, r, h, 12);
  for (const [w, h, y, c] of [
    [4.1, 0.16, 0.6, bronze],
    [3.99, 0.86, 1.07, basalt],
    [4.23, 0.21, 1.51, slate],
    [4.18, 0.076, 1.64, bronze],
  ] as const)
    box(plinth, c, 0, y, 0, w, h, 1.65 + w * 0.1);
  for (let i = -3; i <= 3; i++) {
    rock(plinth, bronze, i * 0.55, 1.08, 1.024, 0.25, 0.38, 0.08, true);
    rock(plinth, '!#77f9ff', i * 0.55, 1.08, 1.1, 0.11, 0.24, 0.06, true);
  }
  for (let i = 0; i < 52; i++) {
    const a = i * 2.4;
    const x = (3.53 + random()) * sin(a),
      z = (3.53 + random()) * cos(a);
    if (x < -2.52 && z > 0) continue;
    const c = group(plinth, x, 0, z);
    const h = random() * 0.51 + 0.17;
    taper(c, '#f3d9ac', 0, h * 0.5, 0, 0.079, 0.074, h, 5);
    rock(c, '!#ffe67c', 0, h + 0.086, 0, 0.048, 0.123, 0.048, true);
    glow(c, '#f97032', 0, h + 0.11, 0.08, 0.49);
  }
  bake(chamber);
}

function apparition(scene: T.Scene) {
  const spirit = group(scene, 1.28, 1.74, -1);
  spirit.scale.setScalar(1.34);
  spirit.rotation.y = -0.71;
  const speak = traveler(spirit, 'king', 'spirit');
  const ghost = new T.MeshBasicMaterial({ vertexColors: true, transparent: true });
  const tint = new T.Color(),
    aura = new T.Color('#2efada');
  spirit.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const color = node.geometry.getAttribute('color');
    if (!color) return;
    // The traveler's rigid pieces were individually baked. Tint just this apparition.
    for (let j = 0; j < color.count; j++) {
      tint.fromBufferAttribute(color, j);
      const luminance = 0.3 * tint.r + 0.6 * tint.g + 0.1 * tint.b;
      if (tint.r > 0.75 && tint.b < 0.24) tint.setRGB(1, 0.83, 0.35);
      else tint.setRGB(luminance * 0.67, 0.03 + luminance * 1.19, 0.16 + luminance * 1.5).lerp(aura, 0.15);
      color.setXYZ(j, tint.r, tint.g, tint.b);
    }
    node.material = ghost;
  });
  const light = glow(spirit, '#35f9da', 0.07, 1.37, -0.51, 6);
  const soul = glow(spirit, '#66ffdd', 0, 0, 0, 3.5);
  return (time: number, arrival: number, reveal: number) => {
    spirit.position.y = 0.18 + 1.85 * arrival + 0.14 * sin(1.9 * time) - reveal * 1.81;
    spirit.visible = arrival > 0 && reveal < 0.998;
    ghost.opacity = arrival * (1 - reveal) * 0.91;
    light.material.opacity = 0.48 * ghost.opacity;
    soul.material.opacity = 0.91 * ghost.opacity;
    speak(time, 0, { reach: fade(time, 4.3, 6.1), gaze: 0.41 });
  };
}

export function tombScene() {
  const scene = new T.Scene();
  scene.background = new T.Color('#11112a');
  const fog = new T.Fog('#191537', 15, 41);
  scene.fog = fog;
  scene.add(new T.HemisphereLight('#a2c6fc', '#9c5e74', 1.12));
  const beam = new T.DirectionalLight('#fdbb80', 1.59);
  beam.position.set(6, 8, 8);
  scene.add(beam);
  const shimmer = new T.PointLight('#3bfedf', 24, 12);
  shimmer.position.set(1.24, 2.57, 0);
  scene.add(shimmer);
  const gleam = glow(scene, '#41f9df', 1.28, 3.75, -4.73, 9);
  tomb(scene);
  return { scene, fog, shimmer, gleam };
}

export function vision() {
  const { scene, fog, shimmer, gleam } = tombScene();
  const yan = group(scene, -2.37, 0.018, 1.42);
  yan.rotation.y = 1.98;
  const pose = traveler(yan, 'player', 'stage');
  const king = apparition(scene);
  const dragon = new Actor('dragon', true);
  const shade = group(scene, 1.32, 1.13, -2.06);
  shade.add(dragon.root);
  const seals = sealColors.map((c) => {
    const orb = group(scene);
    for (const s of [-1, 1]) rock(orb, gold, 0, s * 0.48, 0, 0.19, 0.26, 0.19, true);
    rock(orb, '!' + c, 0, 0, 0, 0.35, 0.66, 0.34, true);
    rock(orb, '!#fffae5', -0.06, 0.15, 0.25, 0.064, 0.16, 0.05, true);
    const spark = glow(orb, c, 0, 0, 0, 1.85);
    bake(orb);
    return { orb, spark };
  });
  const blessing = glow(scene, '#edbc65', -1.97, 1.7, 1.49, 3.3);
  const motes = dust(scene, 1100, 580, 184, '#76fcec');
  motes.scale.setScalar(0.016);
  const eye = new T.PerspectiveCamera(42, 1, 0.1, 82);
  function draw(renderer: T.WebGLRenderer, t: number) {
    const arrival = fade(t, 0.2, 3.6),
      reveal = fade(t, 10.1, 12.6);
    const glowUp = fade(t, 5.89, 8.15);
    const chosen = fade(t, 14.19, 16.8);
    const departing = fade(t, 15.88, 17.56);
    const threat = reveal * (1 - departing);
    const aspect = innerWidth / innerHeight;
    const focus = fade(t, 2, 6.5) * (1 - reveal);
    const distance = Math.max(12.37 - focus * 1.68 + threat * 2.18, (12.36 + threat * 2.4) / aspect);
    fog.near = distance + 2;
    fog.far = distance + 28;
    eye.aspect = aspect;
    eye.position.set(-2.39 + 4.55 * fade(t, 0, 16), 3.55 + threat, distance);
    eye.lookAt(0.12 + focus * 0.39, 2.42 + focus * 0.61 + threat * 0.68, 0);
    eye.updateProjectionMatrix();
    pose(t, 0, { reach: fade(t, 5.4, 7.3) * (1 - departing), gaze: -0.21 * arrival - 0.11 * threat });
    king(t, arrival, reveal);
    shade.visible = threat > 0.015;
    shade.scale.setScalar(Math.max(0.0001, 0.057 * threat));
    shade.rotation.y = -0.39 + 0.15 * cos(t * 2);
    dragon.animate(t, 'spell', 0.46 + 0.25 * sin(t * 2.6), false);
    shimmer.color.setRGB(0.12 + threat * 0.87, 0.96 - threat * 0.81, 0.92 - threat * 0.83);
    shimmer.intensity = 4 + 56 * arrival + 12 * cos(2 * t);
    shimmer.position.y = 2.57 + threat;
    gleam.material.color.copy(shimmer.color);
    gleam.material.opacity = 0.76 * arrival;
    seals.forEach(({ orb, spark }, i) => {
      const phase = i * 0.5 * PI + 0.57 * t;
      orb.position.set(1.28 + 3.16 * sin(phase), 3.89 + 1.85 * cos(phase), -0.02 + 1.7 * sin(phase * 2));
      orb.position.lerp(blessing.position, chosen);
      orb.scale.setScalar(Math.max(0.001, glowUp * (1 - chosen)));
      orb.rotation.y = t * 1.68 + i;
      spark.material.opacity = 0.6 + 0.19 * cos(i + 3 * t);
    });
    blessing.material.opacity = fade(t, 15.11, 16.81) * (1 - 0.68 * departing);
    motes.position.set(0, -1 + 0.37 * sin(1.5 * t), 2);
    renderer.render(scene, eye);
  }
  return { draw, destroy: () => dispose(scene) };
}
