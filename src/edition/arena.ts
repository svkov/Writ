import { sound } from './sound';
import * as T from 'three';
import { battleSystem, type AnimationEvent, type DamageEvent } from '../core/battleSystem';
import { ecs } from '../core/ecs';
import { levelManager } from '../core/levelManager';
import { facing, fieldUnit } from '../core/tacticalField';
import type {
  CharIdComponent,
  EquipmentVisualComponent,
  FactionComponent,
  SkillComponent,
  StatusEffectsComponent,
  TransformComponent,
} from '../core/components';
import type { BiomeId } from '../render/battleBackground';
import { Actor, arrow, RELEASE } from './actors';
import { castSeconds, meleeSeconds } from '../core/actionTiming';
import { contactPoint, contactTime, followThrough, freePoint, meleePose, route, sampleRoute } from './melee';
import { flightPath, shotRise } from './flight';
import { bake, box, dispose, glow, group, rock, rod, taper } from './geometry';
import { traveler } from './kingdomPeople';
import { YanReaction } from './yanReaction';
import { daylight } from './daylight';
import { camera, shadow } from './scenery';
import { landscape } from './terrain';
import { kromArena } from './kromArena';
import { tilt, placement, framing } from './projection';
import { FieldVisuals, skillForecast } from './fieldVisuals';

function floorMarker(parent: T.Group | T.Scene, radius: number, color: string) {
  const marker = group(parent, 0, 3, 0);
  const ring = new T.Mesh(
    new T.RingGeometry(radius - 2, radius, 52),
    new T.MeshBasicMaterial({ color }),
  );
  ring.rotation.x = -Math.PI / 2;
  marker.add(ring);
  for (let i = 0; i < 4; i++) {
    const glyph = group(marker);
    glyph.rotation.y = (i * Math.PI) / 2;
    rock(glyph, '!' + color, radius + 1, 0, 0, 9, 2, 5, true);
  }
  bake(marker);
  return marker;
}

function fighter(parent: T.Scene, id: string, enemy: boolean, kit?: EquipmentVisualComponent) {
  const base = group(parent);
  const actor = new Actor(id, enemy, kit);
  base.add(actor.root);
  shadow(base, 39);
  const mark = floorMarker(base, 42, enemy ? '#ff9b64' : '#61ffda');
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
    home: new T.Vector3(),
    path: undefined as ReturnType<typeof route> | undefined,
    marker: undefined as T.Group | undefined,
    forecast: undefined as ReturnType<typeof skillForecast> | undefined,
    badgeY: 0,
    walkTime: 0,
    stride: 0,
    running: 0,
    stunned: false,
    facing: enemy ? -0.77 : 0.77,
    elapsed: 0,
    progress: 0,
    charging: 0,
    shots: [] as Shot[],
    aim: undefined as T.Vector3 | undefined,
    hitTime: 0,
    incoming: 0,
    scale: 1,
    death: 0,
    seconds: 0,
  };
}

type Fighter = ReturnType<typeof fighter> & { opponent?: Fighter };

function predictedPosition(unit: Fighter, seconds: number) {
  const path = unit.path;
  if (!path || (unit.stunned && !unit.action)) return unit.base.position;
  const progress = unit.opponent
    ? meleePose(unit.elapsed + seconds).distance
    : T.MathUtils.smoothstep(unit.walkTime + seconds, 0, path.duration);
  return sampleRoute(path, progress, new T.Vector3());
}

type Shot = { victim: Fighter; destination: T.Vector3; events: DamageEvent[] };
type Flight = {
  root: T.Group;
  elapsed: number;
  duration: number;
  move: (t: number) => void;
  finish?: () => void;
};

