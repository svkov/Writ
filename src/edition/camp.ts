import * as T from 'three';
import { Actor } from './actors';
import { getEquipmentVisual } from '../core/equipment';
import { roster } from '../core/roster';
import { bake, box, dispose, group, rock, rod, taper } from './geometry';
import { daylight, clockLabel } from './daylight';
import { camera, dust, fire, pine, randomSequence, shadow, spire } from './scenery';

import { furnishings, trader } from './campObjects';

export function valley(parent: T.Scene, camp = false) {
  const rng = randomSequence(4812);
  const range = group(parent);
  // Distant ridges have their own aerial perspective, independent of the camp lights.
  const layers = ['#c5c6db', '#9199bb', '#687ba1', '#435782', '#2c3b5f'];
  layers.forEach((shade, i) => {
    const base = group(range, 0, -170 - i * 70 - (camp ? 156 : 0), -1770 + i * 245);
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

export function plateau(parent: T.Scene, camp = false) {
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
      ['#787885', '#76737c', '#65697c', '#807679'][i % 4],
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
    const x = side * (camp ? 416 : 338);
    const post = group(floor, x, 0, -45);
    post.rotation.z = -side * 0.12;
    if (camp) {
      post.position.z = -100;
      post.scale.setScalar(0.7);
    }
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
  return floor;
}

const seats = [
  [-106, -110, 0.45],
  [104, -110, -0.46],
  [-241, 130, 0.8],
  [241, 130, -0.75],
  [-114, 220, 0.65],
  [114, 220, -0.52],
  [0, -180, 0.17],
  [-222, -85, 0.61],
  [218, -88, -0.67],
  [-338, 83, 0.92],
];

export class Camp {
  private scene = new T.Scene();
  private range = valley(this.scene, true);
  private floor = plateau(this.scene, true);
  private props = furnishings(this.scene);
  private merchant = trader(this.scene);
  private flame = fire(this.scene, 0, 5, 35, 1.33);
  private motes = dust(this.scene, 1190, 460, 110, '#ffc460');
  private stars = dust(this.scene, 2800, 940, 326, '#fff6d8');
  private lighting = daylight(this.scene, { range: this.range, stars: this.stars });
  private party = roster.getUnlocked().map(({ id, equipment }) => {
    const actor = new Actor(id, false, getEquipmentVisual(equipment));
    const base = group(this.scene);
    shadow(base, 42);
    base.add(actor.root);
    return { id, base, actor };
  });
  private eye = camera(1100, 650, 0.4);
  private labels = new Map<string, HTMLElement>();
  private target = '';
  private rendered = '';
  private zoom = 0;
  private pan = 0;
  private previous = 0;
  private offset = 0;
  private anchor = new T.Vector3();
  private pointer = (event: PointerEvent) => {
    this.pan = event.clientX / innerWidth - 0.5;
  };
  constructor() {
    this.stars.position.set(0, -235, -1850);
    window.addEventListener('pointermove', this.pointer);
  }

  bind(root?: HTMLElement) {
    this.rendered = '';
    this.labels.clear();
    root
      ?.querySelectorAll<HTMLElement>('[data-camp-person]')
      .forEach((label) => this.labels.set(label.dataset.campPerson!, label));
    this.focus('');
  }

  focus(id: string) {
    this.target = id;
  }

  private placeLabel(id: string, base: T.Group, height: number) {
    const label = this.labels.get(id);
    if (!label || this.target || this.zoom > 0.12) return;
    this.anchor.copy(base.position).project(this.eye);
    const x = Math.round(((this.anchor.x + 1) * innerWidth) / 2);
    const y = Math.round(((1 - this.anchor.y) * innerHeight) / 2);
    const size = Math.round((height * innerHeight) / (this.eye.top - this.eye.bottom));
    label.style.setProperty('--reach', size + 'px');
    label.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,2px)';
    label.style.visibility = 'visible';
  }

  draw(renderer: T.WebGLRenderer, time: number) {
    if (!time) {
      const key = innerWidth + '/' + innerHeight + '/' + this.target + '/' + clockLabel();
      if (this.rendered === key) return;
      this.rendered = key;
    } else this.rendered = '';
    const aspect = innerWidth / innerHeight;
    const narrow = aspect < 1;
    const scaleX = narrow ? 0.78 : 1;
    const scaleZ = narrow ? 1.33 : 1;
    const angle = narrow ? 0.62 : 0.405;
    const h = Math.max(narrow ? 855 : 630, (narrow ? 714 : 1000) / aspect);
    const aim =
      this.target === 'merchant' ? this.merchant.base : this.party.find((p) => p.id === this.target)?.base;
    const rate = time === 0 || !this.previous ? 1 : 1 - Math.exp(-Math.max(0, time - this.previous) * 8);
    this.previous = time;
    this.zoom += ((aim ? 1 : 0) - this.zoom) * rate;
    if (!aim && this.zoom < 0.003) this.zoom = 0;
    if (aim) this.focusPosition.copy(aim.position);
    const close = this.zoom;
    const height = T.MathUtils.lerp(h, narrow ? 232 / aspect : 303, close);
    const width = height * aspect;
    const eye = this.eye;
    eye.left = -width / 2;
    eye.right = width / 2;
    eye.top = height / 2;
    eye.bottom = -height / 2;
    eye.updateProjectionMatrix();
    this.offset += (this.pan * (time ? 18 : 0) - this.offset) * rate * 0.48;
    this.range.position.set(this.offset, narrow ? -362 : -257, 0);
    this.floor.scale.set(scaleX, 1, scaleZ);
    this.props.scale.copy(this.floor.scale);
    this.motes.position.set(15 * Math.sin(0.53 * time), -72 + Math.sin(time * 0.6) * 20, 320);
    eye.rotation.x = -angle;
    const dy = this.focusPosition.y * Math.cos(angle) - this.focusPosition.z * Math.sin(angle);
    const vertical = T.MathUtils.lerp(
      h * (narrow ? 0.065 : 0.105),
      dy + 49 - (narrow ? height * 0.2 : 0),
      close,
    );
    eye.position.x = T.MathUtils.lerp(0, this.focusPosition.x + (narrow ? 0 : width * 0.213), close);
    eye.position.y = 4500 * Math.sin(angle) + vertical * Math.cos(angle);
    eye.position.z = 4500 * Math.cos(angle) - vertical * Math.sin(angle);
    eye.updateMatrixWorld();
    this.party.forEach(({ actor, id, base }, i) => {
      const [x, z, yaw] = seats[i];
      const active = this.target === id;
      const t = time + i * 2.58;
      const stride = Math.sin(t * 0.46);
      const walking = time ? T.MathUtils.smoothstep(Math.abs(Math.cos(t * 0.46)), 0.79, 1) * (1 - close) : 0;
      const pacing = 9 * Math.max(-1, Math.min(1, stride * 1.6));
      base.position.set(x * scaleX, 3, z * scaleZ);
      actor.root.position.x = time ? pacing * (1 - close) : 0;
      base.rotation.y = T.MathUtils.lerp(
        yaw + Math.sin(t * 0.82) * 0.15 + this.offset * 0.012,
        0.25,
        active ? close : 0,
      );
      actor.animate(t, null, 0, false, undefined, t * 6, walking * 0.5);
      this.placeLabel(id, base, 103);
    });
    this.merchant.base.position.set(331 * scaleX, 3, -116 * scaleZ);
    this.merchant.base.rotation.y = -0.38 + Math.sin(time * 0.7) * 0.09;
    this.merchant.body.position.y = Math.sin(time * 2.35) * 1.5;
    this.merchant.head.rotation.y = 0.3 * Math.sin(time * 0.97);
    this.merchant.head.rotation.x =
      this.target === 'merchant' ? 0.06 * Math.sin(time * 5) : 0.03 * Math.sin(time * 2);
    this.placeLabel('merchant', this.merchant.base, 115);
    this.flame(time);
    this.lighting(renderer.domElement);
    renderer.render(this.scene, this.eye);
  }

  private focusPosition = new T.Vector3();
  destroy() {
    window.removeEventListener('pointermove', this.pointer);
    this.labels.clear();
    dispose(this.scene);
  }
}
