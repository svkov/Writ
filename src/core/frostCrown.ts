import { text } from '../content/texts';
import { is3D } from '../editionMode';
import type { BossPhaseDef } from './components';
import type { EnemyConfig, LevelDef } from './levelManager';

const hunter: EnemyConfig = {
  name: text('level.enemy.frostArcher'), charKind: 'frost_archer', color: 0x62c8ff,
  x: 585, y: 120, width: 100, height: 100,
  hp: 475, atk: 57, def: 10, cdSec: 1.3, characterClass: 'archer', attackType: 'ranged',
  skill: {
    id: 'ice_arrow', type: 'attack', value: 75, cooldown: 5.5, initialCooldown: 1.4, targetType: 'enemy',
    tags: ['debuff'], appliesStatus: { type: 'stun', duration: 1.4 },
  },
  damageAffinity: { vulnerableTo: 'melee', multiplier: 1.8, fallbackMultiplier: 0.9 },
  preview: {
    roleLabel: text('level.enemyRole.frostArcher'),
    summary: text('level.enemyPreview.frostArcher.summary'),
    focusHint: text('level.enemyPreview.frostArcher.focus'),
  },
};

const reaver: EnemyConfig = {
  name: text('level.enemy.frostReaver'), charKind: 'frost_reaver', color: 0xc366d3,
  x: 302, y: 120, width: 100, height: 100,
  hp: 615, atk: 58, def: 17, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee',
  skill: {
    id: 'ice_fracture', type: 'attack', value: 74, cooldown: 6, initialCooldown: 0.6, targetType: 'enemy',
    tags: ['debuff'], appliesStatus: { type: 'weakened', duration: 4 },
  },
  damageAffinity: { vulnerableTo: 'magic', multiplier: 1.5, fallbackMultiplier: 0.85 },
  preview: {
    roleLabel: text('level.enemyRole.frostReaver'),
    summary: text('level.enemyPreview.frostReaver.summary'),
    focusHint: text('level.enemyPreview.frostReaver.focus'),
  },
};

const oracle: EnemyConfig = {
  name: text('level.enemy.frostOracle'), charKind: 'frost_oracle', color: 0x48dec3,
  x: 485, y: 302, width: 100, height: 100,
  hp: 445, atk: 34, def: 12, cdSec: 1.8, characterClass: 'support', attackType: 'magic',
  skill: {
    id: 'ice_chorus', type: 'buff', value: 0, cooldown: 8, initialCooldown: 3.5, targetType: 'all_allies',
    tags: ['heal', 'buff', 'aoe'], appliesStatus: { type: 'regeneration', duration: 3, power: 4 },
  },
  startStatuses: [{ type: 'shield', duration: 3, power: 28 }],
  damageAffinity: { vulnerableTo: 'ranged', multiplier: 1.6 },
  preview: {
    roleLabel: text('level.enemyRole.frostOracle'),
    summary: text('level.enemyPreview.frostOracle.summary'),
    focusHint: text('level.enemyPreview.frostOracle.focus'),
  },
};

const warden: EnemyConfig = {
  name: text('level.enemy.frostWarden'), charKind: 'frost_warden', color: 0x5d82cc,
  x: 292, y: 285, width: 100, height: 100,
  hp: 640, atk: 46, def: 22, cdSec: 1.7, characterClass: 'warrior', attackType: 'melee',
  skill: {
    id: 'ice_bastion', type: 'buff', value: 0, cooldown: 8.5, initialCooldown: 4, targetType: 'all_allies',
    tags: ['buff', 'aoe'], appliesStatus: { type: 'shield', duration: 5, power: 145 },
  },
  damageAffinity: { vulnerableTo: 'magic', multiplier: 1.8, fallbackMultiplier: 0.78 },
  preview: {
    roleLabel: text('level.enemyRole.frostWarden'),
    summary: text('level.enemyPreview.frostWarden.summary'),
    focusHint: text('level.enemyPreview.frostWarden.focus'),
  },
  aiCard: {
    rank: 'elite',
    tactics: [text('level.enemyPreview.frostWarden.summary')],
    weaknesses: [text('level.enemyPreview.frostWarden.focus')],
  },
};

