import type { EquipmentLoadout } from './equipment';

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

export type StatusEffect = 'stun' | 'shield' | 'burn' | 'poison' | 'marked' | 'rallied' | 'regeneration' | 'weakened';

export interface StatusEffectInstance {
  type: StatusEffect;
  duration: number; // секунды до конца
  power?: number;   // для burn/poison/regeneration — сила тика; для shield — оставшийся HP щита
}

export interface StatusEffectsComponent {
  effects: StatusEffectInstance[];
}

export interface SummonUnitConfig {
  name: string;
  charId?: string;
  color: number;
  hp: number;
  atk: number;
  def: number;
  attackCooldown: number;
  characterClass?: CharacterClass;
  attackType?: AttackType;
  width?: number;
  height?: number;
}

interface SummonSkillConfig {
  limit: number;
  template: SummonUnitConfig;
}

export interface SkillComponent {
  id: string;
  type: 'attack' | 'heal' | 'taunt' | 'buff' | 'summon';
  value: number; // урон или % лечения (для taunt не используется)
  cooldown: number;
  currentCd: number;
  windup?: {
    seconds: number;
    radius: number;
    displacement?: number;
    centeredOnCaster?: boolean;
    echo?: { allyCharId: string; power: number; warning?: string };
    restorePerHit?: number;
    staggerOnMiss?: number;
  };
  targetType: 'enemy' | 'ally' | 'self' | 'lowest_hp_ally' | 'all_enemies' | 'all_allies';
  tags?: SkillTag[];
  appliesStatus?: { type: StatusEffect; duration: number; power?: number };
  summon?: SummonSkillConfig;
}

export interface FactionComponent {
  side: 'player' | 'enemy';
}

export type BattleRow = 'front' | 'back';

export interface BattlePositionComponent {
  row: BattleRow;
  summoned?: boolean;
}

export interface HitFlashComponent {
  timeLeft: number; // секунды до конца белой вспышки
}

interface ActiveSkillEntry {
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

export interface DamageAffinityComponent {
  vulnerableTo: AttackType;
  multiplier: number;
  fallbackMultiplier?: number;
}

export interface BossPhaseDef {
  thresholdHpRatio: number;
  label: string;
  attackType: AttackType;
  vulnerableTo: AttackType;
  vulnerabilityMultiplier: number;
  fallbackMultiplier?: number;
  skill: Pick<SkillComponent, 'id' | 'type' | 'value' | 'cooldown' | 'targetType' | 'tags' | 'appliesStatus' | 'summon' | 'windup'>;
  grantStatuses?: StatusEffectInstance[];
  freezeLink?: { allyCharId: string; seconds: number };
}

export interface BossPhaseComponent {
  currentPhaseIndex: number;
  phases: BossPhaseDef[];
}

export interface EquipmentVisualComponent {
  loadout?: Readonly<EquipmentLoadout>;
  weaponStyle?: 'bow' | 'crossbow' | 'wand' | 'staff' | 'blade' | 'shield_blade';
  armorWeight?: 'light' | 'medium' | 'heavy';
}
