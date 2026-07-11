import { ecs, Entity } from './ecs';
import {
  TransformComponent, StatsComponent, HealthComponent, CooldownComponent,
  TargetComponent, NameComponent, SkillComponent, FactionComponent, ActiveSkillsComponent,
  CharIdComponent, PassiveStateComponent, CharacterClassComponent, CharacterClass, StatusEffect, AttackType,
  EquipmentVisualComponent, StatusEffectsComponent, DamageAffinityComponent, BossPhaseComponent, BossPhaseDef,
  BattlePositionComponent, BattleRow,
} from './components';
import { battleSystem } from './battleSystem';
import { scriptEngine } from './scriptEngine';
import { inputSystem } from './inputSystem';
import { roster, CharacterState, CHARACTER_DEFS } from './roster';
import { narrativeManager } from './narrativeManager';
import { combatStats } from './combatStats';
import type { EntityBattleStats, LevelObjective } from './combatStats';
import type { BiomeId } from '../render/battleBackground';
import { getUnlockedSkills } from './skillTree';
import { rollLootItems } from './equipment';
import { worldMap, type WorldNode } from './worldMap';
import { endlessModeManager, EndlessArchetypeId } from './endlessModeManager';
import { replayRecorder, ReplayParticipant } from './replayRecorder';
import type { ReplayData } from './replayRecorder';
import { emitChapter1Complete, emitFirstAutoWin } from '../analytics/funnelHooks';
import { buildBattleCompletedPayload } from '../analytics/battleTelemetry';
import { analyticsTracker } from '../analytics/track';
import {
  applyPostBattleRewardPlan,
  buildPostBattleRewardPlan,
  buildRewardSummaryViewModel,
  type LevelRewardDefinition,
  type PostBattleRewardPlan,
  type RewardApplicationResult,
  type RewardApplicationAdapter,
  type RewardSummaryViewModel,
} from './postBattleRewards';
import { shouldCelebrateFirstAutoWin } from './firstAutoWin';
import { buildBattleSummaryFromRuntime, type BattleSummary } from './battleSummary';
import {
  buildEncounterViewModel,
  buildEnemyViewModel,
  type EncounterViewModel,
  type EnemyViewModel,
} from './enemyViewModel';
import { text, textf } from '../content/texts';
import { scriptLibrary } from './scriptLibrary';

export interface EnemyAiCard {
  rank: 'elite' | 'boss';
  tactics: string[];
  weaknesses?: string[];
}

interface EnemyPreview {
  roleLabel: string;
  summary: string;
  focusHint?: string;
}

interface EnemyConfig {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  hp: number;
  atk: number;
  def: number;
  cdSec: number;
  characterClass?: CharacterClass;
  attackType?: AttackType;
  charKind?: string;
  heal?: { value: number; cooldown: number };
  statusSkill?: { type: StatusEffect; duration: number; power?: number; cooldown: number };
  skill?: Omit<SkillComponent, 'currentCd'> & { initialCooldown?: number };
  startStatuses?: Array<{ type: StatusEffect; duration: number; power?: number }>;
  damageAffinity?: DamageAffinityComponent;
  bossPhases?: BossPhaseDef[];
  aiCard?: EnemyAiCard;
  preview?: EnemyPreview;
}

interface LevelDef {
  id: number;
  enemies: EnemyConfig[];
  defeatHint: string;
  victoryHint?: string;
  xpReward: number;
  essenceReward: number;
  objectives: LevelObjective[];
  biome: BiomeId;
}

interface EndlessRunState {
  wave: number;
  clearedWaves: number;
  intermissionEndsAt: number | null;
  partyLabel: string;
}

const ENDLESS_LEVEL_ID = 999;

const CHAPTER2_SUMMON = {
  limit: 2,
  template: {
    name: text('level.summon.caveMinion'),
    charId: 'cave_minion',
    color: 0x7f8c8d,
    hp: 60,
    atk: 11,
    def: 4,
    attackCooldown: 1.35,
    characterClass: 'warrior' as CharacterClass,
    attackType: 'melee' as AttackType,
  },
};

const GRIM_SUMMON = {
  limit: 1,
  template: {
    name: text('level.summon.boneGuard'),
    charId: 'bone_guard_minion',
    color: 0xc7d2db,
    hp: 95,
    atk: 9,
    def: 14,
    attackCooldown: 1.7,
    characterClass: 'warrior' as CharacterClass,
    attackType: 'melee' as AttackType,
  },
};

const CHAPTER2_BOSS_PHASES: BossPhaseDef[] = [
  {
    thresholdHpRatio: 1,
    label: text('level.bossPhase.fire'),
    attackType: 'magic',
    vulnerableTo: 'ranged',
    vulnerabilityMultiplier: 1.6,
    fallbackMultiplier: 0.75,
    skill: {
      id: 'boss_burn',
      type: 'attack',
      value: 22,
      cooldown: 5,
      targetType: 'enemy',
      appliesStatus: { type: 'burn', duration: 3, power: 8 },
      tags: ['debuff', 'dot'],
    },
  },
  {
    thresholdHpRatio: 0.7,
    label: text('level.bossPhase.bone'),
    attackType: 'melee',
    vulnerableTo: 'melee',
    vulnerabilityMultiplier: 1.55,
    fallbackMultiplier: 0.8,
    skill: {
      id: 'boss_summon',
      type: 'summon',
      value: 0,
      cooldown: 7,
      targetType: 'self',
      summon: { ...CHAPTER2_SUMMON, limit: 1 },
      tags: ['summon'],
    },
    grantStatuses: [{ type: 'shield', duration: 18, power: 28 }],
  },
  {
    thresholdHpRatio: 0.4,
    label: text('level.bossPhase.poison'),
    attackType: 'magic',
    vulnerableTo: 'magic',
    vulnerabilityMultiplier: 1.7,
    fallbackMultiplier: 0.7,
    skill: {
      id: 'boss_poison',
      type: 'attack',
      value: 20,
      cooldown: 4,
      targetType: 'enemy',
      appliesStatus: { type: 'poison', duration: 4, power: 6 },
      tags: ['debuff', 'dot'],
    },
  },
];

const PARTY_FRONT_X = 150;
const PARTY_BACK_X = 40;
const PARTY_UNIT_SIZE = 100;
const PARTY_TOP_Y = 80;
// Инвариант: `PARTY_BOTTOM_PADDING` должен превышать высоту `#bottom-bar` (180px, index.html)
// с запасом, достаточным, чтобы нижний ряд героев при 5+ составе не уходил под панель.
// 200px = 180px панели + 20px gap. Связь проверяется unit-тестом `layoutParty` на видимость 5 героев.
// Если высоту `#bottom-bar` изменят — пересчитать эту константу (или завести `dynamic-party-layout`).
const PARTY_BOTTOM_PADDING = 200;
const PARTY_PREFERRED_STEP = 118;
export const AUTOMATION_UNLOCK_LEVEL_ID = 4;

export function isAutomationTutorialLocked(levelId: number, automationUnlocked: boolean): boolean {
  return !automationUnlocked && levelId <= AUTOMATION_UNLOCK_LEVEL_ID;
}

