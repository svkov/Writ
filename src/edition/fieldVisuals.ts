import * as T from 'three';
import { fieldThreats, guardRadius, type Threat } from '../core/tacticalField';
import { bake, dispose, glow, group, rock, rod } from './geometry';
import { tilt } from './projection';
import { sound } from './sound';

const tau = Math.PI * 2;
const segments = 96;

function band(parent: T.Group, inner: number, outer: number, color: string, opacity: number) {
  const mesh = new T.Mesh(
    new T.RingGeometry(inner, outer, segments, 1, Math.PI / 2),
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }),
  );
  parent.add(mesh);
  return mesh;
}

function seal(parent: T.Group, size: number, shield: boolean) {
  const root = group(parent);
  root.rotation.x = -tilt;
  root.scale.setScalar(size);
  band(root, 0, 1, shield ? '#092b38' : '#431926', .98);
  const rim = band(root, .85, 1, shield ? '#75ffd6' : '#ff875e', 1);
  rim.position.z = .03;
  const shape = new T.Shape();
  if (shield) {
    shape.moveTo(0, .66);
    shape.lineTo(.54, .48);
    shape.quadraticCurveTo(.59, -.35, 0, -.68);
    shape.quadraticCurveTo(-.59, -.35, -.54, .48);
  } else {
    shape.moveTo(.12, .68);
    shape.lineTo(-.48, -.10);
    shape.lineTo(-.05, -.10);
    shape.lineTo(-.22, -.71);
    shape.lineTo(.50, .14);
    shape.lineTo(.08, .14);
    shape.lineTo(.37, .68);
  }
  const sign = new T.Mesh(
    new T.ShapeGeometry(shape),
    new T.MeshBasicMaterial({ color: shield ? '#bcfff1' : '#fff3ba', side: T.DoubleSide }),
  );
  sign.position.z = .06;
  root.add(sign);
  return root;
}

function castClock(parent: T.Group, size: number) {
  const badge = seal(parent, size, false);
  const timer = band(badge, .85, 1, '#fff3bc', 1);
  timer.scale.x = -1;
  timer.position.z = .05;
  timer.renderOrder = 2;
  return {
    badge,
    set(progress: number) {
      timer.geometry.setDrawRange(0, 6 * Math.floor(progress * segments));
    },
  };
}

export function skillForecast(parent: T.Group) {
  return castClock(parent, 11);
}

function zone(parent: T.Scene, radius: number, guard: boolean, displacement = 0) {
  const root = group(parent);
  const fill = band(root, 0, radius, guard ? '#47f2ce' : '#ff2d14', guard ? .09 : .4);
  const edge = band(root, radius - (guard ? 3 : 5), radius, guard ? '#74ffec' : '#ff684e', guard ? .9 : 1);
  fill.rotation.x = edge.rotation.x = -Math.PI / 2;
  edge.position.y = .3;
  const trim = group(root);
  for (let i = 0; i < 12; i++) {
    const mark = group(trim);
    mark.rotation.y = tau * i / 12;
    const r = radius - 12;
    if (displacement) {
      const z = r - Math.sign(displacement) * 9;
      for (const x of [-10, 10]) rod(mark, '!#ffdc98', [x, 0, z], [0, 0, r], 1.8);
    } else {
      rock(mark, guard ? '!#81f1dc' : '!#ffd492', 0, 0, r, 3.5, 1, i % 3 ? 5 : 10, true);
    }
  }
  bake(trim);
  if (guard) seal(root, 12, true).position.set(radius * .84, 16, radius * .53);
  return { root, fill };
}

