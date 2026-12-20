import { text } from '../content/texts';
import type { EnemyConfig, LevelDef } from './levelManager';

const scout: EnemyConfig = {
  name: text('level.enemy.stormScout'), charKind: 'guard', color: 0xbb4758,
  x: 308, y: 112, width: 100, height: 100,
  hp: 650, atk: 58, def: 20, cdSec: 1.65, characterClass: 'warrior', attackType: 'melee',
  damageAffinity: { vulnerableTo: 'magic', multiplier: 1.6 },
  preview: {
    roleLabel: text('level.enemyRole.sturdy'),
    summary: text('level.enemyPreview.stormScout.summary'),
    focusHint: text('level.enemyPreview.stormScout.focus'),
  },
};

const archer: EnemyConfig = {
  name: text('level.enemy.stormArcher'), charKind: 'frost_archer', color: 0x62c8ff,
  x: 568, y: 300, width: 100, height: 100,
  hp: 500, atk: 61, def: 12, cdSec: 1.32, characterClass: 'archer', attackType: 'ranged',
  damageAffinity: { vulnerableTo: 'melee', multiplier: 1.7 },
  preview: {
    roleLabel: text('level.enemyRole.stormArcher'),
    summary: text('level.enemyPreview.stormArcher.summary'),
    focusHint: text('level.enemyPreview.stormArcher.focus'),
  },
};

const caller: EnemyConfig = {
  name: text('level.enemy.stormCaller'), charKind: 'warlock', color: 0xa784ef,
  x: 535, y: 122, width: 100, height: 100,
  hp: 1680, atk: 48, def: 12, cdSec: 1.7, characterClass: 'mage', attackType: 'magic',
  skill: {
    id: 'storm_bolt', type: 'attack', targetType: 'enemy', tags: ['aoe'],
    value: 195, cooldown: 4, initialCooldown: 0.7,
    windup: { seconds: 4.5, radius: 136 },
  },
  damageAffinity: { vulnerableTo: 'ranged', multiplier: 1.55 },
  preview: {
    roleLabel: text('level.enemyRole.stormCaller'),
    summary: text('level.enemyPreview.stormCaller.summary'),
    focusHint: text('level.enemyPreview.stormCaller.focus'),
  },
};

const gust: EnemyConfig = {
  name: text('level.enemy.stormGust'), charKind: 'frost_oracle', color: 0x46c9c4,
  x: 558, y: 106, width: 100, height: 100,
  hp: 1630, atk: 50, def: 12, cdSec: 1.6, characterClass: 'mage', attackType: 'magic',
  skill: {
    id: 'storm_gust', type: 'attack', targetType: 'enemy', tags: ['aoe'],
    value: 151, cooldown: 4, initialCooldown: 0.7,
    windup: { seconds: 3.8, radius: 160, displacement: 184 },
  },
  damageAffinity: { vulnerableTo: 'ranged', multiplier: 1.65 },
  preview: {
    roleLabel: text('level.enemyRole.stormGust'),
    summary: text('level.enemyPreview.stormGust.summary'),
    focusHint: text('level.enemyPreview.stormGust.focus'),
  },
};

const tide: EnemyConfig = {
  name: text('level.enemy.stormTide'), charKind: 'cave_summoner', color: 0xf586aa,
  x: 565, y: 112, width: 100, height: 100,
  hp: 1540, atk: 48, def: 13, cdSec: 1.7, characterClass: 'mage', attackType: 'magic',
  skill: {
    id: 'storm_pull', type: 'attack', targetType: 'enemy', tags: ['aoe'],
    value: 112, cooldown: 5, initialCooldown: 0.7,
    windup: { seconds: 3.4, radius: 168, displacement: -192 },
  },
  damageAffinity: { vulnerableTo: 'magic', multiplier: 1.65 },
  preview: {
    roleLabel: text('level.enemyRole.stormTide'),
    summary: text('level.enemyPreview.stormTide.summary'),
    focusHint: text('level.enemyPreview.stormTide.focus'),
  },
};

const stormLink = 'Пока жив Ветролов, после «Ока бури» маяк бьёт молнией по всему отряду. Выход из круга спасает только от первого удара.';
const breakLink = 'Победи Ветролова или прерви «Око бури». Не расходуй прерывание на «Омут».';

const admiral: EnemyConfig = {
  name: text('level.enemy.stormAdmiral'), charKind: 'chapter2_boss', color: 0xcf66ff,
  x: 310, y: 112, width: 100, height: 100,
  hp: 2100, atk: 74, def: 17, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee',
  skill: {
    id: 'storm_eye', type: 'attack', targetType: 'enemy', tags: ['aoe'],
    value: 270, cooldown: 5.8, initialCooldown: 2.7,
    windup: { seconds: 3.3, radius: 185, echo: { allyCharId: 'frost_oracle', power: 220 } },
  },
  damageAffinity: { vulnerableTo: 'melee', multiplier: 1.6 },
  preview: {
    roleLabel: text('level.enemyRole.stormAdmiral'),
    summary: stormLink,
    focusHint: breakLink,
  },
  aiCard: {
    rank: 'boss',
    tactics: [stormLink],
    weaknesses: [breakLink, text('level.enemyPreview.stormAdmiral.focus')],
  },
};

function objectives(enemy: EnemyConfig, description: string): LevelDef['objectives'] {
  return [
    { id: 'first_kill', description, reward: { xpBonus: 95, essence: 18 },
      criterion: { type: 'first_enemy_kill', enemyName: enemy.name } },
    { id: 'no_losses', description: text('level.objective.noLosses'), reward: { xpBonus: 95, essence: 18 },
      criterion: { type: 'no_ally_deaths' } },
  ];
}

export const STORM_FRONT: LevelDef[] = [
  {
    id: 15, biome: 'swamp', xpReward: 760, essenceReward: 92,
    enemies: [scout, caller, archer],
    objectives: objectives(caller, text('level.objective.stormCallerFirst')),
    defeatHint: text('level.defeatHint.l15'),
    victoryHint: text('level.victoryHint.l15'),
  },
  {
    id: 16, biome: 'ruins', xpReward: 800, essenceReward: 97,
    enemies: [scout, gust, { ...scout, name: scout.name + ' 2', y: 292 }, archer],
    objectives: objectives(gust, text('level.objective.stormGustFirst')),
    defeatHint: text('level.defeatHint.l16'),
    victoryHint: text('level.victoryHint.l16'),
  },
  {
    id: 17, biome: 'glacier', xpReward: 860, essenceReward: 104,
    enemies: [
      scout, tide, { ...archer, x: 335 },
      { ...caller, y: 302, skill: { ...caller.skill!, initialCooldown: 1.35 } },
    ],
    objectives: objectives(tide, text('level.objective.stormTideFirst')),
    defeatHint: text('level.defeatHint.l17'),
    victoryHint: text('level.victoryHint.l17'),
  },
  {
    id: 18, biome: 'fortress', xpReward: 1000, essenceReward: 125,
    enemies: [
      admiral, tide, { ...scout, y: 302 },
      {
        ...gust, hp: 1230, y: 290, skill: { ...gust.skill!, initialCooldown: 4.4 },
        preview: { ...gust.preview!, summary: 'Питает маяк и отбрасывает героев «Шквалом».', focusHint: breakLink },
      },
    ],
    objectives: objectives(admiral, text('level.objective.stormAdmiralFirst')),
    defeatHint: breakLink,
    victoryHint: text('level.victoryHint.l18'),
  },
];