const LEVELS: LevelDef[] = [
  {
    id: 1,
    biome: 'meadow',
    xpReward: 50,
    essenceReward: 10,
    objectives: [
      { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 25 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'swift_win', description: text('level.objective.swift20'), reward: { xpBonus: 25 }, criterion: { type: 'time_limit', seconds: 20 } },
    ],
    enemies: [
      { name: text('level.enemy.thug'), x: 480, y: 210, width: 100, height: 100, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
    ],
    defeatHint: text('level.defeatHint.l1'),
  },
  {
    id: 2,
    biome: 'dark_forest',
    xpReward: 100,
    essenceReward: 14,
    objectives: [
      { id: 'healer_first', description: text('level.objective.healerFirst'), reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: text('level.enemy.healer') } },
      { id: 'precise_twice', description: text('level.objective.preciseTwice'), reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'precise_shot', count: 2 } },
    ],
    enemies: [
      { name: text('level.enemy.thug'), x: 410, y: 160, width: 100, height: 100, color: 0xe74c3c,
        hp: 145, atk: 17, def: 7, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.healer'), x: 560, y: 300, width: 100, height: 100, color: 0x9b59b6,
        hp: 90, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.17, cooldown: 4.5 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.healerL2.summary'),
          focusHint: text('level.enemyPreview.healerL2.focus'),
        } },
    ],
    defeatHint: text('level.defeatHint.l2'),
    victoryHint: text('level.victoryHint.l2'),
  },
  {
    id: 3,
    biome: 'ruins',
    xpReward: 150,
    essenceReward: 18,
    objectives: [
      { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 50 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'healer_first', description: text('level.objective.healerFirst'), reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: text('level.enemy.healer') } },
      { id: 'use_volley', description: text('level.objective.useVolley'), reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'volley', count: 1 } },
    ],
    enemies: [
      { name: text('level.enemy.thug'), x: 325, y: 155, width: 100, height: 100, color: 0xe74c3c,
        hp: 145, atk: 16, def: 7, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.thug2'), x: 540, y: 155, width: 100, height: 100, color: 0xc0392b,
        hp: 140, atk: 16, def: 7, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.healer'), x: 435, y: 300, width: 100, height: 100, color: 0x9b59b6,
        hp: 85, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.7 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.healerTwoThugs.summary'),
          focusHint: text('level.enemyPreview.firstTarget.focus'),
        } },
    ],
    defeatHint: text('level.defeatHint.l3'),
    victoryHint: text('level.victoryHint.l3'),
  },
  {
    id: 4,
    biome: 'fortress',
    xpReward: 200,
    essenceReward: 22,
    objectives: [
      { id: 'swift_win', description: text('level.objective.swift45'), reward: { xpBonus: 60 }, criterion: { type: 'time_limit', seconds: 45 } },
      { id: 'no_healing', description: text('level.objective.noHealing'), reward: { xpBonus: 60 }, criterion: { type: 'no_healing' } },
      { id: 'no_paladin', description: text('level.objective.noPaladin'), reward: { xpBonus: 50 }, criterion: { type: 'exclude_character', charId: 'paladin' } },
    ],
    enemies: [
      { name: text('level.enemy.thug'), x: 300, y: 135, width: 100, height: 100, color: 0xe74c3c,
        hp: 150, atk: 17, def: 8, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.thug2'), x: 560, y: 135, width: 100, height: 100, color: 0xc0392b,
        hp: 145, atk: 17, def: 8, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.healer'), x: 375, y: 290, width: 100, height: 100, color: 0x9b59b6,
        hp: 88, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.5 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.doubleHealer.summary'),
          focusHint: text('level.enemyPreview.doubleHealer.focus'),
        } },
      { name: text('level.enemy.healer2'), x: 485, y: 290, width: 100, height: 100, color: 0x8e44ad,
        hp: 88, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.5 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.doubleHealer.summary'),
          focusHint: text('level.enemyPreview.doubleHealer.focus'),
        } },
    ],
    defeatHint: text('level.defeatHint.l4'),
    victoryHint: text('level.victoryHint.l4'),
  },
  {
    id: 5,
    biome: 'ruins',
    xpReward: 240,
    essenceReward: 26,
    objectives: [
      { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 55 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'guard_first', description: text('level.objective.guardFirst'), reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: text('level.enemy.guard') } },
      { id: 'use_volley', description: text('level.objective.useVolley'), reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'volley', count: 1 } },
    ],
    enemies: [
      { name: text('level.enemy.thug'), x: 360, y: 150, width: 100, height: 100, color: 0xe74c3c,
        hp: 155, atk: 18, def: 8, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.guard'), x: 530, y: 150, width: 100, height: 100, color: 0xc0392b,
        hp: 175, atk: 16, def: 10, cdSec: 1.7, characterClass: 'warrior', attackType: 'melee',
        statusSkill: { type: 'stun', duration: 1.5, cooldown: 5.2 }, charKind: 'guard',
        preview: {
          roleLabel: text('level.enemyRole.disrupts'),
          summary: text('level.enemyPreview.guard.summary'),
          focusHint: text('level.enemyPreview.guard.focus'),
        },
        aiCard: {
          rank: 'elite',
          tactics: [text('level.enemyPreview.guard.tactic1'), text('level.enemyPreview.guard.tactic2')],
          weaknesses: [text('level.enemyPreview.guard.weakness1'), text('level.enemyPreview.focusDamage')],
        } },
      { name: text('level.enemy.healer'), x: 445, y: 305, width: 100, height: 100, color: 0x9b59b6,
        hp: 95, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.24, cooldown: 3.6 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.healerTwoThugs.summary'),
          focusHint: text('level.enemyPreview.firstTarget.focus'),
        } },
    ],
    defeatHint: text('level.defeatHint.l5'),
    victoryHint: text('level.victoryHint.l5'),
  },
  {
    id: 6,
    biome: 'fortress',
    xpReward: 290,
    essenceReward: 32,
    objectives: [
      { id: 'swift_win', description: text('level.objective.swift45'), reward: { xpBonus: 60 }, criterion: { type: 'time_limit', seconds: 45 } },
      { id: 'no_healing', description: text('level.objective.noHealing'), reward: { xpBonus: 60 }, criterion: { type: 'no_healing' } },
      { id: 'no_paladin', description: text('level.objective.noPaladin'), reward: { xpBonus: 50 }, criterion: { type: 'exclude_character', charId: 'paladin' } },
    ],
    enemies: [
      { name: text('level.enemy.thug'), x: 300, y: 120, width: 100, height: 100, color: 0xe74c3c,
        hp: 165, atk: 19, def: 9, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.thug2'), x: 450, y: 120, width: 100, height: 100, color: 0xc0392b,
        hp: 160, atk: 19, def: 9, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.warlock'), x: 600, y: 120, width: 100, height: 100, color: 0x8e44ad,
        hp: 120, atk: 18, def: 5, cdSec: 1.9, characterClass: 'mage', attackType: 'magic',
        charKind: 'warlock',
        statusSkill: { type: 'burn', duration: 3.0, power: 8, cooldown: 4.2 },
        preview: {
          roleLabel: text('level.enemyRole.dangerousDamage'),
          summary: text('level.enemyPreview.warlock.summary'),
          focusHint: text('level.enemyPreview.warlock.focus'),
        },
        aiCard: {
          rank: 'boss',
          tactics: [text('level.enemyPreview.warlock.tactic1'), text('level.enemyPreview.warlock.tactic2')],
          weaknesses: [text('level.enemyPreview.warlock.weakness1'), text('level.enemyPreview.warlock.weakness2')],
        } },
      { name: text('level.enemy.healer'), x: 375, y: 280, width: 100, height: 100, color: 0x9b59b6,
        hp: 90, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.4 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.doubleHealer.summary'),
          focusHint: text('level.enemyPreview.doubleHealer.focus'),
        } },
      { name: text('level.enemy.healer2'), x: 525, y: 280, width: 100, height: 100, color: 0x8e44ad,
        hp: 90, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.4 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: text('level.enemyRole.heals'),
          summary: text('level.enemyPreview.doubleHealer.summary'),
          focusHint: text('level.enemyPreview.doubleHealer.focus'),
        } },
    ],
    defeatHint: text('level.defeatHint.l6'),
    victoryHint: text('level.victoryHint.l6'),
  },
  {
    id: 7,
    biome: 'swamp',
    xpReward: 260,
    essenceReward: 30,
    objectives: [
      { id: 'shaman_first', description: text('level.objective.shamanFirst'), reward: { xpBonus: 50, essence: 12 }, criterion: { type: 'first_enemy_kill', enemyName: text('level.enemy.shaman') } },
      { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 45, essence: 8 }, criterion: { type: 'no_ally_deaths' } },
    ],
    enemies: [
      { name: text('level.enemy.swampBrute'), x: 305, y: 120, width: 100, height: 100, color: 0x5d7c45,
        hp: 230, atk: 30, def: 12, cdSec: 1.3, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.swampBrute2'), x: 500, y: 120, width: 100, height: 100, color: 0x4f6b39,
        hp: 220, atk: 29, def: 11, cdSec: 1.3, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.guard'), x: 405, y: 245, width: 100, height: 100, color: 0x4b5f36,
        hp: 240, atk: 22, def: 15, cdSec: 1.65, characterClass: 'warrior', attackType: 'melee', charKind: 'guard' },
      { name: text('level.enemy.shaman'), x: 605, y: 300, width: 100, height: 100, color: 0x6b8f5f,
        hp: 165, atk: 21, def: 8, cdSec: 1.6, characterClass: 'support', attackType: 'magic', charKind: 'swamp_shaman',
        skill: {
          id: 'rally_swamp',
          type: 'buff',
          value: 0,
          cooldown: 6,
          initialCooldown: 0,
          targetType: 'all_allies',
          tags: ['buff'],
          appliesStatus: { type: 'rallied', duration: 6 },
        },
        preview: {
          roleLabel: text('level.enemyRole.empowers'),
          summary: text('level.enemyPreview.shaman.summary'),
          focusHint: text('level.enemyPreview.shaman.focus'),
        },
        aiCard: {
          rank: 'elite',
          tactics: [text('level.enemyPreview.shaman.tactic1'), text('level.enemyPreview.shaman.tactic2')],
          weaknesses: [text('level.enemyPreview.focusDamage'), text('level.enemyPreview.shaman.weakness2')],
        } },
    ],
    defeatHint: text('level.defeatHint.l7'),
    victoryHint: text('level.victoryHint.l7'),
  },
  {
    id: 8,
    biome: 'cave',
    xpReward: 320,
    essenceReward: 36,
    objectives: [
      { id: 'summoner_first', description: text('level.objective.summonerFirst'), reward: { xpBonus: 55, essence: 10 }, criterion: { type: 'first_enemy_kill', enemyName: text('level.enemy.summoner') } },
      { id: 'swift_win', description: text('level.objective.swift40'), reward: { xpBonus: 50, essence: 8 }, criterion: { type: 'time_limit', seconds: 40 } },
    ],
    enemies: [
      { name: text('level.enemy.stoneback'), x: 290, y: 115, width: 100, height: 100, color: 0x5e5b58,
        hp: 350, atk: 30, def: 17, cdSec: 1.35, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: text('level.enemy.guard'), x: 455, y: 125, width: 100, height: 100, color: 0x665f55,
        hp: 235, atk: 23, def: 14, cdSec: 1.65, characterClass: 'warrior', attackType: 'melee', charKind: 'guard' },
      { name: text('level.enemy.shaman'), x: 365, y: 300, width: 100, height: 100, color: 0x6b8f5f,
        hp: 150, atk: 20, def: 8, cdSec: 1.75, characterClass: 'support', attackType: 'magic', charKind: 'swamp_shaman',
        skill: {
          id: 'cave_rally',
          type: 'buff',
          value: 0,
          cooldown: 6.5,
          initialCooldown: 1,
          targetType: 'all_allies',
          tags: ['buff'],
          appliesStatus: { type: 'rallied', duration: 5 },
        } },
      { name: text('level.enemy.summoner'), x: 595, y: 250, width: 100, height: 100, color: 0x7f6a57,
        hp: 155, atk: 23, def: 9, cdSec: 1.55, characterClass: 'mage', attackType: 'magic', charKind: 'cave_summoner',
        skill: {
          id: 'cave_summon',
          type: 'summon',
          value: 0,
          cooldown: 4.0,
          initialCooldown: 4.5,
          targetType: 'self',
          tags: ['summon'],
          summon: {
            ...CHAPTER2_SUMMON,
            limit: 3,
            template: {
              ...CHAPTER2_SUMMON.template,
              hp: 85,
              atk: 16,
              attackCooldown: 1.05,
            },
          },
        },
        preview: {
          roleLabel: text('level.enemyRole.summons'),
          summary: text('level.enemyPreview.summoner.summary'),
          focusHint: text('level.enemyPreview.summoner.focus'),
        },
        aiCard: {
          rank: 'elite',
          tactics: [text('level.enemyPreview.summoner.tactic1'), text('level.enemyPreview.summoner.tactic2')],
          weaknesses: [text('level.enemyPreview.summoner.weakness1'), text('level.enemyPreview.summoner.weakness2')],
        } },
    ],
    defeatHint: text('level.defeatHint.l8'),
    victoryHint: text('level.victoryHint.l8'),
  },
  {
    id: 9,
    biome: 'volcano',
    xpReward: 380,
    essenceReward: 44,
    objectives: [
      { id: 'shield_break', description: text('level.objective.shieldBreak'), reward: { xpBonus: 60, essence: 12 }, criterion: { type: 'first_enemy_kill', enemyName: text('level.enemy.shieldBearer') } },
      { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 55, essence: 10 }, criterion: { type: 'no_ally_deaths' } },
    ],
    enemies: [
      { name: text('level.enemy.armorBreaker'), x: 285, y: 120, width: 100, height: 100, color: 0xd35400,
        hp: 220, atk: 31, def: 9, cdSec: 1.25, characterClass: 'warrior', attackType: 'melee', charKind: 'armor_breaker',
        preview: {
          roleLabel: text('level.enemyRole.dangerousDamage'),
          summary: text('level.enemyPreview.armorBreaker.summary'),
          focusHint: text('level.enemyPreview.armorBreaker.focus'),
        } },
      { name: text('level.enemy.flameHerald'), x: 455, y: 120, width: 100, height: 100, color: 0xb63a2e,
        hp: 255, atk: 28, def: 10, cdSec: 1.35, characterClass: 'warrior', attackType: 'melee', charKind: 'thug',
        startStatuses: [{ type: 'rallied', duration: 5 }] },
      { name: text('level.enemy.shaman'), x: 345, y: 300, width: 100, height: 100, color: 0x876546,
        hp: 165, atk: 22, def: 8, cdSec: 1.7, characterClass: 'support', attackType: 'magic', charKind: 'swamp_shaman',
        skill: {
          id: 'lava_rally',
          type: 'buff',
          value: 0,
          cooldown: 6.5,
          initialCooldown: 0.5,
          targetType: 'all_allies',
          tags: ['buff'],
          appliesStatus: { type: 'rallied', duration: 5 },
        } },
      { name: text('level.enemy.shieldBearer'), x: 600, y: 285, width: 100, height: 100, color: 0xe67e22,
        hp: 280, atk: 22, def: 16, cdSec: 1.65, characterClass: 'warrior', attackType: 'melee', charKind: 'shield_bearer',
        skill: {
          id: 'lava_shield',
          type: 'buff',
          value: 0,
          cooldown: 9,
          initialCooldown: 0,
          targetType: 'self',
          tags: ['buff'],
          appliesStatus: { type: 'shield', duration: 18, power: 38 },
        },
        preview: {
          roleLabel: text('level.enemyRole.sturdy'),
          summary: text('level.enemyPreview.shieldBearer.summary'),
          focusHint: text('level.enemyPreview.shieldBearer.focus'),
        },
        aiCard: {
          rank: 'elite',
          tactics: [text('level.enemyPreview.shieldBearer.tactic1'), text('level.enemyPreview.shieldBearer.tactic2')],
          weaknesses: [text('level.enemyPreview.shieldBearer.weakness1'), text('level.enemyPreview.shieldBearer.weakness2')],
        } },
    ],
    defeatHint: text('level.defeatHint.l9'),
    victoryHint: text('level.victoryHint.l9'),
  },
  {
    id: 10,
    biome: 'fortress',
    xpReward: 460,
    essenceReward: 60,
    objectives: [
      { id: 'swift_win', description: text('level.objective.bossSwift70'), reward: { xpBonus: 70, essence: 15 }, criterion: { type: 'time_limit', seconds: 70 } },
      { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 70, essence: 15 }, criterion: { type: 'no_ally_deaths' } },
    ],
    enemies: [
      { name: text('level.enemy.flameHerald'), x: 265, y: 85, width: 100, height: 100, color: 0x9b2d30,
        hp: 300, atk: 30, def: 12, cdSec: 1.3, characterClass: 'warrior', attackType: 'melee', charKind: 'thug',
        startStatuses: [{ type: 'rallied', duration: 5 }] },
      { name: text('level.enemy.shieldBearer'), x: 420, y: 95, width: 100, height: 100, color: 0xe67e22,
        hp: 280, atk: 22, def: 17, cdSec: 1.65, characterClass: 'warrior', attackType: 'melee', charKind: 'shield_bearer',
        skill: {
          id: 'boss_lava_shield',
          type: 'buff',
          value: 0,
          cooldown: 8,
          initialCooldown: 0,
          targetType: 'self',
          tags: ['buff'],
          appliesStatus: { type: 'shield', duration: 18, power: 40 },
        } },
      { name: text('level.enemy.shaman'), x: 310, y: 295, width: 100, height: 100, color: 0x6b8f5f,
        hp: 185, atk: 23, def: 9, cdSec: 1.65, characterClass: 'support', attackType: 'magic', charKind: 'swamp_shaman',
        skill: {
          id: 'boss_rally',
          type: 'buff',
          value: 0,
          cooldown: 6,
          initialCooldown: 1,
          targetType: 'all_allies',
          tags: ['buff'],
          appliesStatus: { type: 'rallied', duration: 6 },
        } },
      { name: text('level.enemy.summoner'), x: 575, y: 290, width: 100, height: 100, color: 0x7f6a57,
        hp: 170, atk: 24, def: 10, cdSec: 1.55, characterClass: 'mage', attackType: 'magic', charKind: 'cave_summoner',
        skill: {
          id: 'boss_cave_summon',
          type: 'summon',
          value: 0,
          cooldown: 5.2,
          initialCooldown: 5.5,
          targetType: 'self',
          tags: ['summon'],
          summon: {
            ...CHAPTER2_SUMMON,
            limit: 2,
            template: {
              ...CHAPTER2_SUMMON.template,
              hp: 90,
              atk: 17,
              attackCooldown: 1.05,
            },
          },
        } },
      { name: text('level.enemy.abyssMarshal'), x: 595, y: 95, width: 110, height: 110, color: 0x4b3b6b,
        hp: 720, atk: 32, def: 17, cdSec: 1.55, characterClass: 'mage', attackType: 'magic', charKind: 'chapter2_boss',
        skill: {
          id: CHAPTER2_BOSS_PHASES[0].skill.id,
          type: CHAPTER2_BOSS_PHASES[0].skill.type,
          value: CHAPTER2_BOSS_PHASES[0].skill.value,
          cooldown: CHAPTER2_BOSS_PHASES[0].skill.cooldown,
          targetType: CHAPTER2_BOSS_PHASES[0].skill.targetType,
          tags: CHAPTER2_BOSS_PHASES[0].skill.tags,
          appliesStatus: CHAPTER2_BOSS_PHASES[0].skill.appliesStatus,
          summon: CHAPTER2_BOSS_PHASES[0].skill.summon,
        },
        damageAffinity: {
          vulnerableTo: CHAPTER2_BOSS_PHASES[0].vulnerableTo,
          multiplier: CHAPTER2_BOSS_PHASES[0].vulnerabilityMultiplier,
          fallbackMultiplier: CHAPTER2_BOSS_PHASES[0].fallbackMultiplier,
        },
        bossPhases: CHAPTER2_BOSS_PHASES,
        preview: {
          roleLabel: text('level.enemyRole.phaseBoss'),
          summary: text('level.enemyPreview.boss.summary'),
          focusHint: text('level.enemyPreview.boss.focus'),
        },
        aiCard: {
          rank: 'boss',
          tactics: [text('level.enemyPreview.boss.tactic1'), text('level.enemyPreview.boss.tactic2')],
          weaknesses: [text('level.enemyPreview.boss.weakness1'), text('level.enemyPreview.boss.weakness2')],
        } },
    ],
    defeatHint: text('level.defeatHint.l10'),
    victoryHint: text('level.victoryHint.l10'),
  },
];