function windup(scene: T.Scene, threat: Threat) {
  const { x, z, radius } = threat;
  const { root, fill } = zone(scene, radius, false, threat.displacement);
  root.position.set(x, 2.7, z);
  const clock = band(root, radius - 10, radius - 5, '#ffe49c', 1);
  clock.rotation.x = -Math.PI / 2;
  clock.scale.x = -1;
  const casterClock = castClock(root, 16);
  const link = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: '#ffc16e' }),
    14,
  );
  link.frustumCulled = false;
  root.add(link);
  const matrix = new T.Matrix4();
  sound.cue('magic', .55, (x - 375) / 610, -8);
  return {
    update(from: T.Vector3, height: number) {
      const t = T.MathUtils.clamp(1 - threat.remaining / threat.duration, 0, 1);
      casterClock.set(t);
      clock.geometry.setDrawRange(0, 6 * Math.floor(t * segments));
      fill.material.opacity = .40 + .23 * t * t;
      const dx = from.x - x;
      const dz = from.z - z;
      casterClock.badge.position.set(dx, height, dz);
      const distance = Math.hypot(dx, dz);
      link.visible = distance > radius + 24;
      if (!link.visible) return;
      link.count = Math.min(14, Math.ceil((distance - radius) / 21));
      for (let i = 0; i < link.count; i++) {
        const phase = (i + t * 5) % link.count / link.count;
        const f = 1 - phase * (1 - radius / distance);
        const size = 4 * Math.sin(phase * Math.PI);
        matrix.makeScale(size, size, size).setPosition(dx * f, 8 + 14 * Math.sin(phase * Math.PI), dz * f);
        link.setMatrixAt(i, matrix);
      }
      link.instanceMatrix.needsUpdate = true;
    },
    destroy() {
      link.dispose();
      dispose(root);
    },
  };
}

function strike(scene: T.Scene, threat: Threat) {
  const root = group(scene, threat.x, 3, threat.z);
  const bolt = group(root);
  const points = [[-32, 258, 0], [9, 167, 0], [-14, 176, 0], [22, 107, 0], [-8, 118, 0], [0, 0, 0]];
  for (let i = 1; i < points.length; i++) rod(bolt, '!#fff4c0', points[i - 1], points[i], 4);
  bake(bolt);
  const wave = band(root, .92, 1, '#ffc477', 1);
  wave.rotation.x = -Math.PI / 2;
  const burst = glow(root, '#ff9649', 0, 20, 0, threat.radius * 2);
  sound.cue('impact', .75, (threat.x - 375) / 610, -10);
  return {
    root,
    elapsed: 0,
    duration: .38,
    move(t: number) {
      bolt.visible = t < .48;
      bolt.scale.x = Math.max(.01, 1 - 2 * t);
      wave.scale.setScalar(threat.radius * Math.sqrt(t));
      wave.material.opacity = burst.material.opacity = 1 - t;
    },
  };
}

export class FieldVisuals {
  private casts = new Map<Threat, ReturnType<typeof windup>>();
  private ward?: T.Group;

  constructor(private scene: T.Scene) {}

  protect(position?: T.Vector3) {
    if (!position) {
      if (this.ward) this.ward.visible = false;
      return;
    }
    this.ward ??= zone(this.scene, guardRadius, true).root;
    this.ward.visible = true;
    this.ward.position.set(position.x, 2, position.z);
  }

  update(
    actors: ReadonlyMap<string, { base: T.Group; badgeY: number }>,
    flights: ReturnType<typeof strike>[],
  ) {
    const pending = fieldThreats();
    for (const [threat, visual] of this.casts) {
      if (pending.includes(threat)) continue;
      visual.destroy();
      this.casts.delete(threat);
      if (threat.remaining <= 0) flights.push(strike(this.scene, threat));
      else sound.cue('clang', .45, (threat.x - 375) / 610, 3);
    }
    for (const threat of pending) {
      const caster = actors.get(threat.casterId);
      if (!caster) continue;
      const visual = this.casts.get(threat) ?? windup(this.scene, threat);
      visual.update(caster.base.position, caster.badgeY);
      this.casts.set(threat, visual);
    }
    return pending;
  }

  reset() {
    this.casts.forEach(v => v.destroy());
    this.casts.clear();
    if (this.ward) dispose(this.ward);
    this.ward = undefined;
  }
}