const phases: BossPhaseDef[] = [
  {
    thresholdHpRatio: 1, label: text('level.bossPhase.rime'), attackType: 'magic',
    vulnerableTo: 'magic', vulnerabilityMultiplier: 1.65, fallbackMultiplier: 0.74,
    skill: {
      id: 'queen_rime', type: 'attack', value: 43, cooldown: 5.8, targetType: 'enemy',
      tags: ['debuff'], appliesStatus: { type: 'stun', duration: 1.2 },
    },
  },
  {
    thresholdHpRatio: 0.65, label: text('level.bossPhase.hail'), attackType: 'ranged',
    freezeLink: is3D ? { allyCharId: 'frost_oracle', seconds: 2 } : undefined,
    vulnerableTo: 'ranged', vulnerabilityMultiplier: 1.75, fallbackMultiplier: 0.68,
    skill: {
      id: 'queen_hail', type: 'buff', value: 0, cooldown: 7, targetType: 'all_allies',
      tags: ['buff', 'aoe'], appliesStatus: { type: 'shield', duration: 5, power: 82 },
    },
  },
  {
    thresholdHpRatio: 0.3, label: text('level.bossPhase.blizzard'), attackType: 'magic',
    freezeLink: is3D ? { allyCharId: 'frost_oracle', seconds: 2 } : undefined,
    vulnerableTo: 'melee', vulnerabilityMultiplier: 2, fallbackMultiplier: 0.62,
    skill: {
      id: 'queen_blizzard', type: 'attack', value: 76, cooldown: 3.5, targetType: 'enemy',
      tags: ['debuff'], appliesStatus: { type: 'weakened', duration: 4 },
    },
    grantStatuses: [{ type: 'rallied', duration: 12 }],
  },
];

const iceBond = 'При 65% и 30% здоровья королевы Оракул замораживает отряд на 2 с. Если Оракул погиб, замерзает сама королева.';

const queen: EnemyConfig = {
  name: text('level.enemy.frostQueen'), charKind: 'frost_queen', color: 0xa489ee,
  x: 463, y: 95, width: 116, height: 116,
  hp: 1620, atk: 56, def: 19, cdSec: 1.55, characterClass: 'mage', attackType: phases[0].attackType,
  skill: { ...phases[0].skill, initialCooldown: 2.8 },
  bossPhases: phases,
  damageAffinity: {
    vulnerableTo: phases[0].vulnerableTo, multiplier: phases[0].vulnerabilityMultiplier,
    fallbackMultiplier: phases[0].fallbackMultiplier,
  },
  preview: {
    roleLabel: text('level.enemyRole.phaseBoss'),
    summary: is3D ? iceBond : text('level.enemyPreview.frostQueen.summary'),
    focusHint: text('level.enemyPreview.frostQueen.focus'),
  },
  aiCard: {
    rank: 'boss',
    tactics: [text('level.enemyPreview.frostQueen.summary'), ...(is3D ? [iceBond] : [])],
    weaknesses: [text('level.enemyPreview.frostQueen.focus')],
  },
};

const noLosses = {
  id: 'no_losses', description: text('level.objective.noLosses'),
  reward: { xpBonus: 75, essence: 14 }, criterion: { type: 'no_ally_deaths' as const },
};

function opening(enemy: EnemyConfig, description: string): LevelDef['objectives'] {
  return [
    { id: 'first_kill', description, reward: { xpBonus: 75, essence: 14 },
      criterion: { type: 'first_enemy_kill', enemyName: enemy.name } },
    noLosses,
  ];
}

export const FROST_CROWN: LevelDef[] = [
  {
    id: 11, biome: 'frost', xpReward: 500, essenceReward: 62,
    enemies: [
      reaver, hunter,
      { ...oracle, startStatuses: [{ type: 'shield', duration: 8, power: 1600 }] },
    ],
    objectives: opening(hunter, text('level.objective.hunterFirst')),
    defeatHint: text('level.defeatHint.l11'),
    victoryHint: text('level.victoryHint.l11'),
  },
  {
    id: 12, biome: 'glacier', xpReward: 550, essenceReward: 66,
    enemies: [
      reaver, hunter,
      { ...reaver, x: 321, y: 298, name: reaver.name + ' 2' },
      { ...oracle, x: 575 },
    ],
    objectives: opening(oracle, text('level.objective.oracleFirst')),
    defeatHint: text('level.defeatHint.l12'),
    victoryHint: text('level.victoryHint.l12'),
  },
  {
    id: 13, biome: 'ice_palace', xpReward: 610, essenceReward: 72,
    enemies: [
      reaver, hunter, warden,
      { ...hunter, y: 290, name: hunter.name + ' 2', skill: { ...hunter.skill!, initialCooldown: 3.8 } },
    ],
    objectives: opening(warden, text('level.objective.wardenFirst')),
    defeatHint: text('level.defeatHint.l13'),
    victoryHint: text('level.victoryHint.l13'),
  },
  {
    id: 14, biome: 'ice_palace', xpReward: 730, essenceReward: 90,
    enemies: [
      { ...warden, y: 117 }, queen, { ...hunter, x: 610, y: 297 }, { ...oracle, x: 340 },
    ],
    objectives: opening(warden, text('level.objective.wardenFirst')),
    defeatHint: is3D ? 'Победи Оракула до первой смены фазы. Тогда лёд на 2 секунды скуёт королеву и даст время для атаки.' : text('level.defeatHint.l14'),
    victoryHint: is3D ? text('level.victoryHint.stormRoad') : text('level.victoryHint.l14'),
  },
];