export type LevelEnemyCard = EnemyViewModel;

export function getLevelEncounterViewModel(levelId: number): EncounterViewModel {
  const level = LEVELS.find(candidate => candidate.id === levelId);
  return buildEncounterViewModel(level?.enemies ?? []);
}

export function getLevelEnemyCards(levelId: number): LevelEnemyCard[] {
  return getLevelEncounterViewModel(levelId).enemies;
}

export function getLevelEnemyCardByName(levelId: number, enemyName: string): LevelEnemyCard | null {
  return getLevelEncounterViewModel(levelId).getByDisplayName(enemyName);
}

export function getLevelEnemySummary(levelId: number): string {
  const level = LEVELS.find(candidate => candidate.id === levelId);
  if (!level) return '?';
  return buildEncounterViewModel(level.enemies).summary;
}

export function getLevelEnemyNames(levelId: number): string[] {
  return LEVELS.find(level => level.id === levelId)?.enemies.map(enemy => enemy.name) ?? [];
}

export function getLevelObjectives(levelId: number): LevelObjective[] {
  return LEVELS.find(level => level.id === levelId)?.objectives ?? [];
}

export interface PartyLayoutMember {
  characterClass: CharacterClass;
}

export interface PartyLayoutSlot {
  x: number;
  y: number;
  row: BattleRow;
}

