// Базовые компоненты для ECS

export interface TransformComponent {
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
}

export interface StatsComponent {
  atk: number;
  def: number;
  attackCooldown: number; // в секундах
}

export interface HealthComponent {
  current: number;
  max: number;
}

export interface CooldownComponent {
  current: number; // текущее время до готовности (в секундах)
  max: number;     // максимальное время кулдауна
}

export interface TargetComponent {
  targetId: string | null;
}

export interface NameComponent {
  name: string;
}

export interface SkillComponent {
  id: string;
  type: 'attack' | 'heal';
  value: number; // урон или % лечения
  cooldown: number;
  currentCd: number;
  targetType: 'enemy' | 'ally' | 'self' | 'lowest_hp_ally';
}

export interface FactionComponent {
  side: 'player' | 'enemy';
}

export interface HitFlashComponent {
  timeLeft: number; // секунды до конца белой вспышки
}

export interface ActiveSkillEntry {
  id: string;
  name: string;
  cooldown: number;
  currentCd: number;
}

export interface ActiveSkillsComponent {
  skills: ActiveSkillEntry[];
}
