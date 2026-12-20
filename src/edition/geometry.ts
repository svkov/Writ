import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Parent = T.Object3D;
export function group(parent: Parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  parent.add(part);
  part.position.set(x, y, z);
  return part;
}

const lit = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
const flat = new T.MeshBasicMaterial({ vertexColors: true });
const cube = new T.BoxGeometry();
const gem = new T.DodecahedronGeometry();
const diamond = new T.OctahedronGeometry();
const shapes = new Map<string, T.BufferGeometry>();

function form(
  parent: Parent,
  geometry: T.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const mesh = new T.Mesh(geometry, color.startsWith('!') ? flat : lit);
  mesh.userData.tint = new T.Color(color.replace('!', ''));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}
export function box(p: Parent, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
  return form(p, cube, c, x, y, z, w, h, d);
}
export function rock(
  p: Parent,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  sharp = false,
) {
  return form(p, sharp ? diamond : gem, c, x, y, z, w, h, d);
}
export function taper(
  p: Parent,
  c: string,
  x: number,
  y: number,
  z: number,
  bottom: number,
  top: number,
  h: number,
  n = 8,
) {
  // Share unit cylinders across all instances of the same profile.
  const ratio = Math.round((100 * top) / bottom) / 100;
  const profile = ratio + '/' + n;
  if (!shapes.has(profile)) shapes.set(profile, new T.CylinderGeometry(ratio, 1, 1, n));
  return form(p, shapes.get(profile)!, c, x, y, z, bottom, h, bottom);
}
export function rod(p: Parent, c: string, a: number[], b: number[], r: number) {
  const v = new T.Vector3(...a),
    end = new T.Vector3(...b);
  const mid = v.clone().lerp(end, 0.5);
  const m = taper(p, c, mid.x, mid.y, mid.z, r, r, v.distanceTo(end), 6);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(v).normalize());
  return m;
}

// Bake each rigid part separately so a whole forest costs two draw calls.
export function bake(root: T.Group) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  for (const mat of [lit, flat]) {
    const pieces: T.BufferGeometry[] = [];
    const originals: T.Mesh[] = [];
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.userData.tint || obj.material !== mat) return;
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, obj.matrixWorld));
      const rgb = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < rgb.length; i += 3) obj.userData.tint.toArray(rgb, i);
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
      pieces.push(g);
      originals.push(obj);
    });
    if (!pieces.length) continue;
    originals.forEach((m) => m.removeFromParent());
    root.add(new T.Mesh(mergeGeometries(pieces), mat));
  }
}
export function dispose(root: T.Object3D) {
  root.removeFromParent();
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      if (obj.material !== lit && obj.material !== flat) obj.material.dispose();
    }
    if (obj instanceof T.Sprite) obj.material.dispose();
  });
}

let halo: T.CanvasTexture;
export function glow(
  parent: Parent,
  color: string,
  x: number,
  y: number,
  z: number,
  size: number,
  opacity = 1,
) {
  if (!halo) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.22, '#ffffff82');
    gradient.addColorStop(0.6, '#ffffff20');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    halo = new T.CanvasTexture(canvas);
  }
  const m = new T.SpriteMaterial({
    map: halo,
    color,
    opacity,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new T.Sprite(m);
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}

export function lights(scene: T.Scene) {
  const sky = new T.HemisphereLight(0xfff3fd, 0x8976ae, 1.65);
  const key = new T.DirectionalLight(0xffd69a, 2.25);
  key.position.set(-5, 8, 4);
  const rim = new T.DirectionalLight(0x84cdff, 3);
  rim.position.set(3, 3, -4);
  scene.add(sky, key, rim);
  return { sky, key, rim };
}