export function getPartyRowForClass(characterClass: CharacterClass): BattleRow {
  return characterClass === 'warrior' ? 'front' : 'back';
}

function computeRowYPositions(count: number, viewportHeight: number): number[] {
  if (count <= 0) return [];

  const safeBottomY = Math.max(
    PARTY_TOP_Y + PARTY_UNIT_SIZE,
    viewportHeight - PARTY_BOTTOM_PADDING - PARTY_UNIT_SIZE,
  );
  const safeRange = Math.max(0, safeBottomY - PARTY_TOP_Y);
  const preferredSpan = Math.max(0, PARTY_PREFERRED_STEP * (count - 1));
  const step = preferredSpan <= safeRange
    ? PARTY_PREFERRED_STEP
    : Math.max(PARTY_UNIT_SIZE, Math.floor(safeRange / Math.max(1, count - 1)));
  const totalSpan = step * Math.max(0, count - 1);
  const startY = Math.max(36, PARTY_TOP_Y + Math.floor((safeRange - totalSpan) / 2));

  return Array.from({ length: count }, (_, index) => startY + index * step);
}

export function layoutParty(
  members: PartyLayoutMember[],
  viewportHeight = 760,
): PartyLayoutSlot[] {
  const slots: PartyLayoutSlot[] = Array.from({ length: members.length }, () => ({
    x: PARTY_FRONT_X,
    y: PARTY_TOP_Y,
    row: 'front',
  }));
  const frontIndexes: number[] = [];
  const backIndexes: number[] = [];

  members.forEach((member, index) => {
    const row = getPartyRowForClass(member.characterClass);
    slots[index].row = row;
    if (row === 'front') frontIndexes.push(index);
    else backIndexes.push(index);
  });

  const frontY = computeRowYPositions(frontIndexes.length, viewportHeight);
  const backY = computeRowYPositions(backIndexes.length, viewportHeight);

  frontIndexes.forEach((memberIndex, index) => {
    slots[memberIndex] = { x: PARTY_FRONT_X, y: frontY[index], row: 'front' };
  });
  backIndexes.forEach((memberIndex, index) => {
    slots[memberIndex] = { x: PARTY_BACK_X, y: backY[index], row: 'back' };
  });

  return slots;
}

export interface PartyInfo {
  entityId: string;
  charId: string;
  name: string;
}

interface LevelManagerCallbacks {
  onBeforeLoad: () => void;
  onHeroCreated: (heroId: string) => void;
  onPartyCreated?: (party: PartyInfo[]) => void;
  onOpenWorkshop?: (options?: { initialCharId?: string; initialSection?: 'characters' | 'skills' | 'equipment' }) => Promise<void>;
  onNextLevel?: (levelId: number) => void;
  onRetry?: (levelId: number) => void;
  onSetBackground?: (biome: BiomeId, seed: number) => void;
  onShowTooltip?: (id: string, message: string) => void;
  onShowPostBattle?: (args: {
    viewModel: RewardSummaryViewModel;
    onPrimary?: (result: { lootChoice: string | null }) => Promise<void>;
    onReplay?: () => Promise<void>;
  }) => Promise<{ lootChoice: string | null }>;
  onShowReplay?: (replay?: ReplayData | null) => Promise<void>;
  onShowBattleStats?: (args: { elapsedSec: number; stats: EntityBattleStats[] }) => Promise<void>;
  onShowEndlessResult?: (data: {
    wavesCleared: number;
    currentWave: number;
    elapsedSec: number;
    partyLabel: string;
    personalBestWave: number;
    partyBestWave: number;
    isNewPersonalBest: boolean;
    isNewPartyBest: boolean;
    topPerformer: { name: string; damage: number } | null;
  }, replayAvailable: boolean) => Promise<'map' | 'replay'>;
}

class LevelManager {
  public currentLevel: number = 1;
  private _battleEnded: boolean = false;
  private runMode: 'story' | 'sandbox' | 'endless' = 'story';
  private startTime: number = 0;
  private primaryHeroId: string | null = null;
  private heroIds: string[] = [];
  private heroCharMap: Map<string, string> = new Map(); // entityId → charId
  private enemyCardByEntityId: Map<string, EnemyViewModel> = new Map();
  private loadLevelCount: number = 0;
  private callbacks: LevelManagerCallbacks | null = null;
  private currentNodeName: string = '';
  private currentNodeId: string = '';
  private currentSelectedCharIds: string[] = [];
  private sandboxMode = false;
  private sandboxAutoRestart = false;
  private endlessRun: EndlessRunState | null = null;
  private pendingResultNotes: string[] = [];
  private currentBattleSkipped = false;

  get battleEnded(): boolean { return this._battleEnded; }
  get isEndlessMode(): boolean { return this.runMode === 'endless'; }

  abortBattle() { this._battleEnded = true; }

  canSkipBattle(): boolean {
    return !this._battleEnded
      && this.runMode !== 'endless'
      && !(this.runMode === 'story' && isAutomationTutorialLocked(this.currentLevel, roster.isAutomationUnlocked()));
  }

  skipCurrentBattle(): boolean {
    if (!this.canSkipBattle()) return false;
    this.currentBattleSkipped = true;
    this.pendingResultNotes = [text('level.skip.note')];
    const simulation = battleSystem.simulateToEnd(3200, 320);
    if (simulation.outcome === 'timeout') {
      this.pendingResultNotes = [
        text('level.skip.note'),
        text('level.skip.timeout'),
      ];
      battleSystem.forceDefeat();
    }
    return true;
  }

  restartLevel() {
    if (this.runMode === 'endless') {
      this.loadEndlessRun(this.currentSelectedCharIds, this.currentNodeName, this.currentNodeId);
      return;
    }
    this.loadLevel(this.currentLevel, this.currentSelectedCharIds, this.currentNodeName, this.currentNodeId);
  }

  configureSandbox(enabled: boolean, autoRestart = false) {
    this.sandboxMode = enabled;
    this.sandboxAutoRestart = autoRestart;
  }

  getCharIdForEntity(entityId: string): string | null {
    return this.heroCharMap.get(entityId) ?? null;
  }

  getEnemyCardByEntityId(entityId: string): EnemyViewModel | null {
    return this.enemyCardByEntityId.get(entityId) ?? null;
  }

  getLoadLevelCount(): number {
    return this.loadLevelCount;
  }

  init(callbacks: LevelManagerCallbacks) {
    this.callbacks = callbacks;
  }

  update() {
    if (!this.endlessRun?.intermissionEndsAt) return;
    if (performance.now() < this.endlessRun.intermissionEndsAt) return;
    this.endlessRun.intermissionEndsAt = null;
    this.endlessRun.wave += 1;
    this.spawnEndlessWave(this.endlessRun.wave);
  }

  getReplayParticipants(): ReplayParticipant[] {
    return ecs.getEntities().flatMap(entity => {
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name;
      if (!faction || !health || !name) return [];
      return [{
        entityId: entity.id,
        name,
        side: faction,
        maxHp: health.max,
        charId: ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId,
      }];
    });
  }

  getReplayMode(): 'story' | 'sandbox' | 'endless' {
    return this.runMode;
  }

  getCurrentBattleLabel(): string {
    return this.currentNodeName || (this.runMode === 'endless'
      ? text('level.label.endless')
      : textf('level.label.number', { level: this.currentLevel }));
  }

  getEndlessHudState() {
    if (!this.endlessRun) return null;
    const intermissionMs = this.endlessRun.intermissionEndsAt
      ? Math.max(0, this.endlessRun.intermissionEndsAt - performance.now())
      : null;
    return {
      wave: this.endlessRun.wave,
      clearedWaves: this.endlessRun.clearedWaves,
      partyHpText: `${this.getPartyHpSummary().current}/${this.getPartyHpSummary().max}`,
      personalBestWave: endlessModeManager.getPersonalBestWave(),
      partyBestWave: endlessModeManager.getPartyBestWave(this.currentSelectedCharIds),
      intermissionSec: intermissionMs !== null ? intermissionMs / 1000 : null,
    };
  }

  loadEndlessRun(selectedCharIds?: string[], displayName = text('level.label.endless'), nodeId = 'endless1') {
    this._battleEnded = false;
    this.currentLevel = ENDLESS_LEVEL_ID;
    this.currentNodeName = displayName;
    this.currentNodeId = nodeId;
    this.currentSelectedCharIds = selectedCharIds ?? [];
    this.startTime = performance.now();
    this.runMode = 'endless';
    this.sandboxMode = false;
    this.heroIds = [];
    this.heroCharMap.clear();
    this.endlessRun = {
      wave: 1,
      clearedWaves: 0,
      intermissionEndsAt: null,
      partyLabel: this.getPartyLabel(selectedCharIds ?? []),
    };
    this.pendingResultNotes = [];
    this.currentBattleSkipped = false;

    this.callbacks?.onBeforeLoad();
    ecs.reset();

    const charsToUse = this.getSelectedCharacters(selectedCharIds);
    combatStats.start([], charsToUse.map(char => char.id));
    this.materializeParty(charsToUse);
    this.spawnEndlessWave(1);
    this.finalizeBattleLoad(charsToUse);
  }

  private getSelectedCharacters(selectedCharIds?: string[]): CharacterState[] {
    const unlockedChars = roster.getUnlocked();
    if (!selectedCharIds || selectedCharIds.length === 0) return unlockedChars;
    return unlockedChars.filter(candidate => selectedCharIds.includes(candidate.id));
  }

  private getPartyLabel(selectedCharIds: string[]): string {
    return this.getSelectedCharacters(selectedCharIds)
      .map(candidate => roster.getDef(candidate.id)?.name ?? candidate.id)
      .join(' + ');
  }

