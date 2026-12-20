import { batteries } from '../core/krom';
import { wallTarget } from './catapultMotion';
import * as T from 'three';
import { newNorth } from '../core/north';
import { getEquipmentVisual } from '../core/equipment';
import { roster } from '../core/roster';
import { Actor } from './actors';
import { daylight } from './daylight';
import { bake, dispose, glow, group, rock, rod, taper } from './geometry';
import { traveler } from './kingdomPeople';
import { fires } from './kromEffects';
import { kromFortress, siegeEngine } from './kromFortress';
import { kromSiege, pennant } from './kromSiege';
import { elevation, paintNorth } from './northTerrain';
import { tombScene } from './northVision';
import { dust, randomSequence, shadow } from './scenery';

type Chapter = 'siege' | 'passage' | 'victory';
type Shot = (t: number, eye: T.PerspectiveCamera) => void;
const { sin, cos, PI, max } = Math;
const { smoothstep: step, smootherstep: ease, lerp } = T.MathUtils;

function frame(
  eye: T.PerspectiveCamera,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  width: number,
) {
  const narrow = 1 - step(eye.aspect, 0.55, 1.3);
  eye.fov = 42 + 20 * narrow;
  const scale = max(1, width / (2 * Math.hypot(dx, dy, dz) * eye.aspect * Math.tan((eye.fov * PI) / 360)));
  eye.position.set(x + dx * scale, y + dy * scale, z + dz * scale);
  eye.lookAt(x, y, z);
  eye.updateProjectionMatrix();
}

function minions(scene: T.Scene, party: string[]) {
  return party.map((id, i) => {
    const anchor = group(scene);
    const model = new Actor(id, false, getEquipmentVisual(roster.getState(id)?.equipment));
    model.root.scale.setScalar(0.022);
    anchor.add(model.root);
    const shade = shadow(anchor, 0.8);
    shade.position.y = 0.024;
    return (t: number, x: number, z: number, yaw: number, run = 0, lift = 0, base = 0, cast = 0) => {
      anchor.position.set(x, base, z);
      anchor.rotation.y = yaw;
      model.root.position.y = lift;
      shade.material.opacity = 0.49 - 0.36 * lift;
      model.animate(
        t + i * 0.37,
        cast > 0 && cast < 1 ? 'spell' : null,
        cast,
        false,
        undefined,
        t * 12 + i * 1.73,
        run,
      );
    };
  });
}

function briefing(scene: T.Scene, party: string[], rear: string[]): Shot {
  const camp = newNorth();
  camp.group = party;
  camp.rear = rear;
  const wind = kromSiege(scene, camp, (x, z) => elevation('pursuit', x, z));
  const destination = new T.Vector3(0, wallTarget.y, wallTarget.z);
  const engines = batteries.map(({ x }) => siegeEngine(group(scene, x, 0, 68)));
  const yan = group(scene);
  const pose = traveler(yan, 'player', 'stage');
  const squads = [minions(scene, party), minions(scene, rear)];
  return (t, eye) => {
    wind(t);
    engines.forEach((engine) => engine(t, false, destination));
    const turn = ease(t, 6.18, 7.14);
    const depart = ease(t, 6.6, 10.22);
    yan.position.set(100 + 11.8 * depart, 0, 79.18 - 2.03 * depart);
    yan.rotation.y = -0.63 + 0.81 * step(t, 3.8, 5.6) + 1.55 * turn;
    pose(t, step(t, 6.66, 7.74), { reach: step(t, 2.1, 3.32) - step(t, 5.4, 6.53) });
    squads.forEach((squad, row) =>
      squad.forEach((move, i) => {
        const s = row === 0 ? -1 : 1;
        const delay = t - 0.11 * (i % 3);
        const u = ease(delay, 6.25, 10.28);
        const run = step(delay, 6.31, 7.6);
        const x = 100 + s * (1.9 + (i % 3) * 1.61) + u * (row ? 4.71 : -0.88);
        const z = 80.11 + 0.41 * (i % 3) + Math.floor(i / 3) * 1.42 - u * (row ? 1.57 : 8.85);
        const yaw = lerp(-s * 1.96, row ? -4.37 : 3.26, ease(delay, 5.95, 6.94));
        move(t, x, z, yaw, run, 0, elevation('pursuit', x, z));
      }),
    );
    if (t < 2.8) {
      const pan = t / 2.8;
      frame(eye, 100, 4.4, 55, -16 + 14 * pan, 12 - 3 * pan, 49 - 10 * pan, 32);
    } else {
      const swing = ease(t, 2.8, 6.93),
        pull = ease(t, 6.5, 9.74);
      const rise = (1 - step(eye.aspect, 0.46, 0.99)) * 2.4 * (1 - pull);
      frame(
        eye,
        100 + 2.42 * pull,
        1.13 + 0.32 * pull,
        80.34 - 4.38 * pull,
        -2.57 + 3.46 * swing,
        2.37 + 0.66 * swing + 7.13 * pull + rise,
        11.86 - 1.11 * swing + 5.73 * pull,
        12.41 + 8.08 * pull,
      );
    }
  };
}

