import { wallTarget } from './catapultMotion';
import { channelBed } from './northChannels';
import { discoveries } from '../core/northDiscoveries';
import { northernFind, supply } from './northFinds';
import { northSettlements } from './northSettlements';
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
import type { KromShot } from './kromShot';
import { kromSiege } from './kromSiege';
import { batteries } from '../core/krom';

const tilt = 0.76;
let zoom = 1;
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
  const terrainTick = paintNorth(terrain, zone, sites);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 330);
  const focus = new T.Vector3(),
    v = new T.Vector3();
  const animations: Animation[] = [northSettlements(scene, n, height)];
  const finds = discoveries(zone);
  const localTerrain = (p: T.Group, x: number, z: number, angle: number) => {
    const y = height(x, z);
    for (const child of p.children) {
      if (child instanceof T.Group) {
        const { x: ox, z: oz } = child.position;
        child.position.y =
          height(x + ox * cos(angle) + oz * sin(angle), z + oz * cos(angle) - ox * sin(angle)) - y;
      } else if (child instanceof T.Mesh && child.geometry.type === 'RingGeometry') {
        const points = child.geometry.attributes.position;
        for (let i = 0; i < points.count; i++) {
          const ox = points.getX(i),
            oz = -points.getY(i);
          points.setZ(
            i,
            height(x + ox * cos(angle) + oz * sin(angle), z + oz * cos(angle) - ox * sin(angle)) - y,
          );
        }
        points.needsUpdate = true;
      }
    }
  };
  if (regionNumber(zone))
    animations.push(frontLandmarks(terrain, n, frontLayout(regionNumber(zone)), height));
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
    : n.zone === 'crypt' || (n.zone === 'pursuit' && n.wins.includes('crypt') && !n.wins.includes('veir'))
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
    const update = kromFortress(group(terrain, 100, 0, 50), zone === 'castle' || n.wins.includes('veir'));
    animations.push(kromSiege(scene, n, height));
    animations.push((t) =>
      update(shot?.time ?? t, n.breaches, n.position.x - 100, n.position.z - 50, shot?.offset ?? 0, t),
    );
    if (siege(n))
      for (const [i, battery] of batteries.entries()) {
        const tick = siegeEngine(group(terrain, battery.x, 0, 68));
        const target = new T.Vector3(0, wallTarget.y, wallTarget.z);
        animations.push((t) => {
          const aim = shot?.index === i ? shot : undefined;
          target.x = aim?.offset ?? 0;
          tick(aim?.time ?? t, n.breaches.includes(i) || !!aim?.launched, target);
        });
      }
  }
  let shot: KromShot | undefined;
  async function fire(sequence: KromShot) {
    shot = sequence;
    try {
      return await sequence.finished;
    } finally {
      shot = undefined;
    }
  }
  const objects = sites.map((site) => {
    const p = group(scene);
    const poses: Animation[] = [];
    const last = { x: site.x, z: site.z };
    p.rotation.y = -0.28;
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
            : site.id === 'engineer'
              ? 'soldier'
              : site.id === 'mage'
                ? 'commander'
                : site.id === 'village'
                  ? regionNumber(zone) === 2
                    ? 'engineer'
                    : 'lady'
                  : site.id === 'prisoner' && regionNumber(zone) === 2
                    ? 'engineer'
                    : 'villager',
          site.id === 'vision' ? 'spirit' : 'stage',
        ),
      );
      ring(p, 1.16, '#7bf4db');
    } else if (site.id === 'parcel') {
      ring(p, 1.15, '#ffdb69');
      glow(p, '#ffb434', 0, 1, 0, 3.4, 0.5);
    } else if (site.kind === 'discovery') {
      const find = finds.find((f) => f.id === site.id)!;
      p.rotation.y = 0;
      const model = group(p, 0, height(site.x, site.z - 3.1) - height(site.x, site.z), -3.1);
      model.rotation.y = -0.19;
      const tick = northernFind(model, find.model);
      if (tick) poses.push(tick);
      const light = glow(p, '#ffb434', 0, 0.6, 0, 2.4, 0.4);
      poses.push((t) => (light.material.opacity = n.flags.includes(site.id) ? 0 : 0.38 + 0.18 * sin(3 * t)));
    } else if (site.material) {
      supply(p, site.material);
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
    return { p, site, poses, last };
  });
  const lighting = daylight(scene, { terrain });
  const current = channelBed(zone);
  const wake =
    zone === 'front4' || zone === 'mage' ? [ring(scene, 1, '#c7fcff'), ring(scene, 1, '#c7fcff')] : [];
  for (const wave of wake) {
    wave.material.transparent = true;
    wave.material.depthWrite = false;
    wave.userData.phase = 1;
  }
  const cursor = group(scene);
  ring(cursor, 0.67, '#ffff94');
  const dots = Array.from({ length: 18 }, () => ring(scene, 0.14, '#ffe68e'));
  let span = 26;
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
  let previous = 0;
  let inspecting: Point | undefined;
  function draw(time: number, heading: number, speed: number, route: Point[]) {
    const dt = time - previous;
    const turn = (object: T.Group, yaw: number) => {
      const d = yaw - object.rotation.y;
      object.rotation.y +=
        Math.atan2(sin(d), cos(d)) * (reduced.matches || !previous ? 1 : 1 - Math.exp(-dt * 13));
    };
    const t = reduced.matches ? 0 : time;
    const { x, z } = n.position,
      y = height(x, z);
    leader.position.set(x, y, z);
    turn(leader, heading);
    localTerrain(leader, x, z, leader.rotation.y);
    focus.set(x, y + 1.38, z);
    span = T.MathUtils.clamp((innerHeight / innerWidth) * 36, 25, 40) * zoom;
    if (zone === 'castle') {
      // Frame the three services above the courtyard, below the fixed navigation.
      const wide = T.MathUtils.smoothstep(innerWidth / innerHeight, 0.85, 1.42);
      focus.z += (33 - z) * 0.67;
      focus.x += (100 - x) * wide * 0.63;
      span = Math.max(span, 31 * zoom);
    }
    if (siege(n)) {
      const pan = T.MathUtils.smoothstep(z, 48, 68) * (1 - T.MathUtils.smoothstep(z, 85, 110));
      const approach = T.MathUtils.smoothstep(z, 67, 81);
      focus.z -= pan * (9 + approach * 5) * Math.min(1, zoom);
      focus.x += (100 - x) * 0.3 * pan * T.MathUtils.smoothstep(innerWidth / innerHeight, 0.86, 1.42);
      span = Math.max(span, (26 + pan * (11 + approach * 5)) * zoom);
    }
    let yaw = 0,
      pitch = tilt;
    if (shot) {
      shot.step(dt);
      ({ span, yaw, pitch } = shot.frame(focus, span, tilt));
    }
    if (inspecting) {
      const narrow = matchMedia('(max-width:740px) and (orientation:portrait)').matches;
      span = Math.min(span, narrow ? 31 : 23);
      focus.set(
        inspecting.x + (narrow ? 0 : ((span * innerWidth) / innerHeight) * 0.213),
        height(inspecting.x, inspecting.z) + 1.4,
        inspecting.z + (narrow ? span * 0.23 : -1.6),
      );
    }
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.right = (camera.top * innerWidth) / innerHeight;
    camera.left = -camera.right;
    camera.position.set(
      focus.x + 110 * sin(yaw) * cos(pitch),
      focus.y + 110 * sin(pitch),
      focus.z + 110 * cos(yaw) * cos(pitch),
    );
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shot?.project(camera);
    for (const move of animations) move(t, speed);
    terrainTick(t, focus);
    for (const [i, wave] of wake.entries()) {
      const phase = (t * 1.66 + 0.5 * i) % 1;
      if (phase < wave.userData.phase) {
        wave.visible = !!speed && current(x, z) < 0;
        wave.position.set(x, y + 0.046, z);
      }
      wave.userData.phase = phase;
      wave.scale.setScalar(0.32 + phase * 0.9);
      wave.material.opacity = 0.53 * (1 - phase);
    }
    for (const { p, site, poses, last } of objects) {
      p.visible =
        !(site.material && n.flags.includes(site.id)) &&
        Math.abs(site.x - focus.x) < camera.right + 10 &&
        Math.abs(site.z - focus.z) < span + 12;
      if (!p.visible) continue;
      p.position.set(site.x, height(site.x, site.z), site.z);
      const run = site.kind === 'battle' && (site.x !== last.x || site.z !== last.z);
      if (site.kind === 'battle') {
        if (run) turn(p, Math.atan2(site.x - last.x, site.z - last.z));
        else if (Math.hypot(site.x - x, site.z - z) < 9) turn(p, Math.atan2(x - site.x, z - site.z));
        last.x = site.x;
        last.z = site.z;
        localTerrain(p, site.x, site.z, p.rotation.y);
      }
      for (const move of poses) move(t, run ? 1 : 0);
    }
    previous = time;
    const goal = route[route.length - 1];
    cursor.visible = !!goal;
    if (goal) cursor.position.set(goal.x, height(goal.x, goal.z) + 0.18, goal.z);
    let from: Point = n.position,
      segment = 0,
      step = 1.2;
    for (const dot of dots) {
      dot.visible = false;
      while (segment < route.length) {
        const to = route[segment];
        const d = Math.hypot(to.x - from.x, to.z - from.z);
        if (step >= d) {
          step -= d;
          segment++;
          from = to;
          continue;
        }
        const px = from.x + ((to.x - from.x) * step) / d,
          pz = from.z + ((to.z - from.z) * step) / d;
        dot.visible = segment < route.length - 1 || step < d - 0.65;
        dot.position.set(px, height(px, pz) + 0.12, pz);
        step += 1.2;
        break;
      }
    }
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
    inspect: (point?: Point) => (inspecting = point),
    remove: () => {
      terrainTick.release();
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.DirectionalLight) o.shadow.dispose();
      });
      dispose(scene);
    },
  };
}
