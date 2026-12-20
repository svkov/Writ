import * as T from 'three';
import { CLOCK_STORAGE_KEY } from '../core/storageRegistry';
import { lights } from './geometry';
import { sunPosition, timeLabel, WorldClock } from './solarTime';

let clock: WorldClock;

function save() {
  try {
    localStorage.setItem(CLOCK_STORAGE_KEY, String(clock.seconds(performance.now())));
  } catch {
    // The clock still runs for this session if browser storage is disabled.
  }
}

export function installDaylight() {
  let saved = null;
  try {
    saved = localStorage.getItem(CLOCK_STORAGE_KEY);
  } catch {
    // Start in the morning.
  }
  clock = new WorldClock(saved, performance.now(), !document.hidden);
  document.addEventListener('visibilitychange', () => {
    clock.setVisible(!document.hidden, performance.now());
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);
  window.setInterval(() => {
    if (!document.hidden) save();
  }, 15000);
}

export function resetDaylight() {
  clock = new WorldClock(null, performance.now(), !document.hidden);
  save();
}

export function clockLabel() {
  return timeLabel(clock.seconds(performance.now()));
}

// Each baked backdrop has its own tint. Other flat materials include eyes and spell effects.
function backdropMaterial(group: T.Group): T.MeshBasicMaterial {
  const mesh = group.children.find(
    (child): child is T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> =>
      child instanceof T.Mesh && child.material instanceof T.MeshBasicMaterial,
  )!;
  mesh.material = mesh.material.clone();
  return mesh.material;
}

interface Scenery {
  range?: T.Group;
  stars?: T.Group;
  terrain?: T.Group;
}

export function daylight(scene: T.Scene, scenery: Scenery = {}) {
  const { sky, key, rim } = lights(scene);
  if (scenery.terrain) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 174 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.045;
    key.shadow.radius = 1.65;
    scene.add(key.target);
    scenery.terrain.traverse((node) => {
      if (node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial) node.castShadow = true;
    });
  }
  const ridges = scenery.range && backdropMaterial(scenery.range);
  const stars = scenery.stars && backdropMaterial(scenery.stars);
  if (stars) {
    stars.transparent = true;
    stars.depthWrite = false;
  }
  const color = new T.Color();
  const tint = new T.Color();
  // The map's ground, road, sea and grass are pre-shaded patches. Keep their
  // shared color separate from the nested decorations and glowing markers.
  const terrain = new T.Color();
  for (const patch of scenery.terrain?.children ?? []) {
    if (patch instanceof T.Mesh && patch.material instanceof T.MeshBasicMaterial) {
      patch.material.color = terrain;
    }
  }
  const original = new T.Color();
  let background: T.Color | null = null;
  let lastSky = -1;

  return (canvas: HTMLCanvasElement, indoors = false, focus?: T.Vector3) => {
    const seconds = indoors ? 300 : clock.seconds(performance.now());
    const { day, night, east, height } = sunPosition(seconds);
    const elevation = Math.abs(height);
    const dawn = east > 0;
    function shade(noon: number, twilight: number, midnight: number) {
      return color.setHex(twilight).lerp(tint.setHex(night ? midnight : noon), day + night);
    }

    sky.color.copy(shade(0xfff8ff, 0xffc7cf, 0xa2c8ff));
    sky.groundColor.copy(shade(0x9d8dbb, 0x8e6995, 0x706fac));
    sky.intensity = 1.53 + 0.2 * day - 0.32 * night;
    key.color.copy(shade(0xffe6b9, dawn ? 0xffbb78 : 0xff9a5d, 0x99beff));
    key.intensity = 2.26 - 0.89 * night;
    key.position.set(-3.8 - east * 7, 3.6 + 4.7 * elevation, 4.5);
    if (focus && key.castShadow) {
      // Move the shadow frustum in steps to keep it still while walking.
      key.target.position.set(Math.round(focus.x / 8) * 8, 4, Math.round(focus.z / 8) * 8);
      key.position.setLength(85).add(key.target.position);
      key.shadow.intensity = 0.94 - night * 0.49;
    }
    rim.color.copy(shade(0x95d3ff, 0xb9a6ff, 0x73caff));
    rim.intensity = 2.65 + 0.28 * day - 0.5 * night;
    rim.position.set(3.2 + east * 3, 3, -4);
    terrain.copy(shade(0xffffff, dawn ? 0xffd0b4 : 0xf6b299, 0x6683cf));

    // Arena changes replace the background and fog on the same scene.
    if (scene.background instanceof T.Color) {
      if (background !== scene.background) {
        background = scene.background;
        original.copy(background);
      }
      background.copy(original).multiply(shade(0xffffff, 0xffc5ba, 0x7794c5));
      scene.fog?.color.copy(background);
    }

    if (ridges && stars && lastSky !== Math.floor(seconds * 4)) {
      lastSky = Math.floor(seconds * 4);
      ridges.color.copy(shade(0xa6e3ff, 0xffb3bc, 0x5e73a6));
      stars.opacity = night;
      stars.visible = night > 0;
      const style = canvas.style;
      style.setProperty('--sky-top', shade(0x397eb8, dawn ? 0x475e9b : 0x423e7d, 0x090f2c).getStyle());
      style.setProperty('--sky-horizon', shade(0xd0eeff, dawn ? 0xffc88c : 0xef8277, 0x41497b).getStyle());
      style.setProperty('--sky-halo', shade(0xfff4bb, 0xffac69, 0x6373ca).getStyle());
      style.setProperty('--sky-disc', shade(0xfffbdc, 0xffdb94, 0xd8efff).getStyle());
      style.setProperty(
        '--sky-orbit',
        (50 - east * 27).toFixed(2) + '% ' + (34 - elevation * 17).toFixed(2) + '%',
      );
    }
    return night;
  };
}