function signal(scene: T.Scene, party: string[]): Shot {
  const squad = minions(scene, party);
  const tower = group(scene, 91.73, 7.25, 50.71);
  for (const [h, r, color] of [
    [0.09, 0.73, '#573133'],
    [0.47, 0.45, '#332637'],
    [0.74, 0.75, '#ad6635'],
    [1, 0.89, '#ffb347'],
  ] as const)
    taper(tower, color, 0, h, 0, r, r, h === 0.47 ? 0.8 : 0.21);
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4;
    rod(tower, '#682c20', [cos(a) * 0.58, 0.89, sin(a) * 0.58], [cos(a) * -0.16, 1.56, sin(a) * -0.16], 0.14);
  }
  bake(tower);
  const flame = group(tower, 0, 1.11);
  const light = new T.PointLight(0xff8238, 0, 9);
  flame.add(light);
  light.position.y = 1.44;
  const ignite = fires(flame, [{ x: 0, y: 0, z: 0, size: 1.29, smoke: true }]);
  const spark = glow(tower, '#fff693', 0, 1.46, 0.12, 6);
  return (t, eye) => {
    const rise = step(t, 0.66, 1.34);
    ignite(t);
    flame.scale.setScalar(0.001 + rise);
    light.intensity = (42 + 11 * cos(t * 13)) * rise;
    spark.material.opacity = step(t, 0.57, 0.97) - step(t, 1.12, 1.82);
    squad.forEach((move, i) => {
      if (!i) move(t, 90.13, 50.99, 1.35, 0, 0, 7.27, step(t, 0.12, 1.31));
      else move(t, 95.46 + i * 1.37, 48.5, 1.66, 0);
    });
    const up = ease(t, 0.81, 4.11);
    frame(
      eye,
      91.13,
      8.69 + 0.67 * up,
      50.4,
      -3.18 + 4.41 * up,
      2.77 + 2.67 * up,
      6.89 + 5.33 * up,
      5.78 + 3.56 * up,
    );
  };
}

function passage(rear: string[]) {
  const { scene, fog, shimmer, gleam } = tombScene();
  const yan = group(scene);
  const gesture = traveler(yan, 'player', 'stage');
  const squad = minions(scene, rear);
  function draw(t: number, eye: T.PerspectiveCamera) {
    const approach = ease(t, 3.05, 6.89);
    const listen = step(t, 5.9, 7.15);
    const run = 1 - step(t, 5.42, 6.88);
    yan.position.set(-2.87 + 0.33 * approach, 0, 6.27 - 4.68 * approach);
    yan.rotation.y = 2.86 - 0.75 * listen;
    gesture(t, run * 0.73, { gaze: listen * 0.43 });
    squad.forEach((move, i) => {
      const x = [-4.57, 0.14, 2.62, 4.78, -1.24][i % 5];
      const z = 3.21 + (5 - Math.abs(x)) * 0.36 + Math.floor(i / 5) * 1.74 + 3.34 * (1 - approach);
      move(t, x, z, Math.atan2(1.28 - x, -1 - z), run * 0.76);
    });
    shimmer.intensity = 15 + 11 * listen + 12 * cos(t * 8);
    gleam.material.opacity = 0.46 + 0.23 * sin(t * 4);
    frame(
      eye,
      0.13,
      1.82,
      4.68 - 1.98 * approach,
      4.33 - 3.1 * approach,
      4.03,
      13.43 - 1.51 * approach,
      13.4,
    );
    fog.near = eye.position.z + 1;
    fog.far = fog.near + 29;
  }
  return { scene, draw };
}

