import * as T from 'three';
import { Actor } from './actors';
import { getEquipmentVisual } from '../core/equipment';
import { roster } from '../core/roster';
import { bake, box, dispose, group, lights, rock, rod, taper } from './geometry';
import { camera, dust, fire, pine, randomSequence, shadow, spire } from './scenery';

const angle = 0.25;

export function valley(parent: T.Scene) {
  const rng = randomSequence(4812);
  const range = group(parent);
  // Distant ridges have their own aerial perspective, independent of the camp lights.
  const layers = ['#b07d96', '#855f8a', '#554e79', '#30395d', '#162942'];
  layers.forEach((shade, i) => {
    const base = group(range, 0, -170 - i * 70, -1770 + i * 245);
    for (let x = -2300; x < 2300; x += 110) {
      const h = 140 + 160 * rng() + Math.min(260, Math.abs(x) * 0.28);
      const peak = rock(base, '!' + shade, x, -145, 0, 185, h * 1.3, 136, true);
      peak.rotation.z = rng() * 0.52 - 0.26;
      if (i > 1)
        for (let j = 0; j < 7; j++) {
          pine(base, x + j * 19, 110 + rng() * 38, rng() * 40, 40 + rng() * 98, '!' + shade);
        }
    }
  });
  const citadel = group(range, 32, -103, -1200);
  const wall = '!#383254',
    roof = '!#242844';
  rock(citadel, wall, 0, -95, 0, 195, 137, 157);
  for (let i = 0; i < 16; i++) {
    const x = rng() * 240 - 120;
    const h = 60 + 105 * rng() - Math.abs(x) * 0.5;
    box(citadel, wall, x, h / 2 - 35, 0, 31, h, 30);
    taper(citadel, roof, x, h - 15, 0, 24, 0, 48, 4).rotation.y = 0.8;
  }
  spire(citadel, -80, 0, 5, 14, 103, wall, roof);
  spire(citadel, -47, 0, 0, 18, 141, wall, roof, true);
  spire(citadel, 0, 0, 10, 23, 163, wall, roof, true);
  spire(citadel, 37, -12, 28, 12, 145, wall, roof);
  spire(citadel, 68, -7, 23, 16, 104, wall, roof, true);
  spire(citadel, 0, -20, 47, 19, 116, wall, roof);
  for (let i = 0; i < 30; i++) {
    const a = rng() * 6.28;
    pine(citadel, Math.cos(a) * 145, -62 + 22 * rng(), Math.sin(a) * 75, 30 + rng() * 58, '!#353252');
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const x = side * (260 + i * 26 + rng() * 24);
      pine(range, x, -115, -480 + rng() * 196, 155 + rng() * 180 + i * 6, '!#152539');
    }
    for (let i = 0; i < 9; i++) {
      const x = side * (354 + i * 64 + rng() * 42);
      pine(range, x, -110, -250 + rng() * 95, 290 + rng() * 330, '#102133', '#193146');
    }
  }
  bake(range);
  return range;
}