  private materializeParty(charsToUse: CharacterState[]) {
    const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 760;
    const positions = layoutParty(
      charsToUse.map(charState => ({
        characterClass: roster.getDef(charState.id)?.characterClass ?? 'warrior',
      })),
      viewportHeight,
    );
    let primaryHeroId: string | null = null;

    charsToUse.forEach((charState, index) => {
      const pos = positions[index];
      if (!pos) return;
      const entityId = this.createHero(charState, pos.x, pos.y, pos.row);
      this.heroIds.push(entityId);
      this.heroCharMap.set(entityId, charState.id);
      combatStats.registerPartyEntity(entityId, roster.getDef(charState.id)?.name ?? charState.id);
      if (charState.id === 'archer') primaryHeroId = entityId;
    });

    this.primaryHeroId = primaryHeroId ?? this.heroIds[0] ?? null;
  }

  private finalizeBattleLoad(charsToUse: CharacterState[], startBattle = true) {
    if (startBattle) {
      this.startTime = performance.now();
      battleSystem.beginBattle();
    }
    battleSystem.onVictory = () => this.handleVictory();
    battleSystem.onDefeat = () => this.handleDefeat();
    battleSystem.onAllEnemiesDefeated = () => this.runMode === 'endless' ? this.beginEndlessIntermission() : false;

    this.updateLevelDisplay(this.currentNodeName);
    if (this.primaryHeroId) {
      this.callbacks?.onHeroCreated(this.primaryHeroId);
      inputSystem.setPlayer(this.primaryHeroId);
    }

    const partyInfo: PartyInfo[] = this.heroIds.map(id => ({
      entityId: id,
      charId: this.heroCharMap.get(id) ?? 'unknown',
      name: roster.getDef(this.heroCharMap.get(id) ?? '')?.name ?? 'Unknown',
    }));
    this.callbacks?.onPartyCreated?.(partyInfo);

    console.log(`${this.currentNodeName} загружен. Пачка: ${charsToUse.map(char => char.id).join(', ')}`);
  }

  loadLevel(
    levelId: number,
    selectedCharIds?: string[],
    displayName?: string,
    nodeId?: string,
    options: { startBattle?: boolean } = {},
  ) {
    const def = LEVELS.find(l => l.id === levelId);
    if (!def) {
      console.error(`Уровень ${levelId} не найден`);
      return;
    }
    const { startBattle = true } = options;

    this._battleEnded = false;
    this.currentLevel = levelId;
    this.currentNodeName = displayName ?? textf('level.label.number', { level: levelId });
    this.currentNodeId = nodeId ?? '';
    this.currentSelectedCharIds = selectedCharIds ?? [];
    this.startTime = startBattle ? performance.now() : 0;
    this.runMode = this.sandboxMode ? 'sandbox' : 'story';
    this.endlessRun = null;
    this.pendingResultNotes = [];
    this.currentBattleSkipped = false;
    this.heroIds = [];
    this.heroCharMap.clear();
    this.loadLevelCount += 1;

    this.callbacks?.onBeforeLoad();
    ecs.reset();

    const charsToUse = this.getSelectedCharacters(selectedCharIds);
    combatStats.start(this.sandboxMode ? [] : def.objectives, charsToUse.map(char => char.id));

    const bgSeed = (levelId * 1000 + Date.now()) & 0xffffffff;
    this.callbacks?.onSetBackground?.(def.biome ?? 'meadow', bgSeed);
    this.materializeParty(charsToUse);
    this.spawnEnemyGroup(def.enemies);
    this.finalizeBattleLoad(charsToUse, startBattle);
    console.log(`Уровень ${levelId} загружен. Пачка: ${charsToUse.map(char => char.id).join(', ')} vs ${def.enemies.map(enemy => enemy.name).join(', ')}`);
  }

  private spawnEnemyGroup(enemyConfigs: EnemyConfig[]): Entity[] {
    this.enemyCardByEntityId.clear();
    const enemies = enemyConfigs.map(cfg => {
      const entity = ecs.createEntity();
      ecs.addComponent<TransformComponent>(entity, 'transform', { x: cfg.x, y: cfg.y, width: cfg.width, height: cfg.height, color: cfg.color });
      ecs.addComponent<StatsComponent>(entity, 'stats', { atk: cfg.atk, def: cfg.def, attackCooldown: cfg.cdSec });
      ecs.addComponent<HealthComponent>(entity, 'health', { current: cfg.hp, max: cfg.hp });
      ecs.addComponent<CooldownComponent>(entity, 'cooldown', { current: 0, max: cfg.cdSec });
      ecs.addComponent<NameComponent>(entity, 'name', { name: cfg.name });
      ecs.addComponent<FactionComponent>(entity, 'faction', { side: 'enemy' });
      if (cfg.charKind) {
        ecs.addComponent<CharIdComponent>(entity, 'charId', { charId: cfg.charKind });
      }
      if (cfg.characterClass) {
        ecs.addComponent<CharacterClassComponent>(entity, 'characterClass', {
          characterClass: cfg.characterClass,
          attackType: cfg.attackType,
        });
      } else if (cfg.attackType) {
        console.warn(`[levelManager] enemy "${cfg.name}" has attackType but no characterClass — attackType will be ignored`);
      }
      if (cfg.heal) {
        ecs.addComponent<SkillComponent>(entity, 'skill', {
          id: 'heal_ally',
          type: 'heal',
          value: cfg.heal.value,
          cooldown: cfg.heal.cooldown,
          currentCd: 0,
          targetType: 'lowest_hp_ally',
          tags: ['heal'],
        });
      }
      if (cfg.statusSkill) {
        ecs.addComponent<SkillComponent>(entity, 'skill', {
          id: `status_${cfg.statusSkill.type}`,
          type: 'attack',
          value: cfg.atk * 0.8,
          cooldown: cfg.statusSkill.cooldown,
          currentCd: Math.random() * cfg.statusSkill.cooldown,
          targetType: 'enemy',
          appliesStatus: {
            type: cfg.statusSkill.type,
            duration: cfg.statusSkill.duration,
            power: cfg.statusSkill.power,
          },
        });
      }
      if (cfg.skill) {
        ecs.addComponent<SkillComponent>(entity, 'skill', {
          ...cfg.skill,
          currentCd: cfg.skill.initialCooldown ?? 0,
        });
      }
      if (cfg.startStatuses?.length) {
        ecs.addComponent<StatusEffectsComponent>(entity, 'statusEffects', {
          effects: cfg.startStatuses.map(status => ({ ...status })),
        });
      }
      if (cfg.damageAffinity) {
        ecs.addComponent<DamageAffinityComponent>(entity, 'damageAffinity', { ...cfg.damageAffinity });
      }
      if (cfg.bossPhases?.length) {
        ecs.addComponent<BossPhaseComponent>(entity, 'bossPhase', {
          currentPhaseIndex: 0,
          phases: cfg.bossPhases.map(phase => ({
            ...phase,
            skill: {
              ...phase.skill,
              tags: phase.skill.tags ? [...phase.skill.tags] : undefined,
              appliesStatus: phase.skill.appliesStatus ? { ...phase.skill.appliesStatus } : undefined,
              summon: phase.skill.summon ? {
                ...phase.skill.summon,
                template: { ...phase.skill.summon.template },
              } : undefined,
            },
            grantStatuses: phase.grantStatuses?.map(status => ({ ...status })),
          })),
        });
      }
      return entity;
    });

    enemyConfigs.forEach((cfg, index) => {
      const entity = enemies[index];
      if (entity) this.enemyCardByEntityId.set(entity.id, buildEnemyViewModel(cfg));
    });

    this.assignTargetsForWave(enemies);
    replayRecorder.registerParticipants(enemies.map(entity => ({
      entityId: entity.id,
      name: ecs.getComponent<NameComponent>(entity, 'name')?.name ?? text('battle.log.fallback.target'),
      side: 'enemy' as const,
      maxHp: ecs.getComponent<HealthComponent>(entity, 'health')?.max ?? 0,
      charId: ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId,
    })));
    return enemies;
  }

  private assignTargetsForWave(enemyEntities: Entity[]) {
    const firstEnemy = enemyEntities[0];

    for (const entityId of this.heroIds) {
      const entity = ecs.getEntity(entityId);
      if (entity && !ecs.getComponent<TargetComponent>(entity, 'target')) {
        ecs.addComponent<TargetComponent>(entity, 'target', { targetId: firstEnemy?.id ?? null });
      } else if (entity) {
        const target = ecs.getComponent<TargetComponent>(entity, 'target');
        if (target && !target.targetId) target.targetId = firstEnemy?.id ?? null;
      }
    }

    for (const enemy of enemyEntities) {
      const cc = ecs.getComponent<CharacterClassComponent>(enemy, 'characterClass');
      const isSupport = cc?.characterClass === 'support';
      ecs.addComponent<TargetComponent>(enemy, 'target', { targetId: null });
      if (!isSupport) {
        battleSystem.assignPreferredTarget(enemy.id);
      }
    }
  }

  private beginEndlessIntermission(): boolean {
    if (!this.endlessRun) return false;
    if (this.endlessRun.intermissionEndsAt) return true;
    this.endlessRun.clearedWaves = this.endlessRun.wave;
    this.endlessRun.intermissionEndsAt = performance.now() + endlessModeManager.getWavePlan(this.endlessRun.wave).pauseSec * 1000;
    return true;
  }

  private spawnEndlessWave(wave: number) {
    const plan = endlessModeManager.getWavePlan(wave);
    const bgSeed = (wave * 1000 + Date.now()) & 0xffffffff;
    this.callbacks?.onSetBackground?.(plan.biome, bgSeed);
    replayRecorder.record({ type: 'wave_start', wave });
    this.spawnEnemyGroup(this.buildEndlessEnemyConfigs(plan.archetypes, plan.difficultyMultiplier));
  }

