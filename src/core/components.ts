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

export type SkillTag = 'heal' | 'buff' | 'debuff' | 'aoe' | 'taunt' | 'dot' | 'summon';

export type StatusEffect = 'stun' | 'shield' | 'burn' | 'poison' | 'marked' | 'rallied' | 'regeneration';

export interface StatusEffectInstance {
  type: StatusEffect;
  duration: number; // секунды до конца
  power?: number;   // для burn/poison/regeneration — сила тика; для shield — оставшийся HP щита
}

export interface StatusEffectsComponent {
  effects: StatusEffectInstance[];
}

export interface SkillComponent {
  id: string;
  type: 'attack' | 'heal' | 'taunt';
  value: number; // урон или % лечения (для taunt не используется)
  cooldown: number;
  currentCd: number;
  targetType: 'enemy' | 'ally' | 'self' | 'lowest_hp_ally' | 'all_enemies';
  tags?: SkillTag[];
  appliesStatus?: { type: StatusEffect; duration: number; power?: number };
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
  icon: string;
  cooldown: number;
  currentCd: number;
}

export interface ActiveSkillsComponent {
  skills: ActiveSkillEntry[];
}

export interface CharIdComponent {
  charId: string; // 'archer' | 'healer' | 'paladin'
}

export interface PassiveStateComponent {
  consecutiveHits: number;     // Лира: счётчик ударов по одной цели
  lastTargetId: string | null; // Лира: последняя цель
}

export interface CoverGuardComponent {
  guardedById: string;
}

export type CharacterClass = 'warrior' | 'archer' | 'mage' | 'support';

export type AttackType = 'melee' | 'ranged' | 'magic';

export interface CharacterClassComponent {
  characterClass: CharacterClass;
  attackType?: AttackType;
}

export interface EquipmentVisualComponent {
  weaponStyle?: 'bow' | 'crossbow' | 'wand' | 'staff' | 'blade' | 'shield_blade';
  armorWeight?: 'light' | 'medium' | 'heavy';
}
