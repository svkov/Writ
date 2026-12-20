import { worldMap } from '../core/worldMap';
import * as T from 'three';
import { places, type Point, type Patrol } from '../core/kingdom';
import { led } from '../core/journey';
import type { Stash } from '../core/roadsideLoot';
import { commissions } from '../content/kingdomStory';
import { group } from './geometry';
import { daylight } from './daylight';
import { kingdomLand } from './kingdomLand';
import { kingdomLoot } from './kingdomLoot';
import { traveler, wanderers } from './kingdomPeople';
import { groundDepth, groundHeight, groundInset } from './kingdomHeight';
import { drape } from './kingdomDecal';

function ring(parent: T.Group, r: number, color: number, width = 0.06) {
  const mesh = new T.Mesh(
    new T.RingGeometry(r - width, r, 56),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.045;
  parent.add(mesh);
  return mesh;
}
function turn(object: T.Group, angle: number, step: number) {
  const delta = angle - object.rotation.y;
  object.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, step * 15);
}

export function createKingdomView(renderer: T.WebGLRenderer) {
  const scene = new T.Scene();
  scene.background = new T.Color('#1c637a');
  const lantern = new T.PointLight(0xffc478, 0, 7);
  scene.add(lantern);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 350);
  const terrain = group(scene);
  const land = kingdomLand(terrain);
  const loot = kingdomLoot(terrain);
  const lighting = daylight(scene, { terrain });
  const hero = group(scene);
  const pose = traveler(hero, 'player');
  const foot = ring(hero, 1.16, 0xffe399, 0.085);
  const marker = group(scene);
  ring(marker, 0.63, 0xffdf8a, 0.095);
  ring(marker, 0.25, 0xfff0a3, 0.24);
  const dots = Array.from({ length: 18 }, () => ring(group(scene), 0.1, 0xffe4a8, 0.1));
  const create = (id: string) => {
    const actor = group(scene);
    const npc = id === 'king' || id === 'broker' || id.startsWith('npc_');
    const animate = npc
      ? traveler(actor, id === 'king' ? 'king' : id === 'broker' ? 'engineer' : commissions[id.slice(4)].role)
      : wanderers(actor, id, led.has(id));
    const base = ring(actor, npc ? 0.97 : 1.75, npc ? 0x87f6d5 : 0xff835c);
    const alarm = npc ? null : ring(actor, 2.1, 0xff5142, 0.12);
    return { actor, animate, base, alarm };
  };
  const figures = new Map<string, ReturnType<typeof create>>();
  const cameraTarget = new T.Vector3();
  const projection = new T.Vector3();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let closeUp = 0,
    zoom = 1,
    span = 25,
    tilt = 0.72;
  function project(p: Point, h: number) {
    projection.set(p.x, h + groundHeight(p.x, p.z), p.z).project(camera);
    return { x: ((1 + projection.x) * innerWidth) / 2, y: ((1 - projection.y) * innerHeight) / 2 };
  }
  function ground(x: number, y: number) {
    const worldX = cameraTarget.x + ((x - innerWidth / 2) * span) / innerHeight;
    const flatZ =
      cameraTarget.z +
      ((y - innerHeight / 2) * span) / (innerHeight * Math.sin(tilt)) -
      (cameraTarget.y + groundInset) / Math.tan(tilt);
    return { x: worldX, z: groundDepth(worldX, flatZ, tilt) };
  }
  function hitStash(s: Stash, x: number, y: number) {
    const top = project(s, s.kind === 'tent' ? 3.74 : 2);
    const base = project(s, 0);
    const width = Math.max(16, ((s.kind === 'tent' ? 1.5 : 1) * innerHeight) / span);
    return Math.abs(x - top.x) < width && y > top.y - 12 && y < base.y + width * 0.5;
  }
  function draw(
    position: Point,
    heading: number,
    stride: number,
    bands: Patrol[],
    people: string[],
    path: Point[],
    focus: string | undefined,
    dt: number,
    t: number,
    looted: string[],
  ) {
    const target = focus && focus !== 'player' ? places[focus] : position;
    const portrait = innerWidth < 740 && innerHeight > innerWidth;
    const aspect = innerWidth / innerHeight;
    const ease = dt === 0 || reduce.matches ? 1 : 1 - Math.exp(-dt * 9);
    closeUp += ((focus ? 1 : 0) - closeUp) * ease;
    const openSpan = Math.max(21, Math.min(38, 42 / aspect, Math.max(26, 21 / aspect))) * zoom;
    span = T.MathUtils.lerp(openSpan, portrait ? 11 : 8, closeUp);
    tilt = T.MathUtils.lerp(0.72, 0.43, closeUp);
    const half = span / 2;
    camera.top = half;
    camera.bottom = -half;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.updateProjectionMatrix();
    const playerY = groundHeight(position.x, position.z);
    const focusY = groundHeight(target.x, target.z);
    cameraTarget.set(
      T.MathUtils.lerp(position.x, target.x, closeUp) + (portrait ? 0 : span * aspect * 0.19 * closeUp),
      1.08 + closeUp * 0.35 + T.MathUtils.lerp(playerY, focusY, closeUp),
      T.MathUtils.lerp(position.z, target.z, closeUp) + (portrait ? 6 * closeUp : 0),
    );
    camera.position.set(
      cameraTarget.x,
      cameraTarget.y + 100 * Math.sin(tilt),
      cameraTarget.z + 100 * Math.cos(tilt),
    );
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
    hero.position.set(position.x, playerY, position.z);
    hero.visible = !focus || focus === 'player';
    turn(hero, focus === 'player' ? 0.52 : heading, dt || 1);
    foot.visible = !focus;
    if (foot.visible) drape(foot);
    const time = reduce.matches ? 0 : t;
    pose(time, stride);
    land(time, target, worldMap.getState('s16') === 'completed', tilt);
    loot(time, looted);
    for (const f of figures.values()) f.actor.visible = false;
    function figure(id: string, p: Point, band?: Patrol) {
      if (focus && focus !== id) return;
      const y = groundHeight(p.x, p.z);
      const screenY = (p.z - cameraTarget.z) * Math.sin(tilt) - (y - cameraTarget.y) * Math.cos(tilt);
      if (Math.abs(p.x - cameraTarget.x) > half * aspect + 4 || Math.abs(screenY) > half + 5) return;
      let model = figures.get(id);
      if (!model) {
        model = create(id);
        figures.set(id, model);
      }
      const { actor, animate, base, alarm } = model;
      actor.visible = true;
      actor.position.set(p.x, y, p.z);
      turn(actor, band ? band.heading : focus ? 0.43 : -0.38, dt || 1);
      const running = band?.mode === 'chase';
      base.visible = !focus;
      if (base.visible) drape(base);
      base.material.opacity = band && !band.active ? 0.28 : 0.9;
      if (alarm) {
        alarm.visible = running;
        alarm.scale.setScalar(1 + 0.15 * Math.sin(time * 8));
        if (running) drape(alarm);
      }
      animate(time, band?.walking ? (running ? 1 : 0.42) : 0);
    }
    for (const id of people) figure(id, places[id]);
    for (const b of bands) figure(b.id, b.at, b);
    marker.visible = !!path.length && !focus;
    const end = path[path.length - 1];
    if (end) {
      marker.position.set(end.x, groundHeight(end.x, end.z), end.z);
      marker.scale.setScalar(1 + 0.12 * Math.sin(time * 6));
      for (const disc of marker.children) if (disc instanceof T.Mesh) drape(disc);
    }
    for (const dot of dots) dot.visible = false;
    let n = 0,
      start = position;
    for (const dest of path) {
      const dx = dest.x - start.x,
        dz = dest.z - start.z,
        d = Math.hypot(dx, dz);
      for (let step = 1.6; step < d - 0.55 && n < dots.length; step += 1.1) {
        const dot = dots[n++];
        const x = start.x + (dx * step) / d,
          z = start.z + (dz * step) / d;
        dot.position.set(x, groundHeight(x, z) + 0.08, z);
        dot.visible = !focus;
      }
      start = dest;
      if (n === dots.length) break;
    }
    lantern.position.set(target.x - 1.1, focusY + 3.3, target.z + 1.7);
    lantern.intensity = 17 * lighting(renderer.domElement, false, cameraTarget);
    const shadows = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = true;
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
    }
  }
  return {
    draw,
    project,
    ground,
    hitStash,
    zoom: (amount: number) => {
      zoom = T.MathUtils.clamp(zoom + amount, 0.67, 1.55);
    },
  };
}
