import * as T from 'three';
import { battleSystem } from '../core/battleSystem';
import { ecs } from '../core/ecs';
import type {
  CharIdComponent,
  EquipmentVisualComponent,
  FactionComponent,
  HitFlashComponent,
  StatusEffectsComponent,
  TransformComponent,
} from '../core/components';
import type { BiomeId } from '../render/battleBackground';
import { Actor } from './actors';
import { bake, box, dispose, glow, group, lights, rock, rod } from './geometry';
import { camera, shadow } from './scenery';
import { landscape } from './terrain';
import { tilt, placement, framing } from './projection';

function fighter(parent: T.Scene, id: string, enemy: boolean, kit?: EquipmentVisualComponent) {
  const base = group(parent);
  const actor = new Actor(id, enemy, kit);
  base.add(actor.root);
  shadow(base, 39);
  const mark = group(base, 0, 2, 0);
  const accent = enemy ? '#ff9b64' : '#61ffda';
  const ring = new T.Mesh(new T.RingGeometry(40, 42, 52), new T.MeshBasicMaterial({ color: accent }));
  ring.rotation.x = -Math.PI / 2;
  mark.add(ring);
  for (let i = 0; i < 4; i++) {
    const glyph = group(mark);
    glyph.rotation.y = (i * Math.PI) / 2;
    rock(glyph, '!' + accent, 43, 0, 0, 9, 2, 5, true);
  }
  bake(mark);
  const aura = glow(base, actor.tint, 0, 46, 34, 132, 0);
  const cast = group(base);
  for (let i = 0; i < 9; i++) {
    const ray = group(cast);
    ray.rotation.y = (i * 2 * Math.PI) / 9;
    rock(ray, '!' + actor.tint, 32, 0, 0, 2, 14, 3, true);
    rod(ray, '!' + actor.tint, [32, 0, 0], [-16, 0, 27.7], 0.65);
  }
  bake(cast);
  return {
    base,
    actor,
    enemy,
    mark,
    aura,
    cast,
    action: null as 'attack' | 'spell' | null,
    progress: 0,
    death: 0,
    seconds: 0,
  };
}

type Flight = { root: T.Group; elapsed: number; duration: number; move: (t: number) => void };