function colors(scene: T.Scene) {
  const standard = group(scene, 97.18, 0, 31.09);
  rod(standard, '#573536', [0, 0, 0], [0, 9.89, 0], 0.109);
  for (const [h, r] of [
    [0.23, 0.8],
    [0.66, 0.47],
    [1.07, 0.23],
    [6.76, 0.14],
    [9.63, 0.19],
  ])
    taper(standard, '#eca854', 0, h, 0, r, r, 0.26);
  rock(standard, '#ffe182', 0, 10.13, 0, 0.24, 0.54, 0.24, true);
  bake(standard);
  const old = group(standard),
    next = group(standard);
  const red = pennant(old, '#a0293e', 6.9);
  const blue = pennant(next, '#0c8e96', 6.9);
  const flash = glow(standard, '#fff2a1', 0, 10.13, 0, 3.8);
  return (t: number) => {
    const down = ease(t, 0.51, 2.4);
    const raised = ease(t, 1.63, 3.77);
    old.position.y = 9.54 - 7.56 * down;
    old.scale.setScalar(1 - ease(t, 1.45, 2.35));
    old.visible = down < 1;
    next.position.y = 1.98 + 7.56 * raised;
    next.scale.setScalar(ease(t, 1.63, 2.57));
    next.visible = raised > 0;
    red(t);
    blue(t + 0.58);
    flash.material.opacity = step(t, 3.1, 3.6) - step(t, 3.6, 4.04);
  };
}

function petals(scene: T.Scene) {
  const random = randomSequence(94);
  const petals = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.5 }),
    202,
  );
  const ink = new T.Color();
  const flakes = Array.from({ length: petals.count }, (_, i) => {
    petals.setColorAt(i, ink.setHex([0xffe491, 0xff963a, 0x4fe9c8, 0xff6968][i % 4]));
    return {
      x: random() * 25 - 12.5,
      z: random() * 13 - 7,
      fall: random() * 4 + 1.3,
      delay: random() * 2.9,
      phase: random() * PI * 2,
    };
  });
  const m = new T.Object3D();
  petals.frustumCulled = false;
  scene.add(petals);
  return (time: number) => {
    flakes.forEach(({ x, z, fall, delay, phase }, i) => {
      const t = max(0, time - 4.11 - delay);
      m.position.set(
        100 + x + sin(t * 3 + phase) * 1.31,
        max(0.064, 10 - t * fall),
        35 + z + 0.5 * sin(t * 4.22),
      );
      m.rotation.set(phase + t * 4, 1.8 * t + phase, t * 3);
      m.scale.set(0.12, 0.21, 0.019);
      m.updateMatrix();
      petals.setMatrixAt(i, m.matrix);
    });
    petals.visible = time >= 4.11;
    petals.instanceMatrix.needsUpdate = true;
  };
}