  private buildEndlessEnemyConfigs(archetypes: EndlessArchetypeId[], multiplier: number): EnemyConfig[] {
    const positions = [
      { x: 540, y: 150 },
      { x: 670, y: 270 },
      { x: 420, y: 300 },
      { x: 560, y: 80 },
    ];
    const baseConfigs: Record<EndlessArchetypeId, Omit<EnemyConfig, 'x' | 'y'>> = {
      thug: {
        name: text('level.enemy.thug'), width: 100, height: 100, color: 0xe74c3c, hp: 120, atk: 14, def: 6, cdSec: 1.5,
        characterClass: 'warrior', attackType: 'melee', charKind: 'thug',
      },
      enemy_healer: {
        name: text('level.enemy.healer'), width: 100, height: 100, color: 0x9b59b6, hp: 80, atk: 5, def: 3, cdSec: 2.0,
        characterClass: 'support', attackType: 'magic', charKind: 'enemy_healer', heal: { value: 0.20, cooldown: 4.0 },
      },
      guard: {
        name: text('level.enemy.guard'), width: 100, height: 100, color: 0xc0392b, hp: 130, atk: 12, def: 8, cdSec: 1.8,
        characterClass: 'warrior', attackType: 'melee', charKind: 'guard',
        statusSkill: { type: 'stun', duration: 1.5, cooldown: 6.0 },
      },
      swamp_shaman: {
        name: text('level.enemy.shaman'), width: 100, height: 100, color: 0x6b8f5f, hp: 120, atk: 16, def: 6, cdSec: 1.9,
        characterClass: 'support', attackType: 'magic', charKind: 'swamp_shaman',
        skill: {
          id: 'rally_swamp',
          type: 'buff',
          value: 0,
          cooldown: 6,
          initialCooldown: 0,
          targetType: 'all_allies',
          tags: ['buff'],
          appliesStatus: { type: 'rallied', duration: 6 },
        },
      },
      cave_summoner: {
        name: text('level.enemy.summoner'), width: 100, height: 100, color: 0x7f6a57, hp: 145, atk: 18, def: 7, cdSec: 1.8,
        characterClass: 'mage', attackType: 'magic', charKind: 'cave_summoner',
        skill: {
          id: 'cave_summon',
          type: 'summon',
          value: 0,
          cooldown: 7,
          initialCooldown: 1.5,
          targetType: 'self',
          tags: ['summon'],
          summon: CHAPTER2_SUMMON,
        },
      },
      shield_bearer: {
        name: text('level.enemy.shieldBearer'), width: 100, height: 100, color: 0xe67e22, hp: 210, atk: 18, def: 14, cdSec: 1.8,
        characterClass: 'warrior', attackType: 'melee', charKind: 'shield_bearer',
        skill: {
          id: 'lava_shield',
          type: 'buff',
          value: 0,
          cooldown: 9,
          initialCooldown: 0,
          targetType: 'self',
          tags: ['buff'],
          appliesStatus: { type: 'shield', duration: 18, power: 38 },
        },
      },
      armor_breaker: {
        name: text('level.enemy.armorBreaker'), width: 100, height: 100, color: 0xd35400, hp: 170, atk: 26, def: 8, cdSec: 1.3,
        characterClass: 'warrior', attackType: 'melee', charKind: 'armor_breaker',
      },
      chapter2_boss: {
        name: text('level.enemy.onslaughtMarshal'), width: 110, height: 110, color: 0x4b3b6b, hp: 360, atk: 22, def: 12, cdSec: 1.8,
        characterClass: 'mage', attackType: 'magic', charKind: 'chapter2_boss',
        skill: {
          id: CHAPTER2_BOSS_PHASES[0].skill.id,
          type: CHAPTER2_BOSS_PHASES[0].skill.type,
          value: CHAPTER2_BOSS_PHASES[0].skill.value,
          cooldown: CHAPTER2_BOSS_PHASES[0].skill.cooldown,
          targetType: CHAPTER2_BOSS_PHASES[0].skill.targetType,
          tags: CHAPTER2_BOSS_PHASES[0].skill.tags,
          appliesStatus: CHAPTER2_BOSS_PHASES[0].skill.appliesStatus,
          summon: CHAPTER2_BOSS_PHASES[0].skill.summon,
        },
        damageAffinity: {
          vulnerableTo: CHAPTER2_BOSS_PHASES[0].vulnerableTo,
          multiplier: CHAPTER2_BOSS_PHASES[0].vulnerabilityMultiplier,
          fallbackMultiplier: CHAPTER2_BOSS_PHASES[0].fallbackMultiplier,
        },
        bossPhases: CHAPTER2_BOSS_PHASES,
      },
    };

    return archetypes.map((archetype, index) => {
      const base = baseConfigs[archetype];
      const position = positions[index] ?? positions[positions.length - 1];
      return {
        ...base,
        x: position.x,
        y: position.y,
        hp: Math.round(base.hp * multiplier),
        atk: Math.round(base.atk * multiplier),
        def: Math.max(0, Math.round(base.def * (1 + (multiplier - 1) * 0.6))),
      };
    });
  }