export class Arena {
  private scene = new T.Scene();
  private view = camera(1, 1, tilt);
  private ground?: ReturnType<typeof landscape>;
  private actors = new Map<string, ReturnType<typeof fighter>>();
  private fx: Flight[] = [];
  private time = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private floor = 440;
  private dirty = true;
  private observer: ResizeObserver;
  private canvas?: HTMLCanvasElement;
  private bounds = document.getElementById('game-container')!;
  private rightPanel = document.getElementById('battle-script-panel')!;
  private bottom = document.getElementById('bottom-bar')!;
  private scriptTab = document.getElementById('tab-script')!;
  private guide = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffe399 }),
    18,
  );
  private guideMatrix = new T.Matrix4();

  constructor(private renderer: T.WebGLRenderer) {
    lights(this.scene);
    this.guide.visible = false;
    this.guide.frustumCulled = false;
    this.scene.add(this.guide);
    this.observer = new ResizeObserver(() => {
      this.dirty = true;
    });
    for (const el of [this.bounds, this.rightPanel, this.bottom]) this.observer.observe(el);
  }
  setBackground(biome: BiomeId, seed: number) {
    if (this.ground) dispose(this.ground.land);
    this.ground = landscape(this.scene, biome, seed);
    this.dirty = true;
  }
  reset() {
    this.actors.forEach((a) => dispose(a.base));
    this.actors.clear();
    this.fx.forEach((f) => dispose(f.root));
    this.fx = [];
    if (this.ground) dispose(this.ground.land);
    this.ground = undefined;
    this.floor = 440;
    this.dirty = true;
  }

  private layout() {
    this.canvas ??= this.bounds.querySelector('canvas')!;
    const region = this.bounds.getBoundingClientRect();
    const right = this.rightPanel.getBoundingClientRect();
    const bottom = this.bottom.getBoundingClientRect();
    const stacked = right.width > 0 && right.left === 0;
    const width = right.width && !stacked ? right.left : region.width;
    const height = (stacked ? right.top : bottom.height ? bottom.top : innerHeight) - region.top;
    const frame = framing(Math.max(80, width), Math.max(80, height), region.top, this.floor);
    const { scale, left, top } = frame;
    Object.assign(this.canvas.style, {
      position: 'absolute',
      left: left + 'px',
      top: top - region.top + 'px',
      width: this.canvas.width * scale + 'px',
      height: this.canvas.height * scale + 'px',
    });
    this.view.left = -left / scale;
    this.view.right = (innerWidth - left) / scale;
    this.view.top = top / scale;
    this.view.bottom = (top - innerHeight) / scale;
    this.view.updateProjectionMatrix();
    this.dirty = false;
  }

  private slash(end: T.Vector3, enemy: boolean) {
    const root = group(this.scene, end.x, 49, end.z + 24);
    const direction = enemy ? -1 : 1;
    root.rotation.z = direction * 0.55;
    const material = new T.MeshBasicMaterial({
      color: enemy ? '#ff9b64' : '#fff3bb',
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const arc = new T.Mesh(new T.RingGeometry(54, 59, 28, 1, 0.5, 2.2), material);
    arc.rotation.x = Math.PI / 2;
    root.add(arc);
    this.fx.push({
      root,
      elapsed: 0,
      duration: 0.34,
      move(t) {
        root.rotation.y = direction * (0.5 - t) * 2.9;
        root.scale.setScalar(0.7 + 0.45 * t);
        material.opacity = Math.sin(Math.PI * t);
      },
    });
  }
  private shoot(start: T.Vector3, end: T.Vector3, hue: string) {
    const root = group(this.scene);
    rod(root, '!' + hue, [0, 0, -66], [0, 0, 0], 1.7);
    rock(root, '!#fff6b8', 0, 0, 0, 4, 4, 10, true);
    glow(root, hue, 0, 0, -5, 50);
    bake(root);
    const from = start.clone(),
      to = end.clone();
    from.y += 50;
    to.y += 42;
    this.fx.push({
      root,
      elapsed: 0,
      duration: 0.32,
      move(t) {
        root.position.lerpVectors(from, to, t);
        root.position.y += Math.sin(t * Math.PI) * 42;
        root.lookAt(to);
      },
    });
  }
  private burst(x: number, y: number, heal: boolean) {
    const where = placement(x, y + 94);
    const root = group(this.scene, where.x, 38, where.z + 28);
    const hue = heal ? '#6cffe2' : '#ffb75a';
    for (let i = 0; i < 9; i++) {
      const ray = group(root);
      ray.rotation.z = (i * Math.PI * 2) / 9;
      if (heal) {
        const cross = group(ray, 31, 0, 0);
        cross.rotation.z = -ray.rotation.z;
        box(cross, '!' + hue, 0, 0, 0, 9, 3, 2);
        box(cross, '!' + hue, 0, 0, 0, 3, 9, 2);
      } else {
        rock(ray, '!' + hue, 26, 0, 0, 9, 2, 3, true);
      }
    }
    bake(root);
    const flash = glow(root, hue, 0, 0, 0, 123);
    this.fx.push({
      root,
      elapsed: 0,
      duration: 0.38,
      move(t) {
        root.scale.setScalar(0.4 + Math.sin(t * Math.PI));
        root.position.y = 44 + 45 * t;
        root.rotation.z = heal ? 0 : t;
        flash.material.opacity = 1 - t;
      },
    });
  }

  private previewPath(ally: string | null, aim: string | undefined, time: number) {
    const from = ally && this.actors.get(ally)?.base.position;
    const to = aim && this.actors.get(aim)?.base.position;
    this.guide.visible = !!(from && to);
    if (!from || !to) return;
    const phase = (time * 1.25) % 1;
    for (let i = 0; i < this.guide.count; i++) {
      const t = 0.12 + 0.76 * ((i + phase) / this.guide.count);
      const size = 2.5 + t * 2;
      this.guideMatrix
        .makeScale(size, size, size)
        .setPosition(
          from.x + (to.x - from.x) * t,
          25 + Math.sin(Math.PI * t) * 50,
          from.z + (to.z - from.z) * t,
        );
      this.guide.setMatrixAt(i, this.guideMatrix);
    }
    this.guide.instanceMatrix.needsUpdate = true;
  }

  update(delta: number, ally: string | null, target: string | null) {
    if (!this.ground || !document.body.matches('[data-scene=preparation],[data-scene=battle]')) return;
    const prep = document.body.dataset.scene === 'preparation';
    const aim =
      prep && this.scriptTab.classList.contains('active')
        ? this.scriptTab.querySelector<HTMLElement>('.orders-board')?.dataset.quickAim
        : undefined;
    if (aim) target = aim;
    const dt = prep ? 0 : delta;
    const ambient = prep && !this.reduced.matches ? performance.now() / 1000 : this.time;
    this.time += dt;
    for (const e of ecs.getEntities()) {
      const transform = ecs.getComponent<TransformComponent>(e, 'transform');
      if (!transform) continue;
      const enemy = ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'enemy';
      let unit = this.actors.get(e.id);
      if (!unit) {
        unit = fighter(
          this.scene,
          ecs.getComponent<CharIdComponent>(e, 'charId')?.charId ?? 'default',
          enemy,
          ecs.getComponent<EquipmentVisualComponent>(e, 'equipmentVisual'),
        );
        this.actors.set(e.id, unit);
      }
      const foot = transform.y + transform.height * 0.96;
      if (foot > this.floor) {
        this.floor = foot;
        this.dirty = true;
      }
      const { x, z } = placement(transform.x + transform.width / 2, foot);
      unit.base.position.set(x, 0, z);
      unit.actor.root.scale.setScalar(transform.height * 0.0103);
      unit.actor.root.rotation.y = enemy ? -0.77 : 0.77;
      unit.mark.visible = e.id === ally || e.id === target;
    }
    this.previewPath(ally, aim, ambient);
    for (const a of battleSystem.pendingAnimations) {
      const unit = this.actors.get(a.entityId);
      const e = ecs.getEntity(a.entityId);
      if (!unit || !e) continue;
      unit.action = a.state;
      unit.progress = 0;
      const to = a.targetId;
      const victim = to && this.actors.get(to);
      if (victim && a.state === 'attack') {
        if (unit.actor.weapon === 'axe' || unit.actor.weapon === 'sword') {
          this.slash(victim.base.position, unit.enemy);
        } else {
          this.shoot(unit.base.position, victim.base.position, unit.actor.tint);
        }
      }
    }
    for (const event of battleSystem.pendingEvents) this.burst(event.x, event.y, event.type === 'heal');
    for (const [id, unit] of this.actors) {
      const e = ecs.getEntity(id);
      if (!e) {
        unit.death += dt * 3;
        unit.actor.root.rotation.x = -unit.death * 1.5;
        unit.actor.root.scale.setScalar(Math.max(0, 1 - unit.death ** 3));
        if (unit.death >= 1) {
          dispose(unit.base);
          this.actors.delete(id);
        }
        continue;
      }
      const hit = (ecs.getComponent<HitFlashComponent>(e, 'hitFlash')?.timeLeft ?? 0) > 0;
      const stunned = ecs
        .getComponent<StatusEffectsComponent>(e, 'statusEffects')
        ?.effects.some((effect) => effect.type === 'stun');
      if (!stunned) {
        unit.seconds += dt;
        unit.progress += dt * 2.15;
      }
      if (unit.progress >= 1) unit.action = null;
      const cast = unit.action === 'spell' ? Math.sin(unit.progress * Math.PI) : 0;
      unit.cast.visible = cast > 0;
      unit.cast.position.y = cast * 78;
      unit.cast.rotation.y = this.time * 3;
      unit.aura.material.opacity = hit ? 0.8 : cast;
      unit.aura.visible = hit || cast > 0;
      unit.mark.rotation.y = ambient;
      unit.actor.animate(prep ? ambient : unit.seconds, unit.action, unit.progress, hit);
    }
    this.fx = this.fx.filter((f) => {
      f.elapsed += dt;
      if (f.elapsed >= f.duration) {
        dispose(f.root);
        return false;
      }
      f.move(f.elapsed / f.duration);
      return true;
    });
    if (this.dirty) this.layout();
    this.ground.animate(ambient);
    this.renderer.render(this.scene, this.view);
  }
}
