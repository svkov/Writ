import { ecs, type Entity } from './ecs';
import { approachSeconds } from './actionTiming';
import { archetype } from './forging';
import type {
  CharIdComponent,
  CharacterClassComponent,
  FactionComponent,
  HealthComponent,
  SkillComponent,
  StatusEffectsComponent,
  TargetComponent,
  TransformComponent,
} from './components';
import { placement, tilt, routeBend, type GroundPoint as Point } from './fieldGeometry';

export type FieldOrder = 'evade' | 'interrupt' | 'distance' | 'retreat' | 'guard' | 'flank';
export interface Threat extends Point {
  casterId: string;
  name: string;
  radius: number;
  duration: number;
  remaining: number;
  displacement: number;
  echo?: { allyId: string; power: number; warning?: string };
}

export const guardRadius = 155;
// A frame and a skipped fight can split the same tick into different floating-point steps.
export function fieldCountdown(left: number, seconds: number) {
  const next = left - seconds;
  return next < 1e-8 ? 0 : next;
}

const depth = Math.sin(tilt);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Point): Point => ({ x: p.x, z: p.z });
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

interface FieldUnit extends Point {
  id: string;
  player: boolean;
  guard: boolean;
  field: TacticalField;
  threat?: Threat;
  goal?: Point;
  motion?: {
    to: Point;
    from: Point;
    bend: Point;
    left: number;
    seconds: number;
    kind: 'walk' | 'strike' | 'push';
  };
  retry: Partial<Record<FieldOrder, number>>;
  avoid: Threat[];
  holding: number;
  guarding?: string;
}

export function fieldUnit(id: string) {
  const e = ecs.getEntity(id);
  return e && ecs.getComponent<FieldUnit>(e, 'fieldUnit');
}

function units() {
  const result: FieldUnit[] = [];
  for (const entity of ecs.getEntities()) {
    const unit = ecs.getComponent<FieldUnit>(entity, 'fieldUnit');
    if (unit && (ecs.getComponent<HealthComponent>(entity, 'health')?.current ?? 0) > 0) result.push(unit);
  }
  return result;
}

export function fieldThreats() {
  const threats: Threat[] = [];
  for (const entity of ecs.getEntities()) {
    const threat = ecs.getComponent<FieldUnit>(entity, 'fieldUnit')?.threat;
    if (threat) threats.push(threat);
  }
  return threats.sort((a, b) => a.remaining - b.remaining);
}

export function inDanger(id: string) {
  const unit = fieldUnit(id);
  return !!unit?.player && fieldThreats().some((t) => distance(t, unit) <= t.radius);
}

function stunned(id: string) {
  const entity = ecs.getEntity(id);
  return (
    entity &&
    ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects')?.effects.some((e) => e.type === 'stun')
  );
}

export function isGuarded(id: string) {
  const unit = fieldUnit(id);
  return (
    !!unit?.player &&
    !unit.guard &&
    units().some((other) => other.guard && !stunned(other.id) && distance(unit, other) <= guardRadius)
  );
}

const nearby = (unit: FieldUnit) =>
  units()
    .filter((o) => o.player !== unit.player)
    .sort((a, b) => distance(a, unit) - distance(b, unit))[0];
export function enemyNear(id: string) {
  const unit = fieldUnit(id);
  const foe = unit && nearby(unit);
  return !!unit && !!foe && closeEnoughToParry(unit, foe);
}

function closeEnoughToParry(a: Point, b: Point) {
  return distance(a, b) < 165;
}

export function parriesShot(shooterId: string, duelistId: string) {
  const shooter = fieldUnit(shooterId);
  const duelist = fieldUnit(duelistId);
  return !!shooter && !!duelist && closeEnoughToParry(shooter, duelist);
}

function targetOf(unit: FieldUnit) {
  const e = ecs.getEntity(unit.id);
  const id = e && ecs.getComponent<TargetComponent>(e, 'target')?.targetId;
  return (id && fieldUnit(id)) || nearby(unit);
}

function direction(from: Point, to: Point) {
  const d = distance(from, to);
  return d < 0.01 ? { x: 1, z: 0 } : { x: (to.x - from.x) / d, z: (to.z - from.z) / d };
}

export function facing(unit: FieldUnit) {
  const target = unit.threat ?? targetOf(unit);
  return target ? direction(unit, target) : { x: unit.player ? 1 : -1, z: 0 };
}

function melee(id: string) {
  const entity = ecs.getEntity(id);
  return (
    !!entity && ecs.getComponent<CharacterClassComponent>(entity, 'characterClass')?.attackType === 'melee'
  );
}

export function backstab(attackerId: string, targetId: string) {
  const attacker = fieldUnit(attackerId);
  const target = fieldUnit(targetId);
  if (
    !attacker?.player ||
    !target ||
    target.player ||
    !melee(attacker.id) ||
    distance(attacker, target) > 133
  )
    return false;
  const forward = facing(target);
  const flank = direction(target, attacker);
  return forward.x * flank.x + forward.z * flank.z < -0.45;
}