  private createHero(charState: CharacterState, x: number, y: number, row: BattleRow): string {
    const charDef = roster.getDef(charState.id);
    const unlockedSkills = getUnlockedSkills(charState.id);
    const equippedItems = roster.getEquippedItems(charState.id);
    const effectiveStats = roster.getEffectiveStats(charState.id) ?? {
      atk: charState.atk,
      def: charState.def,
      maxHp: charState.maxHp,
      attackCooldown: charState.cd,
    };
    const skillCooldownDelta = equippedItems.reduce((total, item) => total + (item.skillCooldownDelta ?? 0), 0);
    const weaponStyle = equippedItems.find(item => item.slot === 'weapon')?.weaponVisual;
    const armorWeight = equippedItems.find(item => item.slot === 'armor')?.armorWeight;
    const entity = ecs.createEntity();
    ecs.addComponent<TransformComponent>(entity, 'transform', {
      x, y, width: 100, height: 100, color: charDef?.color ?? 0x3498db
    });
    ecs.addComponent<StatsComponent>(entity, 'stats', {
      atk: effectiveStats.atk,
      def: effectiveStats.def,
      attackCooldown: effectiveStats.attackCooldown,
    });
    ecs.addComponent<HealthComponent>(entity, 'health', { current: effectiveStats.maxHp, max: effectiveStats.maxHp });
    ecs.addComponent<CooldownComponent>(entity, 'cooldown', { current: 0, max: effectiveStats.attackCooldown });
    ecs.addComponent<NameComponent>(entity, 'name', { name: charDef?.name ?? charState.id });
    ecs.addComponent<FactionComponent>(entity, 'faction', { side: 'player' });
    ecs.addComponent<BattlePositionComponent>(entity, 'battlePosition', { row });
    ecs.addComponent<CharIdComponent>(entity, 'charId', { charId: charState.id });

    if (charDef?.characterClass) {
      ecs.addComponent<CharacterClassComponent>(entity, 'characterClass', {
        characterClass: charDef.characterClass,
        attackType: charDef.attackType,
      });
    }
    if (weaponStyle || armorWeight) {
      ecs.addComponent<EquipmentVisualComponent>(entity, 'equipmentVisual', { weaponStyle, armorWeight });
    }

    if (charState.id === 'archer') {
      ecs.addComponent<PassiveStateComponent>(entity, 'passiveState', {
        consecutiveHits: 0,
        lastTargetId: null,
      });
      ecs.addComponent<ActiveSkillsComponent>(entity, 'activeSkills', {
        skills: [
          { id: 'precise_shot', name: text('skill.precise_shot.name'), icon: '🎯', cooldown: 8, currentCd: 0 },
          { id: 'volley',       name: text('skill.volley.name'),       icon: '💥', cooldown: 12, currentCd: 0 },
          ...unlockedSkills.map(skill => ({
            id: skill.id,
            name: skill.name,
            icon: skill.icon,
            cooldown: skill.cooldown,
            currentCd: 0,
          })),
        ]
      });
    } else if (unlockedSkills.length > 0) {
      ecs.addComponent<ActiveSkillsComponent>(entity, 'activeSkills', {
        skills: unlockedSkills.map(skill => ({
          id: skill.id,
          name: skill.name,
          icon: skill.icon,
          cooldown: skill.cooldown,
          currentCd: 0,
        })),
      });
    }

    if (charState.id === 'healer') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'ally_heal',
        type: 'heal',
        value: 0.20,
        cooldown: 4.0,
        currentCd: 0,
        targetType: 'lowest_hp_ally',
        tags: ['heal'],
      });
    }

    if (charState.id === 'paladin') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'taunt',
        type: 'taunt',
        value: 0,
        cooldown: 6.0,
        currentCd: 0,
        targetType: 'all_enemies',
      });
    }

    if (charState.id === 'zara') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'ember_bolt',
        type: 'attack',
        value: effectiveStats.atk * 1.2,
        cooldown: 5,
        currentCd: 0,
        targetType: 'enemy',
        tags: ['debuff', 'dot'],
        appliesStatus: { type: 'poison', duration: 4, power: 6 },
      });
    }

    if (charState.id === 'kaios') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'frenzy_strike',
        type: 'attack',
        value: effectiveStats.atk * 1.35,
        cooldown: 5,
        currentCd: 0,
        targetType: 'enemy',
        tags: ['buff'],
      });
    }

    if (charState.id === 'grim') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'bone_guard',
        type: 'summon',
        value: 0,
        cooldown: 9,
        currentCd: 0,
        targetType: 'self',
        tags: ['summon'],
        summon: GRIM_SUMMON,
      });
    }

    if (skillCooldownDelta !== 0) {
      const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
      if (activeSkills) {
        activeSkills.skills.forEach(skill => {
          skill.cooldown = Math.max(1, skill.cooldown + skillCooldownDelta);
        });
      }
      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
      if (skill) {
        skill.cooldown = Math.max(1, skill.cooldown + skillCooldownDelta);
      }
    }

    const startStatuses = equippedItems
      .map(item => item.startStatus)
      .filter((status): status is { target: 'self'; type: StatusEffect; duration: number; power?: number } => !!status);
    if (startStatuses.length > 0) {
      ecs.addComponent<StatusEffectsComponent>(entity, 'statusEffects', {
        effects: startStatuses.map(status => ({
          type: status.type,
          duration: status.duration,
          power: status.power,
        })),
      });
    }

    return entity.id;
  }

  private shouldShowLootInCurrentRun(): boolean {
    if (typeof window === 'undefined') return true;
    const testWindow = window as Window & {
      __AUTO_RPG_TEST_FORCE_LOOT__?: boolean;
      __AUTO_RPG_TEST_DISABLE_LOOT__?: boolean;
    };
    if (testWindow.__AUTO_RPG_TEST_FORCE_LOOT__) return true;
    if (testWindow.__AUTO_RPG_TEST_DISABLE_LOOT__) return false;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
    return true;
  }

  private async handleVictory() {
    if (this._battleEnded) return;
    this._battleEnded = true;

    if (this.runMode === 'endless') return;

    const levelId = this.currentLevel;
    // Sprint 52.2 (F-53/F-32): сбрасываем loss-streak при победе на уровне.
    roster.recordVictory(levelId);
    const timeSec = Math.round((performance.now() - this.startTime) / 1000);
    const summary = buildBattleSummaryFromRuntime({
      outcome: 'victory',
      runMode: this.runMode,
      levelId,
      nodeId: this.currentNodeId,
      battleLabel: this.currentNodeName,
      skipped: this.currentBattleSkipped,
      elapsedSec: timeSec,
      heroEntityIds: this.heroIds,
      resultLabel: text('level.resultLabel.victory'),
      replayAvailable: replayRecorder.isRecording(),
    });
    this.emitBattleCompletedTelemetry(summary);
    const def = LEVELS.find(l => l.id === levelId)!;

    if (this.sandboxMode) {
      if (this.sandboxAutoRestart) setTimeout(() => this.restartLevel(), 250);
      else this.showVictoryOverlay(levelId, summary.elapsedSec, summary.partyHp, text('level.sandbox.noProgress'));
      return;
    }

    const nodeType = this.currentNodeId ? worldMap.getNodeById(this.currentNodeId)?.type : undefined;
    const lootItems = this.shouldShowLootInCurrentRun()
      ? rollLootItems({
        nodeType,
        levelId,
        ownedItemIds: roster.getOwnedItemIds(),
        rosterClasses: CHARACTER_DEFS.map(charDef => charDef.characterClass),
      })
      : [];
    const rewardPlan: PostBattleRewardPlan = buildPostBattleRewardPlan({
      battleSummary: summary,
      levelReward: this.getLevelRewardDefinition(def),
      profileSnapshot: {
        participantCharIds: this.getParticipantCharIds(),
        automationUnlockedBefore: roster.isAutomationUnlocked(),
      },
      lootCandidates: lootItems,
    });
    const rewardResult: RewardApplicationResult = applyPostBattleRewardPlan(rewardPlan, this.createRewardApplicationAdapter());

    if (levelId === AUTOMATION_UNLOCK_LEVEL_ID && !scriptEngine.isRunning()) {
      this.callbacks?.onShowTooltip?.(
        'first_win',
        text('level.tooltip.firstWin'),
      );
    }

    const celebrateFirstAutoWin = shouldCelebrateFirstAutoWin({
      automationUnlocked: roster.isAutomationUnlocked(),
      firstAutoWinShown: roster.hasSeenFirstAutoWin(),
    }, {
      runMode: summary.runMode,
      levelId: summary.levelId,
      wonWithoutInput: summary.wonWithoutInput,
      scriptRunning: scriptEngine.isRunning(),
      skipped: summary.skipped,
    });
    if (celebrateFirstAutoWin && roster.markFirstAutoWinShown()) {
      emitFirstAutoWin(levelId);
    }
    if (levelId === 4) {
      emitChapter1Complete();
    }

    replayRecorder.finishRecording({ resultLabel: summary.resultLabel });
    const completedObjectives = rewardPlan.objectives.filter(objective => objective.status === 'completed').length;
    const workshopAttention = roster.getWorkshopAttentionState();
    const hasWorkshopActions = workshopAttention.totalCount > 0;
    const comebackTargetNode = this.currentNodeId
      ? worldMap.getComebackTargetFor(this.currentNodeId)
      : null;
    const nextMainPathNode = comebackTargetNode ?? (this.currentNodeId
      ? worldMap.getSuggestedMainPathNode(this.currentNodeId)
      : worldMap.getSuggestedMainPathNode());
    const routeMetadata = this.currentNodeId
      ? worldMap.getNodeById(this.currentNodeId)?.route
      : undefined;
    const nextBattleDescription = nextMainPathNode
      ? textf('level.nextBattle.description', { name: nextMainPathNode.name })
      : text('level.nextBattle.noUpgrade');
    const rewardViewModel = buildRewardSummaryViewModel(rewardPlan, rewardResult, {
      primaryLabel: hasWorkshopActions ? text('level.primary.workshop') : text('result.primary.nextBattle'),
      summaryLines: [
        ...this.consumePendingResultNotes(),
        textf('level.objectives.completed', {
          completed: completedObjectives,
          total: rewardPlan.objectives.length,
        }),
        ...(summary.manualInputUsed && scriptEngine.isRunning()
          ? [text('level.summary.manualOverrideUsed')]
          : []),
        ...narrativeManager.getEventLines(this.currentNodeId, 'after_win').map((line) => line.text),
        ...(def.victoryHint ? [def.victoryHint] : []),
        ...(routeMetadata ? [textf('level.sideRoute.rewardLink', { reward: routeMetadata.rewardLink.label })] : []),
        ...(comebackTargetNode ? [textf('level.sideRoute.returnHint', { name: comebackTargetNode.name })] : []),
      ],
      nextStep: hasWorkshopActions
        ? {
          label: text('level.summary.fastUpgrade'),
          description: nextMainPathNode
            ? textf('level.nextWorkshop.attentionDescription', {
              count: workshopAttention.totalCount,
              battle: nextMainPathNode.name,
            })
            : textf('level.nextWorkshop.attentionDescriptionNoBattle', {
              count: workshopAttention.totalCount,
            }),
        }
        : {
          label: nextMainPathNode
            ? comebackTargetNode
              ? textf('level.sideRoute.returnLabel', { name: nextMainPathNode.name })
              : textf('level.nextBattle.label', { name: nextMainPathNode.name })
            : text('level.summary.canContinue'),
          description: comebackTargetNode
            ? textf('level.sideRoute.returnDescription', { name: comebackTargetNode.name })
            : nextBattleDescription,
        },
      celebration: celebrateFirstAutoWin ? {
        title: text('level.celebration.autoWin.title'),
        body: text('level.celebration.autoWin.body'),
      } : undefined,
    });
    const pickedItem = (await this.callbacks?.onShowPostBattle?.({
      viewModel: rewardViewModel,
      onPrimary: hasWorkshopActions
        ? async ({ lootChoice }) => {
          if (lootChoice) {
            roster.addItem(lootChoice);
          }
          await this.callbacks?.onOpenWorkshop?.();
        }
        : undefined,
      onReplay: async () => {
        await this.callbacks?.onShowReplay?.();
      },
    })) ?? { lootChoice: null };
    if (pickedItem.lootChoice) {
      roster.addItem(pickedItem.lootChoice);
    }
    this.callbacks?.onNextLevel?.(levelId);
  }

  private getPartyHpSummary(): { current: number; max: number } {
    let current = 0, max = 0;
    for (const entityId of this.heroIds) {
      const entity = ecs.getEntity(entityId);
      if (!entity) continue;
      const hp = ecs.getComponent<HealthComponent>(entity, 'health');
      if (hp) { current += hp.current; max += hp.max; }
    }
    return { current, max };
  }

  private async handleDefeat() {
    if (this._battleEnded) return;
    this._battleEnded = true;
    // Sprint 52.2 (F-53/F-32): инкрементируем loss-streak при поражении на уровне.
    roster.recordLoss(this.currentLevel);
    const defeatTimeSec = Math.round((performance.now() - this.startTime) / 1000);
    const resultLabel = this.runMode === 'endless' && this.endlessRun
      ? textf('level.defeat.resultLabel.endless', { wave: this.endlessRun.wave })
      : text('level.resultLabel.defeat');
    const summary = buildBattleSummaryFromRuntime({
      outcome: 'defeat',
      runMode: this.runMode,
      levelId: this.currentLevel,
      nodeId: this.currentNodeId,
      battleLabel: this.currentNodeName,
      skipped: this.currentBattleSkipped,
      elapsedSec: defeatTimeSec,
      heroEntityIds: this.heroIds,
      resultLabel,
      replayAvailable: replayRecorder.isRecording(),
    });
    this.emitBattleCompletedTelemetry(summary);

    if (this.sandboxMode) {
      if (this.sandboxAutoRestart) setTimeout(() => this.restartLevel(), 250);
      else this.showDefeatOverlay(this.currentLevel, text('level.sandbox.noProgress'));
      return;
    }
    if (this.runMode === 'endless' && this.endlessRun) {
      replayRecorder.finishRecording({ resultLabel: summary.resultLabel });
      await this.callbacks?.onShowBattleStats?.({ elapsedSec: summary.elapsedSec, stats: [...summary.entityStats] });

      const topPerformer = [...summary.entityStats]
        .sort((left, right) => right.damageDealt - left.damageDealt)[0];
      const recordResult = endlessModeManager.recordRun(
        this.currentSelectedCharIds,
        this.endlessRun.partyLabel,
        this.endlessRun.clearedWaves,
      );

      while (true) {
        const action = await this.callbacks?.onShowEndlessResult?.({
          wavesCleared: this.endlessRun.clearedWaves,
          currentWave: this.endlessRun.wave,
          elapsedSec: summary.elapsedSec,
          partyLabel: this.endlessRun.partyLabel,
          personalBestWave: recordResult.personalBestWave,
          partyBestWave: recordResult.partyBestWave,
          isNewPersonalBest: recordResult.isNewPersonalBest,
          isNewPartyBest: recordResult.isNewPartyBest,
          topPerformer: topPerformer ? { name: topPerformer.displayName, damage: topPerformer.damageDealt } : null,
        }, summary.replayAvailable) ?? 'map';
        if (action === 'replay') {
          await this.callbacks?.onShowReplay?.();
          continue;
        }
        this.callbacks?.onNextLevel?.(ENDLESS_LEVEL_ID);
        return;
      }
    }
    const def = LEVELS.find(l => l.id === this.currentLevel);
    replayRecorder.finishRecording({ resultLabel: summary.resultLabel });
    const rewardPlan: PostBattleRewardPlan = buildPostBattleRewardPlan({
      battleSummary: summary,
      levelReward: this.getLevelRewardDefinition(def),
      profileSnapshot: {
        participantCharIds: this.getParticipantCharIds(),
        automationUnlockedBefore: roster.isAutomationUnlocked(),
      },
      lootCandidates: [],
    });
    const rewardResult: RewardApplicationResult = applyPostBattleRewardPlan(rewardPlan, this.createRewardApplicationAdapter());
    // Sprint 52.2 (F-53/F-32): при 2+ consecutive losses показываем подсказку
    // про усиление. Sprint 67 уточняет CTA: открывать Мастерскую можно только
    // когда в ней реально есть attention actions, иначе primary остаётся retry.
    const consecutiveLosses = roster.getConsecutiveLosses(this.currentLevel);
    const suggestWorkshopOnLossStreak = consecutiveLosses >= 2;
    const workshopAttention = roster.getWorkshopAttentionState();
    const hasWorkshopActions = suggestWorkshopOnLossStreak && workshopAttention.totalCount > 0;
    const comebackCandidate = this.currentNodeId
      ? worldMap.getComebackCandidatesFor(this.currentNodeId)[0] ?? null
      : null;
    const rewardViewModel = buildRewardSummaryViewModel(rewardPlan, rewardResult, {
      primaryLabel: hasWorkshopActions ? text('level.primary.workshop') : text('level.primary.retry'),
      summaryLines: [
        ...this.consumePendingResultNotes(),
        ...(def?.defeatHint ? [textf('level.defeat.hint', { hint: def.defeatHint })] : []),
        ...(comebackCandidate ? [this.formatComebackHint(comebackCandidate)] : []),
        ...narrativeManager.getEventLines(this.currentNodeId, 'after_loss').map((line) => line.text),
      ],
      ...(suggestWorkshopOnLossStreak ? {
        nextStep: {
          label: hasWorkshopActions ? text('level.summary.fastUpgrade') : text('level.defeat.upgradeLabel'),
          description: hasWorkshopActions
            ? textf('level.nextWorkshop.attentionDescriptionNoBattle', {
              count: workshopAttention.totalCount,
            })
            : text('level.defeat.workshopHint'),
        },
      } : comebackCandidate ? {
        nextStep: {
          label: textf('level.comeback.label', { name: comebackCandidate.name }),
          description: this.formatComebackHint(comebackCandidate),
        },
      } : {}),
    });
    await this.callbacks?.onShowPostBattle?.({
      viewModel: rewardViewModel,
      onPrimary: hasWorkshopActions
        ? async ({ lootChoice }) => {
          if (lootChoice) {
            roster.addItem(lootChoice);
          }
          await this.callbacks?.onOpenWorkshop?.();
        }
        : undefined,
      onReplay: async () => {
        await this.callbacks?.onShowReplay?.();
      },
    });
    this.callbacks?.onRetry?.(this.currentLevel);
  }

  private formatComebackHint(routeNode: WorldNode): string {
    return textf('level.comeback.description', {
      name: routeNode.name,
      reward: routeNode.route?.rewardLink.label ?? text('level.comeback.genericReward'),
    });
  }

  private consumePendingResultNotes(): string[] {
    const notes = [...this.pendingResultNotes];
    this.pendingResultNotes = [];
    return notes;
  }

  private getLevelRewardDefinition(level?: LevelDef): LevelRewardDefinition {
    return {
      levelId: level?.id ?? this.currentLevel,
      xpReward: level?.xpReward ?? 0,
      essenceReward: level?.essenceReward ?? 0,
      objectives: level?.objectives ?? [],
      automationUnlockLevelId: AUTOMATION_UNLOCK_LEVEL_ID,
    };
  }

  private getParticipantCharIds(): string[] {
    return this.heroIds
      .map(entityId => this.heroCharMap.get(entityId))
      .filter((charId): charId is string => Boolean(charId));
  }

  private emitBattleCompletedTelemetry(summary: BattleSummary) {
    try {
      const participantCharIds = this.getParticipantCharIds();
      const payload = buildBattleCompletedPayload(summary, {
        partySnapshot: roster.getPartyTelemetrySnapshot(participantCharIds),
        scriptSnapshot: scriptLibrary.getScriptTelemetrySnapshot(participantCharIds),
      });
      void analyticsTracker.trackBattleCompleted(payload).catch(() => {});
    } catch {
      // Telemetry is observational and must never block result/reward flow.
    }
  }

  private createRewardApplicationAdapter(): RewardApplicationAdapter {
    return {
      addEssence: (amount) => { roster.addEssence(amount); },
      addXp: (charId, amount) => roster.addXp(charId, amount),
      levelUp: (charId) => roster.levelUp(charId),
      getCharacterDef: (charId) => roster.getDef(charId) ?? null,
      getCharacterProgress: (charId) => {
        const state = roster.getState(charId);
        if (!state) return null;
        return {
          level: state.level,
          xp: state.xp,
          xpToNext: roster.xpThreshold(state.level),
        };
      },
      unlockAutomation: () => roster.unlockAutomation(),
      getToUnlock: (levelId) => roster.getToUnlock(levelId),
      unlockCharacter: (charId) => { roster.unlock(charId); },
      addItem: (itemId) => roster.addItem(itemId),
    };
  }

  private updateLevelDisplay(name: string) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('level-display');
    if (el) el.textContent = name;
  }

  private showVictoryOverlay(
    levelId: number,
    timeSec: number,
    partyHp: { current: number; max: number },
    victoryHint?: string,
  ) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const subtitleEl = document.getElementById('result-subtitle');
    const hintEl = document.getElementById('result-hint');
    const btnEl = document.getElementById('result-btn') as HTMLButtonElement | null;
    const replayBtn = document.getElementById('result-replay-btn') as HTMLButtonElement | null;
    if (!overlay || !titleEl || !subtitleEl || !hintEl || !btnEl) return;

    titleEl.textContent = text('level.fallbackResult.titleVictory');
    titleEl.className = 'result-title victory';
    subtitleEl.textContent = textf('level.fallbackResult.subtitleVictory', {
      name: this.currentNodeName,
      timeSec,
      current: partyHp.current,
      max: partyHp.max,
    });
    hintEl.textContent = victoryHint ?? '';
    hintEl.style.display = victoryHint ? 'block' : 'none';

    btnEl.textContent = text('level.fallbackResult.toWorldMap');
    btnEl.onclick = () => { this.hideOverlay(); this.callbacks?.onNextLevel?.(levelId); };
    this.configureReplayButton(overlay, replayBtn);

    overlay.style.display = 'flex';
  }

  private showDefeatOverlay(levelId: number, hint: string) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const subtitleEl = document.getElementById('result-subtitle');
    const hintEl = document.getElementById('result-hint');
    const btnEl = document.getElementById('result-btn') as HTMLButtonElement | null;
    const replayBtn = document.getElementById('result-replay-btn') as HTMLButtonElement | null;
    if (!overlay || !titleEl || !subtitleEl || !hintEl || !btnEl) return;

    titleEl.textContent = text('level.fallbackResult.titleDefeat');
    titleEl.className = 'result-title defeat';
    subtitleEl.textContent = this.currentNodeName;
    hintEl.textContent = hint ? textf('level.defeat.hint', { hint }) : '';
    hintEl.style.display = hint ? 'block' : 'none';

    btnEl.textContent = text('level.primary.retry');
    btnEl.onclick = () => { this.hideOverlay(); this.callbacks?.onRetry?.(levelId); };
    this.configureReplayButton(overlay, replayBtn);

    overlay.style.display = 'flex';
  }

  private configureReplayButton(overlay: HTMLElement, replayBtn: HTMLButtonElement | null) {
    if (!replayBtn) return;
    const replay = replayRecorder.getLastBattle();
    if (!replay) {
      replayBtn.style.display = 'none';
      replayBtn.onclick = null;
      return;
    }

    replayBtn.style.display = 'inline-flex';
    replayBtn.onclick = async () => {
      overlay.style.display = 'none';
      await this.callbacks?.onShowReplay?.(replay);
      overlay.style.display = 'flex';
    };
  }

  private hideOverlay() {
    const overlay = document.getElementById('result-overlay');
    if (overlay) overlay.style.display = 'none';
  }
}

export const levelManager = new LevelManager();
