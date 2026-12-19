import * as T from 'three';
import { bake, box, glow, group, rock, rod, taper } from './geometry';

export function randomSequence(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function pine(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  h: number,
  shade: string,
  tip: string = shade,
) {
  const tree = group(p, x, y, z);
  tree.scale.setScalar(h / 100);
  taper(tree, '#321f32', 0, 22, 0, 3, 2, 44, 5);
  for (let i = 0; i < 4; i++) {
    const branch = taper(tree, i === 3 ? tip : shade, 0, 33 + 16 * i, 0, 22 - 4 * i, 0, 46 - i * 2, 7);
    branch.rotation.y = i * 1.6;
    branch.rotation.z = i % 2 ? 0.045 : -0.045;
  }
}

export function spire(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  wall: string,
  roof: string,
  flag = false,
) {
  const tower = group(p, x, y, z);
  taper(tower, wall, 0, h / 2, 0, w, w * 0.91, h, 8);
  taper(tower, wall, 0, h - 4, 0, w * 1.15, w * 1.25, 10, 8);
  taper(tower, roof, 0, h + w * 1.5, 0, w * 1.4, 0, w * 3, 8);
  taper(tower, roof, 0, h + w * 2.35, 0, w * 0.5, 0, w * 2.8, 8);
  for (let i = 0; i < 3; i++) {
    for (let row = 0; row < 2; row++) {
      const a = i * 0.79 - 0.4;
      box(
        tower,
        '!#ffc379',
        w * 0.9 * Math.sin(a),
        h * (0.83 - row * 0.23),
        w * 0.9 * Math.cos(a),
        w * 0.15,
        w * 0.45,
        2,
      ).rotation.y = a;
    }
  }
  if (flag) {
    const top = h + w * 3.6;
    rod(tower, wall, [0, top - 5, 0], [0, top + 23, 0], 1.3);
    taper(tower, '!#e65d47', -18, top + 17, 0, 6, 0, 36, 4).rotation.z = Math.PI / 2 + 0.1;
  }
}

export function shadow(parent: T.Group, size: number) {
  const mesh = new T.Mesh(
    new T.CircleGeometry(size, 32),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0x0b091c,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.y = 0.68;
  mesh.position.y = 1.5;
  parent.add(mesh);
  return mesh;
}

export function fire(parent: T.Object3D, x: number, y: number, z: number, size: number) {
  const base = group(parent, x, y, z);
  base.scale.setScalar(size);
  const logs = group(base);
  for (let i = 0; i < 9; i++) {
    const a = (2 * Math.PI * i) / 9;
    const c = Math.cos(a),
      s = Math.sin(a);
    rock(logs, i % 2 ? '#524353' : '#483340', c * 30, 5, s * 30, 13, 9, 12);
    if (i % 2) rod(logs, '#5e312a', [c * 22, 6, s * 22], [-c * 7, 33, -s * 7], 6);
  }
  bake(logs);
  const flames = Array.from({ length: 7 }, (_, i) => {
    const flame = group(base, Math.sin(i * 3) * 11, 6, Math.cos(i * 3) * 11);
    rock(flame, i === 0 ? '!#ff602b' : i % 2 ? '!#ff981d' : '!#ffe96b', 0, 24, 0, 12, 32, 12, true);
    bake(flame);
    return flame;
  });
  const aura = glow(base, '#ff630d', 0, 33, 23, 215, 0.85);
  const light = new T.PointLight(0xff7c28, 32000 * size * size, 350 * size, 1.9);
  light.position.set(0, 55, 0);
  base.add(light);
  return (time: number) => {
    flames.forEach((f, i) => {
      f.scale.y = 0.65 + 0.26 * Math.sin(i + time * 8) + 0.24 * Math.sin(i * 3 + time * 11);
      f.rotation.z = 0.24 * Math.sin(i * 2 + time * 5);
    });
    aura.material.opacity = 0.86 + 0.09 * Math.sin(time * 8);
    light.intensity = (29500 + 4200 * Math.sin(time * 6)) * size * size;
  };
}

export function dust(parent: T.Object3D, width: number, height: number, count: number, color: string) {
  const rand = randomSequence(428);
  const dots = group(parent);
  for (let i = 0; i < count; i++) {
    const w = rand() ** 3 * 1.8 + 0.45;
    rock(dots, '!' + color, (rand() - 0.5) * width, rand() * height, rand() * 85, w, w * 1.5, w, true);
  }
  bake(dots);
  return dots;
}

export function camera(width: number, height: number, tilt: number, centerY = 0) {
  const eye = new T.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 1, 12500);
  eye.position.set(0, 4500 * Math.sin(tilt), 4500 * Math.cos(tilt));
  eye.lookAt(0, 0, 0);
  eye.translateY(centerY);
  return eye;
}