function protectedAlly(charId?: string) {
  const ally = ecs
    .getEntities()
    .find((e) => charId && ecs.getComponent<CharIdComponent>(e, 'charId')?.charId === charId);
  return ally && fieldUnit(ally.id);
}

export function canFieldOrder(id: string, order: FieldOrder, allyCharId?: string) {
  const unit = fieldUnit(id);
  if (!unit?.player || stunned(id)) return false;
  if (order === 'interrupt') return !unit.field.interruptCooldown && fieldThreats().length > 0;
  if (unit.motion || unit.goal || unit.retry[order]) return false;
  switch (order) {
    case 'evade':
      return inDanger(id);
    case 'distance':
      return !melee(id) && enemyNear(id);
    case 'retreat': {
      const enemy = nearby(unit);
      return inDanger(id) || (!!enemy && distance(unit, enemy) < 280);
    }
    case 'guard': {
      const ally = protectedAlly(allyCharId);
      return (
        unit.guard &&
        !!ally?.player &&
        !ally.guard &&
        (unit.guarding !== ally.id || distance(unit, ally) > guardRadius)
      );
    }
    case 'flank': {
      if (unit.guarding && fieldUnit(unit.guarding)) return false;
      const target = targetOf(unit);
      return melee(id) && !!target && targetOf(target)?.id !== id && !backstab(id, target.id);
    }
    default:
      return false;
  }
}

export class TacticalField {
  interruptCooldown = 0;
  private bottom = 440;

  private travel(
    unit: FieldUnit,
    to: Point,
    seconds: number,
    kind: NonNullable<FieldUnit['motion']>['kind'],
  ) {
    const bend =
      kind === 'push'
        ? { x: 0, z: 0 }
        : routeBend(
            unit,
            to,
            units().filter((o) => o.id !== unit.id),
            this.bottom,
          );
    unit.motion = { to: point(to), from: point(unit), bend, left: seconds, seconds, kind };
  }

  static start() {
    const entities = ecs.getEntities();
    if (!entities.some((e) => ecs.getComponent<SkillComponent>(e, 'skill')?.windup)) return;
    const field = new TacticalField();
    for (const e of entities) field.spawn(e);
    return field;
  }

  spawn(entity: Entity) {
    const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
    if (!transform) return;
    const foot = transform.y + transform.height * 0.96;
    this.bottom = Math.max(this.bottom, foot);
    const player = ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'player';
    ecs.addComponent<FieldUnit>(entity, 'fieldUnit', {
      ...placement(transform.x + transform.width / 2, foot),
      field: this,
      id: entity.id,
      player,
      guard: player && archetype(ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId ?? '') === 'paladin',
      retry: {},
      avoid: [],
      holding: 0,
    });
  }

  // Also avoid overlapping feet in the tilted camera. Reserve destinations before the next hero plans.
  private choose(unit: FieldUnit, points: Point[], score: (p: Point) => number, safe = false) {
    const occupied = units()
      .filter((u) => u !== unit)
      .map((u) => u.goal ?? u.motion?.to ?? u);
    const threats = safe ? fieldThreats() : [];
    let best = point(unit);
    let cost = Infinity;
    for (const p of points) {
      const candidate = { x: clamp(p.x, 68, 682), z: clamp(p.z, 149 / depth, this.bottom / depth) };
      let value = score(candidate);
      for (const o of occupied) {
        const projected = Math.hypot(candidate.x - o.x, (candidate.z - o.z) * depth);
        value += Math.max(0, 62 - projected) ** 2 * 0.32;
      }
      for (const t of threats) value += Math.max(0, t.radius + 22 - distance(candidate, t)) * 300;
      if (value < cost) {
        best = candidate;
        cost = value;
      }
    }
    return best;
  }