export function plateau(parent: T.Scene) {
  const floor = group(parent);
  const rand = randomSequence(1227);
  for (let i = 0; i < 38; i++) {
    const a = i * 0.165;
    rock(
      floor,
      i % 3 === 0 ? '#344152' : '#242d44',
      Math.cos(a) * 422,
      -130,
      Math.sin(a) * 278,
      125,
      124 + rand() * 39,
      128,
    );
  }
  const plinth = taper(floor, '#273445', 0, -55, 0, 463, 462, 92, 16);
  plinth.scale.z *= 0.68;
  for (let i = 0; i < 58; i++) {
    const a = rand() * 6.28,
      r = rand() ** 0.5;
    const slab = taper(
      floor,
      ['#535363', '#4f4f59', '#48495a', '#535059'][i % 4],
      Math.cos(a) * 394 * r,
      -10 + rand() * 4,
      Math.sin(a) * 242 * r,
      44 + rand() * 64,
      49 + rand() * 55,
      14,
      7,
    );
    slab.rotation.y = a;
    slab.scale.z *= 0.8;
  }
  for (let i = 0; i < 305; i++) {
    const a = rand() * 6.28,
      r = 0.79 + rand() * 0.36;
    const x = Math.cos(a) * 433 * r,
      z = Math.sin(a) * 270 * r;
    const y = r < 0.97 ? -3 : -12;
    if (i % 4 === 0) rock(floor, '#343144', x, y, z, 22, 7 + rand() * 20, 19);
    else {
      const c = ['#134347', '#406251', '#233d45', '#295751', '#66815a'][i % 5];
      for (let j = -1; j < 2; j++) {
        taper(floor, c, x + j * 4, y + 11, z, 4, 0, 18 + rand() * 30, 3).rotation.z = -j * 0.34;
      }
      if (i % 6 === 1) {
        rod(floor, c, [x, y, z], [x + 5, y + 32, z], 1);
        rock(floor, i % 3 ? '!#fec275' : '#f48173', x + 5, y + 32, z, 4, 6, 4, true);
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 338;
    const post = group(floor, x, 0, -45);
    post.rotation.z = -side * 0.12;
    rod(post, '#50362f', [0, 0, 0], [0, 310, 0], 4);
    rock(post, '#eba04d', 0, 321, 0, 8, 19, 8, true);
    rod(post, '#b67d42', [-50, 290, 0], [50, 290, 0], 3);
    box(post, '#a23238', 0, 228, 0, 76, 121, 3);
    box(post, '#a23238', 0, 170, 0, 53, 53, 3).rotation.z = Math.PI / 4;
    for (const dir of [-1, 1]) box(post, '#de984b', dir * 33, 226, 2, 2, 119, 1);
    for (const dir of [-1, 1])
      for (const sign of [-1, 1]) {
        rod(post, '#ffcd70', [0, 221 + sign * 32, 3], [dir * 19, 221, 3], 2);
      }
    rock(post, '#ffd583', 0, 221, 4, 7, 17, 3, true);
  }
  bake(floor);
}

export class Camp {
  private scene = new T.Scene();
  private range = valley(this.scene);
  private flame = fire(this.scene, 17, 4, 198, 1.16);
  private motes = dust(this.scene, 1090, 466, 102, '#ffc460');
  private stars = dust(this.scene, 2800, 600, 245, '#fff6d8');
  private actors = ['healer', 'archer', 'paladin'].map((id, i) => {
    const actor = new Actor(id, false, getEquipmentVisual(roster.getState(id)?.equipment));
    const base = group(this.scene, (i - 1) * 191, 3, i === 1 ? 52 : -53);
    shadow(base, 82);
    actor.root.scale.setScalar([2.12, 2.52, 2.22][i]);
    base.add(actor.root);
    return actor;
  });
  private eye = camera(1400, 850, angle);
  private offset = 0;
  private pan = 0;
  private pointer = (event: PointerEvent) => {
    this.pan = event.clientX / innerWidth - 0.5;
  };
  constructor() {
    lights(this.scene);
    plateau(this.scene);
    this.stars.position.set(0, -95, -1830);
    window.addEventListener('pointermove', this.pointer);
  }
  draw(renderer: T.WebGLRenderer, time: number) {
    const narrow = innerWidth / innerHeight < 1.07;
    const worldHeight = Math.max(840, (innerHeight / innerWidth) * (narrow ? 970 : 1480));
    const width = (worldHeight * innerWidth) / innerHeight;
    const eye = this.eye;
    eye.left = -width / 2;
    eye.right = width / 2;
    eye.top = worldHeight / 2;
    eye.bottom = -worldHeight / 2;
    eye.updateProjectionMatrix();
    this.offset += (this.pan * 22 - this.offset) * 0.045;
    this.range.position.x = this.offset;
    this.motes.position.set(15 * Math.sin(0.53 * time), -72 + Math.sin(time * 0.6) * 20, 320);
    eye.position.x = narrow ? 0 : -width * 0.183 + this.offset * 0.3;
    const vertical = worldHeight * (narrow ? -0.025 : 0.21) + Math.sin(0.6 * time) * 3;
    eye.position.y = 4500 * Math.sin(angle) + vertical * Math.cos(angle);
    eye.position.z = 4500 * Math.cos(angle) - vertical * Math.sin(angle);
    this.actors.forEach((actor, i) => {
      actor.root.rotation.y =
        [0.48, -0.17, -0.55][i] + Math.sin(time * 0.94 + i) * 0.055 + this.offset * 0.012;
      actor.animate(time + i * 2, null, 0, false);
    });
    this.flame(time);
    renderer.render(this.scene, this.eye);
  }
  destroy() {
    window.removeEventListener('pointermove', this.pointer);
    dispose(this.scene);
  }
}