export class Arena {
  private scene = new T.Scene();
  private lookout = group(this.scene, 270, 0, 224);
  private yan = group(this.lookout, 0, 13);
  private watch = traveler(this.yan, 'player', 'stage');
  private reaction = new YanReaction();
  private hasObserver = true;
  private lighting = daylight(this.scene);
  private indoors = false;
  private view = camera(1, 1, tilt);
  private ground?: ReturnType<typeof landscape>;
  private actors = new Map<string, Fighter>();
  private field?: FieldVisuals;
  private preparing = true;
  private fx: Flight[] = [];
  private numbers: DamageEvent[] = [];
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
    // The lookout is scenery. It must not be in the targeting or collision lists.
    const stones = group(this.lookout);
    taper(stones, '#414558', 0, 3, 0, 42, 39, 13, 8);
    taper(stones, '#b98753', 0, 9.5, 0, 38, 37, 3, 8);
    taper(stones, '#6d6673', 0, 12, 0, 37, 36, 3, 8);
    bake(stones);
    this.yan.scale.setScalar(30);
    this.yan.rotation.y = 0.47;
    this.lookout.visible = false;
    this.guide.visible = false;
    this.guide.frustumCulled = false;
    this.scene.add(this.guide);
    this.observer = new ResizeObserver(() => {
      this.dirty = true;
    });
    for (const el of [this.bounds, this.rightPanel, this.bottom]) this.observer.observe(el);
  }
  setObserverVisible(visible: boolean) {
    this.hasObserver = visible;
    this.reaction.reset();
  }
  setBackground(biome: BiomeId, seed: number) {
    if (this.ground) dispose(this.ground.land);
    this.ground = kromArena(this.scene, levelManager.currentLevel) ?? landscape(this.scene, biome, seed);
    this.indoors = biome === 'cave';
    this.dirty = true;
  }
  reset() {
    this.reaction.reset();
    this.lookout.visible = false;
    this.field?.reset();
    this.field = undefined;
    this.actors.forEach((a, id) => {
      if (a.marker) dispose(a.marker);
      const entity = ecs.getEntity(id);
      if (entity) ecs.removeComponent(entity, 'presentedTransform');
      dispose(a.base);
    });
    this.actors.clear();
    this.fx.forEach((f) => dispose(f.root));
    this.fx = [];
    this.numbers = [];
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
    const width = this.preparing && right.width && !stacked ? right.left : region.width;
    let start = region.top;
    let end = stacked ? right.top : bottom.height ? bottom.top : innerHeight;
    let insetLeft = 0;
    if (!this.preparing) {
      const css = getComputedStyle(document.body);
      start = Math.max(start, parseFloat(css.getPropertyValue('--battle-safe-top')) || 64);
      if (this.field) start += parseFloat(css.getPropertyValue('--warning-space')) || 60;
      end = innerHeight - (parseFloat(css.getPropertyValue('--battle-safe-bottom')) || 106);
      const party = document.querySelector('.battle-party');
      if (party && getComputedStyle(party).flexDirection === 'column') {
        insetLeft = party.getBoundingClientRect().right + 13;
      }
    }
    const frame = framing(Math.max(80, width), Math.max(80, end - start), start, this.floor, insetLeft);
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

  private launch(unit: Fighter, shot: Shot) {
    const { actor } = unit;
    const start = actor.muzzle.getWorldPosition(new T.Vector3());
    const end = shot.destination.clone();
    const correction = new T.Vector3();
    const distance = start.distanceTo(end);
    const melee = actor.weapon === 'axe' || actor.weapon === 'sword';
    const bow = actor.weapon === 'bow';
    const heal = shot.events.some((e) => e.type === 'heal');
    const hue = heal ? '#62ffbd' : actor.tint;
    const pan = (start.x - 375) / 610;
    const cue = heal
      ? 'heal'
      : bow
        ? 'arrow'
        : actor.weapon === 'axe'
          ? 'axe'
          : melee
            ? 'blade'
            : actor.weapon === 'vial'
              ? 'vial'
              : 'magic';
    sound.cue(cue, 0.56, pan, unit.enemy ? -3 : 1);
    const root = group(this.scene);
    const velocity = new T.Vector3();
    const path = flightPath(start, end, melee ? 4 : shotRise(distance));
    const direction = new T.Vector3(0, 0, 1);
    let sweep: T.Mesh<T.RingGeometry, T.MeshBasicMaterial> | undefined;
    if (melee) {
      sweep = new T.Mesh(
        new T.RingGeometry(47, 53, 26, 1, -1.08, 2.16),
        new T.MeshBasicMaterial({
          color: unit.enemy ? '#ff9b64' : '#ffebad',
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
        }),
      );
      sweep.rotation.y = -Math.PI / 2;
      sweep.rotation.x = 0.35;
      sweep.position.z = -49;
      root.add(sweep);
    } else if (bow) {
      arrow(root, hue);
      root.scale.copy(actor.root.scale);
    } else {
      rock(root, '!' + hue, 0, 0, -6, 8, 8, 13, true);
      rock(root, '!#fff8df', 0, 0, 1, 5, 5, 8, true);
      for (let i = 1; i <= 5; i++) {
        const r = 5 - i * 0.8;
        rock(root, '!' + hue, 0, 0, -9 * i - 9, r, r, 6, true);
      }
      glow(root, hue, 0, 0, 2, 65);
      bake(root);
    }
    const orientation = actor.muzzle.getWorldQuaternion(new T.Quaternion());
    const duration = melee ? 0.13 : T.MathUtils.clamp(distance / 1750, 0.14, castSeconds * (1 - RELEASE));
    const flight: Flight = {
      root,
      elapsed: 0,
      duration,
      move(t) {
        path(t, root.position, velocity);
        correction.subVectors(shot.victim.base.position, end);
        correction.y = 0;
        root.position.addScaledVector(correction, t * t);
        velocity.addScaledVector(correction, 2 * t);
        root.quaternion.setFromUnitVectors(direction, velocity.normalize());
        if (bow && t < 0.18) root.quaternion.slerp(orientation, 1 - t / 0.18);
        if (sweep) {
          sweep.material.opacity = Math.sin(t * Math.PI) * 0.92;
          root.rotateZ((unit.enemy ? 1 : -1) * (t - 0.5) * 2.5);
          root.scale.setScalar(0.45 + 0.65 * t);
        }
      },
      finish: () => {
        shot.victim.incoming--;
        const at = (shot.victim.base.position.x - 375) / 610;
        if (!heal)
          sound.cue(!shot.events.length || melee ? 'clang' : 'impact', 0.46, at, unit.enemy ? -4 : 0);
        for (const event of shot.events) this.impact(event, shot.victim);
      },
    };
    flight.move(0);
    this.fx.push(flight);
  }

  private prepareMotion(animation: AnimationEvent, claimed: Set<DamageEvent>) {
    const unit = this.actors.get(animation.entityId);
    if (!unit) return;
    const ids = animation.targetIds ?? (animation.targetId ? [animation.targetId] : []);
    for (const id of new Set(ids)) {
      const victim = this.actors.get(id);
      if (!victim) continue;
      const events = (animation.impacts ?? []).filter((hit) => hit.targetId === id);
      events.forEach((event) => claimed.add(event));
      const destination = victim.base.position.clone();
      destination.y = 48 * victim.actor.root.scale.y;
      victim.incoming++;
      unit.shots.push({ victim, destination, events });
    }
    const first = unit.shots[0];
    const weapon = unit.actor.weapon;
    unit.action =
      first && (weapon === 'bow' || weapon === 'axe' || weapon === 'sword') ? 'attack' : animation.state;
    unit.opponent = animation.closeIn ? first?.victim : undefined;
    if (unit.opponent && unit.marker && unit.path) {
      dispose(unit.marker);
      unit.marker = undefined;
    }
    unit.path = undefined;
    unit.elapsed = 0;
    if (first || unit.action !== 'spell') unit.charging = 0;
    unit.progress = unit.charging * .28;
    unit.aim = first ? new T.Vector3() : undefined;
    const pan = (unit.base.position.x - 375) / 610;
    if (first && weapon === 'bow') sound.cue('draw', 0.32, pan);
    if (!first) sound.cue(weapon === 'sword' ? 'shield' : 'magic', 0.46, pan, unit.enemy ? -5 : 3);
  }

  private occupied(unit: Fighter, victim?: Fighter) {
    const points: T.Vector3[] = [];
    for (const other of this.actors.values()) {
      if (other === unit || other === victim || other.death) continue;
      points.push(other.path?.to ?? other.base.position);
    }
    return points;
  }

  moveTo(entityId: string, x: number, y: number) {
    const unit = this.actors.get(entityId);
    if (!unit || unit.enemy || !ecs.getEntity(entityId) || document.body.dataset.scene !== 'battle') return false;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (fieldUnit(entityId)) return battleSystem.moveFighter(entityId, x, y);
    const point = freePoint(x, y, this.occupied(unit), Math.min(510, this.floor));
    unit.marker ??= floorMarker(this.scene, 23, '#69ffe3');
    unit.marker.position.set(point.x, 3, point.z);
    if (!unit.action) unit.path = undefined;
    return true;
  }

  private planApproach(unit: Fighter, planning: Set<Fighter>) {
    const victim = unit.opponent;
    if (!victim || unit.path || planning.has(unit)) return;
    planning.add(unit);
    // Resolve the leader's destination first when several fighters chase one another.
    const duel = victim.opponent === unit && !victim.path;
    if (!duel) this.planApproach(victim, planning);
    const from = unit.base.position;
    const target = predictedPosition(victim, contactTime);
    const occupied = this.occupied(unit, victim);
    const goal = contactPoint(from, target, occupied, this.floor, duel);
    unit.path = route(from, goal, [...occupied, target], this.floor);
    if (duel) {
      const mirror = from.clone().add(target).sub(goal);
      victim.path = route(target, mirror, occupied, this.floor);
    }
  }

  private footwork(unit: Fighter, x: number, z: number, dt: number) {
    const victim = unit.opponent;
    const pos = unit.base.position;
    const distance = Math.hypot(pos.x - x, pos.z - z);
    unit.running = Math.min(1, distance / (dt * 320));
    if (distance > 0.01) {
      const stride = unit.stride;
      unit.stride += Math.min(distance / 19, dt * 38);
      if (Math.floor(stride / Math.PI) !== Math.floor(unit.stride / Math.PI))
        sound.cue('step', 0.18, (pos.x - 375) / 610, 3);
      unit.facing = Math.atan2(pos.x - x, pos.z - z);
    }
    const target = victim ?? unit.shots[0]?.victim;
    if (target && target !== unit && (!victim || unit.progress || !distance)) {
      const aim = target.base.position;
      unit.facing = Math.atan2(aim.x - pos.x, aim.z - pos.z);
    }
    const rotation = unit.actor.root.rotation;
    const turn = unit.facing - rotation.y;
    rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 23);
  }

  private advanceFormation(dt: number) {
    let guard: T.Vector3 | undefined;
    for (const [id, unit] of this.actors) {
      const entity = ecs.getEntity(id);
      if (this.field) {
        const goal = fieldUnit(id)?.goal;
        if (goal && !unit.enemy) {
          unit.marker ??= floorMarker(this.scene, 23, '#69ffe3');
          unit.marker.position.set(goal.x, 3, goal.z);
        } else if (unit.marker) {
          dispose(unit.marker);
          unit.marker = undefined;
        }
        continue;
      }
      if (!entity && unit.marker) {
        dispose(unit.marker);
        unit.marker = undefined;
        if (!unit.opponent) unit.path = undefined;
      }
      if (entity && unit.marker && !unit.action && !unit.path) {
        const occupied = this.occupied(unit);
        const { x, z } = unit.marker.position;
        const goal = freePoint(x, z * Math.sin(tilt), occupied, Math.min(510, this.floor));
        unit.marker.position.set(goal.x, 3, goal.z);
        unit.path = route(unit.base.position, goal, occupied, this.floor);
        unit.walkTime = 0;
      }
    }
    if (!this.field) {
      const planning = new Set<Fighter>();
      for (const unit of this.actors.values()) this.planApproach(unit, planning);
      for (const unit of this.actors.values()) {
        if (!unit.opponent || !unit.path || !unit.shots.length) continue;
        followThrough(
          unit.path.to,
          predictedPosition(unit.opponent, contactTime - unit.elapsed),
          unit.elapsed,
          dt,
          this.occupied(unit, unit.opponent),
          this.floor,
        );
      }
    }
    for (const [id, unit] of this.actors) {
      const entity = ecs.getEntity(id);
      const pos = unit.base.position;
      const x = pos.x, z = pos.z;
      const victim = unit.opponent;
      let pushed = false;
      if (unit.action) unit.elapsed += dt;
      if (unit.action && !victim) unit.progress = T.MathUtils.lerp(unit.charging * .28, 1, unit.elapsed / castSeconds);
      if (this.field) {
        // The simulation owns movement here, including melee lunges and forced displacement.
        const position = fieldUnit(id);
        if (position) {
          pos.set(position.x, 0, position.z);
          if (position.guard && !unit.stunned) guard = pos;
          const root = unit.actor.root;
          const motion = position.motion;
          if (motion?.kind === 'push') {
            pushed = true;
            unit.running = 0;
            const dx = motion.to.x - motion.from.x;
            const dz = motion.to.z - motion.from.z;
            const length = Math.max(1, Math.hypot(dx, dz));
            const lift = Math.sin(Math.PI * motion.left / motion.seconds) * Math.min(1, length / 96);
            root.position.y = 14 * lift;
            root.rotation.x = -.21 * lift * dz / length;
            root.rotation.z = .21 * lift * dx / length;
          } else if (root.position.y) {
            root.position.y = root.rotation.x = root.rotation.z = 0;
          }
          if (!position.motion && !unit.stunned && !unit.shots.length) {
            const aim = facing(position);
            unit.facing = Math.atan2(aim.x, aim.z);
          }
        }
        if (victim) unit.progress = meleePose(unit.elapsed).swing;
      } else if (victim && unit.path) {
        const pose = meleePose(unit.elapsed);
        unit.progress = pose.swing;
        sampleRoute(unit.path, pose.distance, pos);
      } else if (unit.marker && unit.path && !unit.action && entity && !unit.stunned) {
        unit.walkTime += dt;
        const t = T.MathUtils.smoothstep(unit.walkTime, 0, unit.path.duration);
        sampleRoute(unit.path, t, pos);
        if (t >= 1) {
          dispose(unit.marker);
          unit.marker = undefined;
          unit.path = undefined;
        }
      }
      if (dt > 0 && !pushed) this.footwork(unit, x, z, dt);
      if (entity && !this.preparing) {
        const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
        if (transform) ecs.addComponent(entity, 'presentedTransform', {
          ...transform,
          x: transform.x + pos.x - unit.home.x,
          y: transform.y + (pos.z - unit.home.z) * Math.sin(tilt),
        });
      }
    }
    this.field?.protect(guard);
    for (const unit of this.actors.values()) {
      for (const shot of unit.shots) {
        shot.destination.x = shot.victim.base.position.x;
        shot.destination.z = shot.victim.base.position.z;
      }
      const first = unit.shots[0];
      if (first && unit.aim) {
        const aim = unit.aim.subVectors(first.destination, unit.base.position);
        aim.y -= 57 * unit.scale;
        if (unit.actor.weapon === 'bow') aim.y += 4 * shotRise(aim.length());
        aim.normalize();
      }
    }
  }

  private impact(event: DamageEvent, victim?: Fighter) {
    const heal = event.type === 'heal';
    if (victim && !heal) victim.hitTime = 0.14;
    this.numbers.push(
      victim
        ? {
            ...event,
            x: event.x + victim.base.position.x - victim.home.x,
            y: event.y + (victim.base.position.z - victim.home.z) * Math.sin(tilt),
          }
        : event,
    );
    const where = victim?.base.position ?? placement(event.x, event.y + 94);
    const root = group(this.scene, where.x, 44, where.z + 28);
    root.scale.setScalar(0.4);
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
    this.numbers = [];
    if (!this.ground || !document.body.matches('[data-scene=preparation],[data-scene=battle]'))
      return this.numbers;
    const prep = document.body.dataset.scene === 'preparation';
    if (this.preparing !== prep) {
      this.preparing = prep;
      this.dirty = true;
    }
    const aim =
      prep && this.scriptTab.classList.contains('active')
        ? this.scriptTab.querySelector<HTMLElement>('.orders-board')?.dataset.quickAim
        : undefined;
    if (aim) target = aim;
    const dt = prep ? 0 : delta;
    sound.pause(!prep && dt === 0);
    const ambient = prep && !this.reduced.matches ? performance.now() / 1000 : this.time;
    this.time += dt;
    for (const e of ecs.getEntities()) {
      const transform = ecs.getComponent<TransformComponent>(e, 'transform');
      if (!transform) continue;
      const enemy = ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'enemy';
      if (!prep && !this.field && fieldUnit(e.id)) {
        this.field = new FieldVisuals(this.scene);
        this.dirty = true;
      }
      let unit = this.actors.get(e.id);
      const kit = ecs.getComponent<EquipmentVisualComponent>(e, 'equipmentVisual');
      if (unit && prep && unit.actor.equipment !== kit) {
        dispose(unit.base);
        unit = undefined;
      }
      const spawn = !unit;
      if (!unit) {
        unit = fighter(
          this.scene,
          ecs.getComponent<CharIdComponent>(e, 'charId')?.charId ?? 'default',
          enemy,
          kit,
        );
        this.actors.set(e.id, unit);
      }
      const foot = transform.y + transform.height * 0.96;
      const effects = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects')?.effects;
      unit.stunned = !!effects?.some((effect) => effect.type === 'stun');
      // Pixi uses the strip above each name for status icons only while effects are active.
      if (enemy) unit.badgeY = (foot - transform.y + (effects?.length ? 73 : 52)) / Math.cos(tilt);
      if (foot > this.floor) {
        this.floor = foot;
        this.dirty = true;
      }
      const { x, z } = placement(transform.x + transform.width / 2, foot);
      unit.home.set(x, 0, z);
      if (spawn || prep) {
        unit.base.position.copy(unit.home);
        unit.actor.root.rotation.y = unit.facing = enemy ? -0.77 : 0.77;
        if (prep) ecs.removeComponent(e, 'presentedTransform');
      }
      unit.scale = transform.height * 0.0103;
      unit.actor.root.scale.setScalar(unit.scale);
      unit.mark.visible = e.id === ally || e.id === target;
    }
    this.previewPath(ally, aim, ambient);
    const claimed = new Set<DamageEvent>();
    for (const a of battleSystem.pendingAnimations) this.prepareMotion(a, claimed);
    this.advanceFormation(dt);
    // Previous flights must track this frame's feet before landing and creating their bursts.
    for (const unit of this.actors.values()) unit.hitTime = Math.max(0, unit.hitTime - dt);
    const active = this.fx;
    this.fx = [];
    for (const f of active) {
      f.elapsed += dt;
      if (f.elapsed >= f.duration) {
        f.finish?.();
        dispose(f.root);
      } else {
        f.move(f.elapsed / f.duration);
        this.fx.push(f);
      }
    }
    const threats = this.field?.update(this.actors, this.fx);
    for (const event of battleSystem.pendingEvents) {
      if (!claimed.has(event)) this.impact(event, this.actors.get(event.targetId));
    }
    for (const [id, unit] of this.actors) {
      const e = ecs.getEntity(id);
      if (unit.enemy && !this.field) {
        const skill = e && !prep && ecs.getComponent<SkillComponent>(e, 'skill');
        if (e && skill && skill.currentCd > 0 && skill.currentCd <= 1.2 && !unit.stunned) {
          unit.forecast ??= skillForecast(unit.base);
          unit.forecast.badge.position.y = unit.badgeY;
          unit.forecast.badge.visible = true;
          unit.forecast.set(1 - skill.currentCd / 1.2);
        } else if (unit.forecast) unit.forecast.badge.visible = false;
      }
      if (!e && !unit.incoming && !unit.shots.length) {
        if (unit.death === 0 && dt > 0 && this.hasObserver)
          this.reaction.witness(unit.enemy ? 'enemy' : 'ally');
        unit.mark.visible = unit.cast.visible = unit.aura.visible = false;
        unit.death += dt * 3;
        unit.actor.root.rotation.x = -unit.death * 1.5;
        unit.actor.root.scale.setScalar(unit.scale * Math.max(0, 1 - unit.death ** 3));
        if (unit.death >= 1) {
          dispose(unit.base);
          this.actors.delete(id);
        }
        continue;
      }
      const hit = unit.hitTime > 0;
      if (!unit.stunned || unit.action) unit.seconds += dt;
      if (unit.shots.length && unit.progress >= RELEASE) {
        // Sample the exact release pose even if a slow frame skipped past it.
        unit.actor.animate(unit.seconds, unit.action, RELEASE, hit, unit.aim);
        for (const shot of unit.shots) this.launch(unit, shot);
        unit.shots.length = 0;
      }
      if (unit.action && unit.elapsed >= (unit.opponent ? meleeSeconds : castSeconds)) {
        unit.action = null;
        unit.opponent = undefined;
        unit.path = undefined;
      }
      const intent = threats?.find(t => t.casterId === id);
      if (!unit.action) unit.charging = intent ? Math.min(1, (intent.duration - intent.remaining) / .32) : 0;
      const charging = !unit.action && unit.charging > 0;
      const cast = unit.action === 'spell' ? Math.sin(unit.progress * Math.PI) : unit.charging * .7;
      unit.cast.visible = cast > 0;
      unit.cast.position.y = cast * 78;
      unit.cast.rotation.y = this.time * 3;
      unit.aura.material.opacity = hit ? 0.8 : cast;
      unit.aura.visible = hit || cast > 0;
      unit.mark.rotation.y = ambient;
      unit.actor.animate(
        prep ? ambient : unit.seconds,
        charging ? 'spell' : unit.action,
        charging ? unit.charging * .28 : unit.progress,
        hit,
        unit.aim,
        unit.stride,
        unit.running,
      );
    }
    this.lookout.visible = this.hasObserver && !prep;
    if (this.lookout.visible) {
      const gesture = this.reaction.step(dt, this.reduced.matches);
      this.watch(this.reduced.matches ? 0 : this.time, 0, gesture);
    }
    if (this.dirty) this.layout();
    this.ground.animate(this.reduced.matches ? 0 : ambient);
    this.lighting(this.renderer.domElement, this.indoors);
    this.renderer.render(this.scene, this.view);
    return this.numbers;
  }
}