  private ring(center: Point, radius: number) {
    return Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12;
      return { x: center.x + radius * Math.cos(a), z: center.z + radius * Math.sin(a) };
    });
  }

  move(id: string, x: number, y: number) {
    const unit = fieldUnit(id);
    if (!unit?.player || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const p = placement(x, y);
    const goal = this.choose(unit, [p, ...this.ring(p, 77)], (v) => distance(p, v));
    this.walk(unit, goal);
    unit.guarding = undefined;
    return true;
  }

  private walk(unit: FieldUnit, goal: Point) {
    if (unit.motion?.kind === 'walk') unit.motion = undefined;
    unit.goal = point(goal);
    unit.avoid = fieldThreats().filter(
      (t) => (unit.avoid.includes(t) || distance(t, unit) <= t.radius) && distance(t, goal) > t.radius,
    );
  }

  maneuver(id: string, order: FieldOrder, allyCharId?: string) {
    const unit = fieldUnit(id);
    if (!unit?.player) return false;
    const target = targetOf(unit);
    if (!target) return false;
    let goal: Point;
    if (order === 'guard') {
      const ally = protectedAlly(allyCharId);
      if (!ally || !unit.guard || !ally.player || ally.guard) return false;
      unit.guarding = ally.id;
      if (distance(unit, ally) <= guardRadius) return true;
      goal = this.choose(
        unit,
        this.ring(ally, 94),
        (p) => distance(p, target) + distance(p, unit) * 0.25,
        true,
      );
    } else if (order === 'flank') {
      const forward = facing(target);
      goal = this.choose(
        unit,
        this.ring(target, 97),
        (p) => (p.x - target.x) * forward.x + (p.z - target.z) * forward.z + 0.08 * distance(p, unit),
        true,
      );
    } else {
      const foes = units().filter((o) => !o.player);
      const points = [90, 150, 210, 280, 360].flatMap((d) => this.ring(unit, d));
      goal = this.choose(
        unit,
        points,
        (p) => {
          const nearest = Math.min(...foes.map((foe) => distance(p, foe)));
          return (
            distance(p, unit) +
            (order === 'evade' ? 0 : Math.max(0, (order === 'retreat' ? 295 : 228) - nearest) * 4)
          );
        },
        true,
      );
    }
    this.walk(unit, goal);
    unit.retry[order] = order === 'evade' ? 0.35 : 2.4;
    if (order === 'retreat') unit.holding = 2.1;
    return true;
  }

  // A melee script must not send a fighter straight back into the blast it just dodged.
  hold(id: string, targetId?: string) {
    const unit = fieldUnit(id);
    if (!unit) return false;
    if (unit.goal || unit.motion?.kind === 'push') return true;
    if (!unit.player || !melee(id)) return false;
    const foe = targetId ? fieldUnit(targetId) : targetOf(unit);
    if (!foe) return false;
    const ally = unit.guarding && fieldUnit(unit.guarding);
    return (
      unit.avoid.some((t) => fieldUnit(t.casterId)?.threat === t && distance(t, foe) < t.radius + 95) ||
      (distance(unit, foe) > 120 && (unit.holding > 0 || (!!ally && distance(ally, foe) > guardRadius + 65)))
    );
  }

  approach(id: string, targetId: string) {
    const unit = fieldUnit(id);
    const target = fieldUnit(targetId);
    if (!unit || !target || unit.player === target.player || unit.goal || unit.motion?.kind === 'push')
      return;
    const aim = target.motion?.to ?? target;
    if (distance(unit, aim) >= 64 && distance(unit, aim) <= 107) return;
    const p = this.choose(unit, this.ring(aim, 89), (candidate) => distance(unit, candidate));
    this.travel(unit, p, approachSeconds, 'strike');
  }

  displace(id: string, caster: Point, amount: number) {
    const unit = fieldUnit(id);
    if (!unit || !amount) return;
    const dir = direction(caster, unit);
    const d = Math.max(amount, -Math.max(0, distance(unit, caster) - 80));
    if (!d) return;
    const p = { x: unit.x + d * dir.x, z: unit.z + d * dir.z };
    const goal = this.choose(unit, [p, ...this.ring(p, 47)], (v) => distance(v, p));
    unit.goal = undefined;
    this.travel(unit, goal, 0.27, 'push');
  }

  advance(seconds: number, busy: (id: string) => boolean) {
    this.interruptCooldown = fieldCountdown(this.interruptCooldown, seconds);
    for (const unit of units()) {
      unit.holding = fieldCountdown(unit.holding, seconds);
      for (const key of Object.keys(unit.retry) as FieldOrder[]) {
        unit.retry[key] = fieldCountdown(unit.retry[key]!, seconds);
      }
      if (unit.goal && !unit.motion && !busy(unit.id)) {
        const dashing = unit.avoid.some((t) => fieldUnit(t.casterId)?.threat === t);
        this.travel(
          unit,
          unit.goal,
          Math.max(0.16, distance(unit, unit.goal) / (dashing ? 940 : 600)),
          'walk',
        );
      }
      const path = unit.motion;
      if (!path || (path.kind === 'walk' && stunned(unit.id))) continue;
      path.left = fieldCountdown(path.left, seconds);
      const t = clamp(1 - path.left / path.seconds, 0, 1);
      const delta = t * t * (3 - 2 * t);
      const arc = 4 * delta * (1 - delta);
      unit.x = path.from.x + (path.to.x - path.from.x) * delta + arc * path.bend.x;
      unit.z = path.from.z + (path.to.z - path.from.z) * delta + arc * path.bend.z;
      if (t >= 1) {
        unit.motion = undefined;
        if (path.kind === 'walk') unit.goal = undefined;
      }
    }
  }
}
