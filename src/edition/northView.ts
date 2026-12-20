import { parts } from '../core/forging';
import { frontLandmarks } from './frontLandmarks';
import { frontLayout } from '../core/northSites';
import { longboat } from './northVoyage';
import * as T from 'three';
import type { Point } from '../core/kingdom';
import { regionNumber, type North } from '../core/north';
import { northEnemies } from '../core/northBattles';
import { siege, type Site } from '../core/northSites';
import { roster } from '../core/roster';
import { getEquipmentVisual } from '../core/equipment';
import { Actor } from './actors';
import { traveler } from './kingdomPeople';
import { bake, box, dispose, glow, group, rock, taper } from './geometry';
import { daylight } from './daylight';
import { shadow } from './scenery';
import { elevation, paintNorth } from './northTerrain';
import { kromFortress, siegeEngine } from './kromFortress';
import { catapultImpact } from './catapultMotion';

const tilt = 0.76;
const { sin, cos, tan } = Math;
type Animation = (t: number, speed: number) => void;
function pawn(parent: T.Group, id: string, enemy: boolean): Animation {
  const visual = getEquipmentVisual(roster.getState(id)?.equipment);
  const a = new Actor(id, enemy, visual);
  a.root.scale.setScalar(id === 'dragon' ? 0.053 : enemy ? 0.023 : 0.022);
  parent.add(a.root);
  const shade = shadow(parent, 1);
  shade.position.y = 0.045;
  return (t, speed) => a.animate(t, null, 0, false, undefined, t * 14, speed);
}
function ring(p: T.Object3D, r: number, color: string) {
  const disc = new T.Mesh(
    new T.RingGeometry(r - 0.09, r, 44),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  );
  p.add(disc);
  disc.position.y = 0.07;
  disc.rotation.x = -Math.PI / 2;
  return disc;
}
export function northView(renderer: T.WebGLRenderer, n: North, sites: Site[]) {
  const zone = n.zone;
  const height = (x: number, z: number) => elevation(zone, x, z);
  const scene = new T.Scene();
  scene.background = new T.Color('#23566c');
  const terrain = group(scene);
  paintNorth(terrain, zone, sites);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 330);
  const focus = new T.Vector3(),
    v = new T.Vector3();
  const animations: Animation[] = [];
  if (regionNumber(zone)) animations.push(frontLandmarks(terrain, n, frontLayout(regionNumber(zone)), height));
  if (zone === 'pursuit') {
    const boat = group(scene, 15, -0.82, 149.5);
    boat.scale.setScalar(0.68);
    boat.rotation.y = -0.12;
    const flap = longboat(boat);
    animations.push((t) => {
      boat.position.y = -0.82 + 0.062 * sin(t * 1.35);
      boat.rotation.x = 0.025 * sin(t * 1.61);
      flap(t);
    });
  }
  const leader = group(scene);
  const party = siege(n)
    ? n.group
    : n.zone === 'crypt' || (n.zone === 'pursuit' && n.wins.includes('crypt'))
      ? n.rear
      : [];
  if (!siege(n)) animations.push(traveler(leader, 'player', 'stage'));
  party.forEach((id, i) => {
    const slot = i + (siege(n) ? 0 : 1);
    const model = group(
      leader,
      slot ? (slot % 2 ? 1 : -1) * 1.24 : 0,
      0,
      slot ? -1.35 * Math.ceil(slot / 2) : 0,
    );
    animations.push(pawn(model, id, false));
  });
  ring(leader, 1.22, '#ffec96');
  const localLight = new T.PointLight(0xffaf54, 0, 9);
  scene.add(localLight);
  if (zone === 'pursuit' || zone === 'castle') {
    const update = kromFortress(group(terrain, 100, 0, 50), zone === 'castle');
    animations.push((t) => update(t, n.breaches, n.position.x - 100, n.position.z - 50));
    if (siege(n))
      for (let i = 0; i < 3; i++) {
        const tick = siegeEngine(group(terrain, 82 + 18 * i, 0, 68));
        const target = new T.Vector3(0, 3, -18);
        animations.push((t) => tick(t, n.breaches.includes(i) || shot?.index === i, target));
      }
  }
  let shot:
    | { index: number; start?: number; hitAt?: number; impact: () => void; done: () => void }
    | undefined;
  function fire(index: number, impact: () => void) {
    return new Promise<void>((done) => {
      shot = { index, impact, done };
    });
  }
  const objects = sites.map((site) => {
    const p = group(scene);
    const poses: Animation[] = [];
    const home = { x: site.x, z: site.z };
    if (site.kind === 'battle') {
      const foes = northEnemies(site.id);
      for (const [i, id] of foes.slice(0, 3).entries()) {
        const actor = group(p, i ? (i === 1 ? -1.28 : 1.28) : 0, 0, i ? -1.17 : 0.39);
        poses.push(pawn(actor, id, true));
      }
      ring(p, 1.8, '#ff8b67');
    } else if (site.kind === 'talk') {
      poses.push(
        traveler(
          p,
          site.id === 'vision'
            ? 'king'
            : site.id === 'mage'
              ? 'lady'
              : site.id === 'engineer'
                ? 'engineer'
                : 'villager',
          site.id === 'vision' ? 'spirit' : 'stage',
        ),
      );
      ring(p, 1.16, '#7bf4db');
    } else if (site.id === 'parcel') {
      ring(p, 1.15, '#ffdb69');
      glow(p, '#ffb434', 0, 1, 0, 3.4, 0.5);
    } else if (site.kind === 'cache') {
      for (const i of [-1, 0, 1]) {
        const crystal = rock(
          p,
          site.material ? parts[site.material][2] : '#ffce61',
          i * 0.43,
          0.56,
          0,
          0.39,
          i ? 0.68 : 1.16,
          0.41,
          true,
        );
        crystal.rotation.z = -i * 0.5;
      }
      glow(p, site.material ? parts[site.material][2] : '#ffaf33', 0, 0.86, 0, 3, 0.6);
      bake(p);
    } else if (site.kind !== 'engine') {
      taper(p, '#40354e', 0, 0.29, 0, 1.19, 0.9, 0.57, 9);
      taper(p, '#ecad57', 0, 0.61, 0, 1.05, 1.04, 0.16, 9);
      const jewel = group(p);
      rock(jewel, '!#89ead7', 0, 0, 0, 0.41, 0.8, 0.41, true);
      box(jewel, '#ffcc6f', 0, 0, 0, 0.14, 0.12, 1.17);
      glow(p, '#4efacd', 0, 1.7, 0, 4, 0.46);
      bake(jewel);
      bake(p);
      poses.push((t) => {
        jewel.position.y = 1.82 + sin(t * 2) * 0.13;
        jewel.rotation.y = t;
      });
    }
    return { p, site, poses, home };
  });
  const lighting = daylight(scene, { terrain });
  const cursor = group(scene);
  ring(cursor, 0.67, '#ffff94');
  const dots = Array.from({ length: 18 }, () => ring(scene, 0.14, '#ffe68e'));
  let span = 26,
    zoom = 1;
  function ground(x: number, y: number): Point {
    const wx = focus.x + ((x - innerWidth / 2) * span) / innerHeight;
    const flat = focus.z + ((y - innerHeight / 2) * span) / (innerHeight * sin(tilt)) - focus.y / tan(tilt);
    let z = flat;
    for (let i = 0; i < 9; i++) z = flat + height(wx, z) / tan(tilt);
    return { x: wx, z };
  }
  function project(p: Point, h: number) {
    v.set(p.x, height(p.x, p.z) + h, p.z).project(camera);
    return { x: ((1 + v.x) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 };
  }
  const front = regionNumber(zone);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function draw(time: number, heading: number, speed: number, goal?: Point) {
    const t = reduced.matches ? 0 : time;
    const { x, z } = n.position,
      y = height(x, z);
    leader.position.set(x, y, z);
    leader.rotation.y = heading;
    focus.set(x, y + 1.38, z);
    span = T.MathUtils.clamp((innerHeight / innerWidth) * 36, 25, 40) * zoom;
    if (zone === 'castle') {
      // Frame the three services above the courtyard, below the fixed navigation.
      const wide = T.MathUtils.smoothstep(innerWidth / innerHeight, 0.85, 1.42);
      focus.z += (33 - z) * 0.67;
      focus.x += (100 - x) * wide * 0.63;
      span = Math.max(span, 31 * zoom);
    }
    if (shot) {
      // Share the first rendered frame with the sling so a slow frame can't break the wall early.
      const age = time - (shot.start ??= time);
      if (shot.hitAt === undefined && (reduced.matches || age >= catapultImpact)) {
        shot.hitAt = time;
        shot.impact();
      }
      const sinceHit = shot.hitAt === undefined ? 0 : time - shot.hitAt;
      const pan = reduced.matches
        ? 1
        : T.MathUtils.smootherstep(age, 0, 0.42) * (1 - T.MathUtils.smootherstep(sinceHit, 0.47, 0.86));
      focus.x += (82 + 18 * shot.index - x) * pan;
      focus.z += (59 - z) * pan;
      span += Math.max(0, 30 - span) * pan;
      if (sinceHit >= (reduced.matches ? 0.24 : 0.86)) {
        shot.done();
        shot = undefined;
      }
    }
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.right = (camera.top * innerWidth) / innerHeight;
    camera.left = -camera.right;
    camera.position.set(focus.x, focus.y + 110 * sin(tilt), focus.z + 110 * cos(tilt));
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const move of animations) move(t, speed);
    for (const { p, site, poses, home } of objects) {
      p.position.set(site.x, height(site.x, site.z), site.z);
      const run = site.kind === 'battle' && (site.x !== home.x || site.z !== home.z);
      p.rotation.y = run ? Math.atan2(x - site.x, z - site.z) : -0.28;
      for (const move of poses) move(t, run ? 1 : 0);
    }
    cursor.visible = !!goal;
    if (goal) cursor.position.set(goal.x, height(goal.x, goal.z) + 0.18, goal.z);
    const len = goal ? Math.hypot(goal.x - x, goal.z - z) : 0;
    dots.forEach((dot, i) => {
      const step = (i + 1) * 1.2;
      dot.visible = step < len - 0.65;
      if (!dot.visible || !goal) return;
      const px = x + ((goal.x - x) * step) / len,
        pz = z + ((goal.z - z) * step) / len;
      dot.position.set(px, height(px, pz) + 0.12, pz);
    });
    localLight.position.set(x - 1, y + 3, z + 1);
    localLight.intensity = (front === 2 ? 10 : 21) * lighting(renderer.domElement, false, focus);
    const old = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = true;
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.enabled = old;
    }
  }
  return {
    draw,
    project,
    ground,
    fire,
    zoom: (change: number) => {
      zoom = T.MathUtils.clamp(zoom + change, 0.63, 1.7);
    },
    remove: () => {
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.DirectionalLight) o.shadow.dispose();
      });
      dispose(scene);
    },
  };
}