function reunion(scene: T.Scene, party: string[], rear: string[]): Shot {
  const squads = [minions(scene, party), minions(scene, rear)];
  // Keep the entire line in shot even for a five-to-one split.
  const center = 100 + (party.length - rear.length) * 0.81;
  const raise = colors(scene);
  const cheer = petals(scene);
  const yan = group(scene);
  const gesture = traveler(yan, 'player', 'stage');
  return (t, eye) => {
    raise(t);
    cheer(t);
    const advance = ease(t, 3.35, 7.44);
    const celebrate = step(t, 7.08, 7.64) - step(t, 8.52, 9.18);
    const leave = step(t, 2.67, 3.85);
    yan.position.set(lerp(98.13, center, advance), 0, 31.98 + 2.98 * advance);
    const direction = Math.atan2(center - 98.13, 2.98);
    yan.rotation.y =
      lerp(-2.2, direction, leave) - (direction + 0.54) * step(t, 5.24, 6.99) + 0.61 * step(t, 7.12, 8.35);
    gesture(t, step(t, 3.34, 4.65) - step(t, 5.8, 7.32), {
      reach: (1 - leave) * (0.78 + 0.3 * sin(t * 7)),
      cheer: celebrate,
      hop: max(0, 1 - ((t - 7.77) / 0.24) ** 2),
    });
    squads.forEach((squad, row) =>
      squad.forEach((move, i) => {
        const s = row === 0 ? -1 : 1;
        const arrive = ease(t, 3.42 + i * 0.08, 7.19 + i * 0.08);
        const x = center + s * (1.73 + 1.62 * i + (1 - arrive) * 6.81);
        const z = 35.8 - (0.64 * Math.abs(center + s * (1.73 + 1.62 * i) - 100)) / 1.62 + 0.68;
        const salute = max(0, 1 - ((t - 7.92 - i * 0.13 - row * 0.11) / 0.27) ** 2);
        move(t, x, z, -s * (1.57 - 1.11 * ease(t, 6.39, 7.69)), step(1 - arrive, 0.01, 0.27), salute * 0.53);
      }),
    );
    if (t < 4.1) {
      const follow = ease(t, 0.51, 2.06) - ease(t, 2.06, 3.77);
      frame(
        eye,
        100.24 - 1.57 * follow,
        7.81 - 5.11 * follow,
        31.3,
        -4.65 + 2.42 * t,
        -2.16 + 0.48 * t + 2.32 * follow,
        9.61,
        8.41,
      );
    } else {
      const push = ease(t, 4.1, 9.74);
      frame(
        eye,
        100,
        2.88 - 1.62 * push,
        35.27,
        1.96 - 2.42 * push,
        5.99 - 4.54 * push,
        11.93 - 2.28 * push,
        18.43 - 6.57 * push,
      );
    }
  };
}

export function kromCinema(chapter: Chapter, party: string[], rear: string[]) {
  const scene = new T.Scene();
  scene.fog = new T.Fog('#acc2da', 51, 127);
  const terrain = group(scene);
  const map = paintNorth(terrain, 'pursuit', []);
  const fort = kromFortress(group(terrain, 100, 0, 50), chapter === 'victory');
  const breaches = chapter === 'siege' ? [] : [0, 1, 2];
  const outside =
    chapter === 'siege'
      ? briefing(scene, party, rear)
      : chapter === 'passage'
        ? signal(scene, party)
        : reunion(scene, party, rear);
  const inside = chapter === 'passage' ? passage(rear) : undefined;
  const stars = dust(scene, 2550, 610, 281, '#eee8ff');
  stars.scale.setScalar(0.091);
  stars.position.set(100, 8, -27);
  const peaks = group(scene);
  const rand = randomSequence(618);
  for (let i = 0; i < 38; i++) {
    const height = 20 + rand() * 39;
    const spire = taper(
      peaks,
      '!#7396b4',
      -52 + 8 * i,
      height * 0.42,
      -32 - rand() * 19,
      height * 0.91,
      0,
      height,
      6,
    );
    spire.rotation.z = (rand() - 0.5) * 0.51;
  }
  bake(peaks);
  const light = daylight(scene, { terrain, range: peaks, stars });
  const focus = new T.Vector3(100, 2, chapter === 'siege' ? 65 : chapter === 'passage' ? 50 : 35);
  const eye = new T.PerspectiveCamera(42, 1, 0.1, 236);
  const fill = new T.DirectionalLight('#ffdf9a', 1.25);
  fill.position.set(-5, 5, 5);
  scene.add(fill);
  function draw(renderer: T.WebGLRenderer, t: number) {
    eye.aspect = innerWidth / innerHeight;
    if (inside && t >= 3.45) {
      inside.draw(t, eye);
      renderer.render(inside.scene, eye);
      return;
    }
    map(t, focus);
    fort(t, breaches);
    outside(t, eye);
    const night = light(renderer.domElement, false, focus);
    fill.intensity = 0.42 + night * 1.1;
    const shadowed = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = true;
    try {
      renderer.render(scene, eye);
    } finally {
      renderer.shadowMap.enabled = shadowed;
    }
  }
  function destroy() {
    map.release();
    scene.traverse((node) => {
      if (node instanceof T.InstancedMesh) node.dispose();
      if (node instanceof T.DirectionalLight) node.shadow.dispose();
    });
    dispose(scene);
    if (inside) dispose(inside.scene);
  }
  return { draw, destroy };
}
