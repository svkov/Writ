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
import { tooltipSystem } from '../ui/tooltipSystem';
import { combatStats } from './combatStats';
import type { LevelObjective } from './combatStats';
import { showBattleStatsScreen } from '../ui/battleStatsScreen';
import type { BiomeId } from '../render/battleBackground';
import { getUnlockedSkills } from './skillTree';
import { rollLootItems } from './equipment';
import { worldMap } from './worldMap';
import { endlessModeManager, EndlessArchetypeId } from './endlessModeManager';
import { replayRecorder, ReplayParticipant } from './replayRecorder';
import { showEndlessResultScreen } from '../ui/endlessResultScreen';
import { showReplayScreen } from '../ui/replayScreen';
import { type LevelUpArgs } from '../ui/levelUpScreen';
import { showPostBattleOverlay } from '../ui/postBattleOverlay';
import { emitChapter1Complete, emitFirstAutoWin } from '../analytics/funnelHooks';
import { resolvePostBattleLoot } from './postBattleRewards';
import { shouldCelebrateFirstAutoWin } from './firstAutoWin';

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
    name: 'Пещерный миньон',
    charId: 'cave_minion',
    color: 0x7f8c8d,
    hp: 55,
    atk: 10,
    def: 4,
    attackCooldown: 1.4,
    characterClass: 'warrior' as CharacterClass,
    attackType: 'melee' as AttackType,
  },
};

const GRIM_SUMMON = {
  limit: 1,
  template: {
    name: 'Костяной страж',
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
    label: 'Огненная стойка',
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
    label: 'Костяная стойка',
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
    label: 'Ядовитая стойка',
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
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 25 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'swift_win', description: 'Победи за 20 секунд', reward: { xpBonus: 25 }, criterion: { type: 'time_limit', seconds: 20 } },
    ],
    enemies: [
      { name: 'Громила', x: 480, y: 210, width: 100, height: 100, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
    ],
    defeatHint: 'Атакуй врага базовой атакой',
  },
  {
    id: 2,
    biome: 'dark_forest',
    xpReward: 100,
    essenceReward: 14,
    objectives: [
      { id: 'healer_first', description: 'Убей Лекаря первым', reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: 'Лекарь' } },
      { id: 'precise_twice', description: 'Используй Точный выстрел 2 раза', reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'precise_shot', count: 2 } },
    ],
    enemies: [
      { name: 'Громила', x: 410, y: 160, width: 100, height: 100, color: 0xe74c3c,
        hp: 145, atk: 17, def: 7, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Лекарь', x: 560, y: 300, width: 100, height: 100, color: 0x9b59b6,
        hp: 90, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.6 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Возвращает здоровье союзникам. Если оставить его в живых, бой затянется.',
          focusHint: 'Сначала выбери его целью.',
        } },
    ],
    defeatHint: 'Убей Лекаря первым!',
    victoryHint: 'Такой фокус можно записать приоритетом: «P1: Лекарь», «P2: любой враг».',
  },
  {
    id: 3,
    biome: 'ruins',
    xpReward: 150,
    essenceReward: 18,
    objectives: [
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 50 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'healer_first', description: 'Убей Лекаря первым', reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: 'Лекарь' } },
      { id: 'use_volley', description: 'Используй Залп', reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'volley', count: 1 } },
    ],
    enemies: [
      { name: 'Громила', x: 325, y: 155, width: 100, height: 100, color: 0xe74c3c,
        hp: 145, atk: 16, def: 7, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Громила 2', x: 540, y: 155, width: 100, height: 100, color: 0xc0392b,
        hp: 140, atk: 16, def: 7, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Лекарь', x: 435, y: 300, width: 100, height: 100, color: 0x9b59b6,
        hp: 85, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.7 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Поднимает двух громил обратно в бой, если не выбить его первым.',
          focusHint: 'Обычно это первая цель.',
        } },
    ],
    defeatHint: 'Лекарь тянет бой. Сначала выбей его, потом громил.',
    victoryHint: 'Приоритет целей решает: «P1: Лекарь», затем громилы.',
  },
  {
    id: 4,
    biome: 'fortress',
    xpReward: 200,
    essenceReward: 22,
    objectives: [
      { id: 'swift_win', description: 'Победи за 45 секунд', reward: { xpBonus: 60 }, criterion: { type: 'time_limit', seconds: 45 } },
      { id: 'no_healing', description: 'Никого не лечи', reward: { xpBonus: 60 }, criterion: { type: 'no_healing' } },
      { id: 'no_paladin', description: 'Победи без Эйтана', reward: { xpBonus: 50 }, criterion: { type: 'exclude_character', charId: 'paladin' } },
    ],
    enemies: [
      { name: 'Громила', x: 300, y: 135, width: 100, height: 100, color: 0xe74c3c,
        hp: 150, atk: 17, def: 8, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Громила 2', x: 560, y: 135, width: 100, height: 100, color: 0xc0392b,
        hp: 145, atk: 17, def: 8, cdSec: 1.45, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Лекарь', x: 375, y: 290, width: 100, height: 100, color: 0x9b59b6,
        hp: 88, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.5 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Возвращает здоровье всей передней линии, пока стоит в живых.',
          focusHint: 'Двух лекарей выгодно снимать как можно раньше.',
        } },
      { name: 'Лекарь 2', x: 485, y: 290, width: 100, height: 100, color: 0x8e44ad,
        hp: 88, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.5 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Возвращает здоровье всей передней линии, пока стоит в живых.',
          focusHint: 'Двух лекарей выгодно снимать как можно раньше.',
        } },
    ],
    defeatHint: 'Два лекаря продлевают бой. Переключай цель и снимай саппортов по очереди.',
    victoryHint: 'Если приоритеты выставлены правильно, громилы остаются без лечения.',
  },
  {
    id: 5,
    biome: 'ruins',
    xpReward: 240,
    essenceReward: 26,
    objectives: [
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 55 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'guard_first', description: 'Убей Стража первым', reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: 'Страж' } },
      { id: 'use_volley', description: 'Используй Залп', reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'volley', count: 1 } },
    ],
    enemies: [
      { name: 'Громила', x: 360, y: 150, width: 100, height: 100, color: 0xe74c3c,
        hp: 155, atk: 18, def: 8, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Страж', x: 530, y: 150, width: 100, height: 100, color: 0xc0392b,
        hp: 175, atk: 16, def: 10, cdSec: 1.7, characterClass: 'warrior', attackType: 'melee',
        statusSkill: { type: 'stun', duration: 1.5, cooldown: 5.2 }, charKind: 'guard',
        preview: {
          roleLabel: 'Мешает',
          summary: 'Может оглушить героя и сорвать ритм навыков.',
          focusHint: 'Держи его под контролем после Лекаря.',
        },
        aiCard: {
          rank: 'elite',
          tactics: ['Периодически оглушает текущую цель', 'Пока цель оглушена, продолжает атаковать её'],
          weaknesses: ['Ожидание под оглушением', 'Фокусный урон'],
        } },
      { name: 'Лекарь', x: 445, y: 305, width: 100, height: 100, color: 0x9b59b6,
        hp: 95, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.24, cooldown: 3.6 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Поднимает союзников обратно в бой, если не выбить его первым.',
          focusHint: 'Обычно это первая цель.',
        } },
    ],
    defeatHint: 'Стражник умеет оглушать! Скрипт: «я под оглушением → ждать»',
    victoryHint: 'Теперь без скриптов уже дорого: автоматизируй фокус цели и прожим скиллов.',
  },
  {
    id: 6,
    biome: 'fortress',
    xpReward: 290,
    essenceReward: 32,
    objectives: [
      { id: 'swift_win', description: 'Победи за 45 секунд', reward: { xpBonus: 60 }, criterion: { type: 'time_limit', seconds: 45 } },
      { id: 'no_healing', description: 'Никого не лечи', reward: { xpBonus: 60 }, criterion: { type: 'no_healing' } },
      { id: 'no_paladin', description: 'Победи без Эйтана', reward: { xpBonus: 50 }, criterion: { type: 'exclude_character', charId: 'paladin' } },
    ],
    enemies: [
      { name: 'Громила', x: 300, y: 120, width: 100, height: 100, color: 0xe74c3c,
        hp: 165, atk: 19, def: 9, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Громила 2', x: 450, y: 120, width: 100, height: 100, color: 0xc0392b,
        hp: 160, atk: 19, def: 9, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Колдун', x: 600, y: 120, width: 100, height: 100, color: 0x8e44ad,
        hp: 120, atk: 18, def: 5, cdSec: 1.9, characterClass: 'mage', attackType: 'magic',
        charKind: 'warlock',
        statusSkill: { type: 'burn', duration: 3.0, power: 8, cooldown: 4.2 },
        preview: {
          roleLabel: 'Опасный урон',
          summary: 'Поджигает текущую цель и быстро прожигает тонких героев.',
          focusHint: 'Либо добей быстро, либо сократи время под его кастом.',
        },
        aiCard: {
          rank: 'boss',
          tactics: ['Каждые 5с накладывает горение на текущую цель', 'Горение наносит 8 урона в течение 3с'],
          weaknesses: ['Низкая защита', 'Быстрый фокус до повторного заклинания'],
        } },
      { name: 'Лекарь', x: 375, y: 280, width: 100, height: 100, color: 0x9b59b6,
        hp: 90, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.4 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Возвращает здоровье всей передней линии, пока стоит в живых.',
          focusHint: 'Двух лекарей выгодно снимать как можно раньше.',
        } },
      { name: 'Лекарь 2', x: 525, y: 280, width: 100, height: 100, color: 0x8e44ad,
        hp: 90, atk: 6, def: 4, cdSec: 1.9, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.22, cooldown: 3.4 }, charKind: 'enemy_healer',
        preview: {
          roleLabel: 'Лечит',
          summary: 'Возвращает здоровье всей передней линии, пока стоит в живых.',
          focusHint: 'Двух лекарей выгодно снимать как можно раньше.',
        } },
    ],
    defeatHint: 'Используй Эйтана — он забирает весь урон на себя!',
    victoryHint: 'Это был первый бой, где ручной APM уже реально давит. Дальше ставка на хорошие скрипты только растёт.',
  },
  {
    id: 7,
    biome: 'swamp',
    xpReward: 260,
    essenceReward: 30,
    objectives: [
      { id: 'shaman_first', description: 'Убей Шамана первым', reward: { xpBonus: 50, essence: 12 }, criterion: { type: 'first_enemy_kill', enemyName: 'Шаман' } },
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 45, essence: 8 }, criterion: { type: 'no_ally_deaths' } },
    ],
    enemies: [
      { name: 'Болотник', x: 330, y: 145, width: 100, height: 100, color: 0x5d7c45,
        hp: 170, atk: 20, def: 10, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Болотник 2', x: 505, y: 150, width: 100, height: 100, color: 0x4f6b39,
        hp: 165, atk: 20, def: 9, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Шаман', x: 585, y: 305, width: 100, height: 100, color: 0x6b8f5f,
        hp: 120, atk: 16, def: 6, cdSec: 1.9, characterClass: 'support', attackType: 'magic', charKind: 'swamp_shaman',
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
          roleLabel: 'Усиливает',
          summary: 'Разгоняет всю стаю эффектом rallied и делает фронт заметно опаснее.',
          focusHint: 'Пока шаман жив, бой становится грязнее с каждым циклом баффа.',
        },
        aiCard: {
          rank: 'elite',
          tactics: ['Каждые 6с даёт союзникам rallied', 'После смерти бафф шамана с союзников спадает'],
          weaknesses: ['Фокусный урон по шаману', 'Быстрый вход в бой'],
        } },
    ],
    defeatHint: 'Шаман усиливает всю стаю. Забери его первым.',
    victoryHint: 'Воодушевлённые цели бьют сильнее. Фокус по саппортам становится критичен.',
  },
  {
    id: 8,
    biome: 'cave',
    xpReward: 320,
    essenceReward: 36,
    objectives: [
      { id: 'summoner_first', description: 'Убей Призывателя первым', reward: { xpBonus: 55, essence: 10 }, criterion: { type: 'first_enemy_kill', enemyName: 'Призыватель' } },
      { id: 'swift_win', description: 'Победи за 40 секунд', reward: { xpBonus: 50, essence: 8 }, criterion: { type: 'time_limit', seconds: 40 } },
    ],
    enemies: [
      { name: 'Камнеспин', x: 350, y: 130, width: 100, height: 100, color: 0x5e5b58,
        hp: 185, atk: 21, def: 12, cdSec: 1.6, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Призыватель', x: 565, y: 205, width: 100, height: 100, color: 0x7f6a57,
        hp: 145, atk: 18, def: 7, cdSec: 1.8, characterClass: 'mage', attackType: 'magic', charKind: 'cave_summoner',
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
        preview: {
          roleLabel: 'Призывает',
          summary: 'Пока жив, поднимает новых миньонов и забивает поле телами.',
          focusHint: 'Затяжка против призывателя почти всегда хуже мгновенного фокуса.',
        },
        aiCard: {
          rank: 'elite',
          tactics: ['Пока жив, подпирает фронт новыми миньонами', 'Если дать ему время, поле завалит телами'],
          weaknesses: ['Приоритетный фокус', 'Ускоренный бурст'],
        } },
    ],
    defeatHint: 'Не давай Призывателю разрастись.',
    victoryHint: 'Навыки с тегом summon теперь встречаются и у врагов.',
  },
  {
    id: 9,
    biome: 'volcano',
    xpReward: 380,
    essenceReward: 44,
    objectives: [
      { id: 'shield_break', description: 'Сними щит с Щитовика и добей его', reward: { xpBonus: 60, essence: 12 }, criterion: { type: 'first_enemy_kill', enemyName: 'Щитовик' } },
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 55, essence: 10 }, criterion: { type: 'no_ally_deaths' } },
    ],
    enemies: [
      { name: 'Бронебойщик', x: 315, y: 155, width: 100, height: 100, color: 0xd35400,
        hp: 170, atk: 26, def: 8, cdSec: 1.3, characterClass: 'warrior', attackType: 'melee', charKind: 'armor_breaker',
        preview: {
          roleLabel: 'Опасный урон',
          summary: 'Проламывает тонких героев быстрее всех в главе и наказывает за медленный старт.',
          focusHint: 'Если не можешь быстро снять Щитовика, держи Бронебойщика под коротким фокусом.',
        } },
      { name: 'Щитовик', x: 520, y: 170, width: 100, height: 100, color: 0xe67e22,
        hp: 210, atk: 18, def: 14, cdSec: 1.8, characterClass: 'warrior', attackType: 'melee', charKind: 'shield_bearer',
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
          roleLabel: 'Крепкий',
          summary: 'Открывает бой личным щитом и держит фронт, пока по нему не пробьют защиту.',
          focusHint: 'Сначала снять shield, потом вкладывать бурст.',
        },
        aiCard: {
          rank: 'elite',
          tactics: ['Открывает бой личным щитом', 'Пока щит держится, принимает удар за фронт'],
          weaknesses: ['Снять shield до бурста', 'Фокус по одной цели'],
        } },
    ],
    defeatHint: 'Щит нужно сначала сорвать, а уже потом вливать урон.',
    victoryHint: 'У врагов тоже есть окно уязвимости после снятия защиты.',
  },
  {
    id: 10,
    biome: 'fortress',
    xpReward: 460,
    essenceReward: 60,
    objectives: [
      { id: 'swift_win', description: 'Победи босса за 70 секунд', reward: { xpBonus: 70, essence: 15 }, criterion: { type: 'time_limit', seconds: 70 } },
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 70, essence: 15 }, criterion: { type: 'no_ally_deaths' } },
    ],
    enemies: [
      { name: 'Пламенный вестник', x: 315, y: 125, width: 100, height: 100, color: 0x9b2d30,
        hp: 220, atk: 24, def: 10, cdSec: 1.4, characterClass: 'warrior', attackType: 'melee', charKind: 'thug',
        startStatuses: [{ type: 'rallied', duration: 5 }] },
      { name: 'Маршал бездны', x: 530, y: 115, width: 110, height: 110, color: 0x4b3b6b,
        hp: 430, atk: 24, def: 14, cdSec: 1.8, characterClass: 'mage', attackType: 'magic', charKind: 'chapter2_boss',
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
          roleLabel: 'Фазовый босс',
          summary: 'Меняет стойку по HP: сначала жжёт, потом уходит в summon+shield, а в финале травит.',
          focusHint: 'Смотри на текущую фазу и меняй тип ответа по уязвимости босса.',
        },
        aiCard: {
          rank: 'boss',
          tactics: ['Меняет стойку по HP: burn → summon+shield → poison', 'В каждой фазе уязвим к своему типу контр-атаки'],
          weaknesses: ['Подстраивать фокус по фазе', 'Срывать щит до бурста'],
        } },
    ],
    defeatHint: 'Следи за фазой босса: дальний бой, ближний бой и магия нужны в разное время.',
    victoryHint: 'Глава 2 пройдена. Мастерская теперь реально нужна для подбора состава.',
  },
];

export interface LevelEnemyCard {
  name: string;
  roleLabel: string;
  summary: string;
  focusHint?: string;
  count: number;
  hp: number;
  atk: number;
  def: number;
  characterClass?: CharacterClass;
  attackType?: AttackType;
  rank?: 'elite' | 'boss';
  tactics: string[];
  weaknesses?: string[];
}

function normalizeEnemyPreviewName(name: string): string {
  return name.replace(/\s+×\d+$/, '').replace(/\s+\d+$/, '');
}

function getFallbackRoleLabel(enemy: EnemyConfig): string {
  if (enemy.characterClass === 'support') return 'Лечит';
  if (enemy.characterClass === 'mage') return 'Опасный урон';
  if (enemy.characterClass === 'warrior') return 'Крепкий фронт';
  return 'Угроза';
}

function buildEnemyCardFromConfig(enemy: EnemyConfig): LevelEnemyCard {
  const baseName = normalizeEnemyPreviewName(enemy.name);
  const tactics = enemy.aiCard?.tactics
    ? [...enemy.aiCard.tactics]
    : [enemy.preview?.summary ?? `${baseName} давит фронт.`];
  return {
    name: enemy.name,
    roleLabel: enemy.preview?.roleLabel ?? getFallbackRoleLabel(enemy),
    summary: enemy.preview?.summary ?? tactics[0],
    focusHint: enemy.preview?.focusHint,
    count: 1,
    hp: enemy.hp,
    atk: enemy.atk,
    def: enemy.def,
    characterClass: enemy.characterClass,
    attackType: enemy.attackType,
    rank: enemy.aiCard?.rank,
    tactics,
    weaknesses: enemy.aiCard?.weaknesses ? [...enemy.aiCard.weaknesses] : undefined,
  };
}

export function getLevelEnemyCards(levelId: number): LevelEnemyCard[] {
  const level = LEVELS.find(candidate => candidate.id === levelId);
  if (!level) return [];

  const cards = new Map<string, LevelEnemyCard>();
  for (const enemy of level.enemies) {
    if (!enemy.aiCard && !enemy.preview) continue;
    const key = normalizeEnemyPreviewName(enemy.name);
    const existing = cards.get(key);
    if (existing) {
      existing.count += 1;
      existing.name = `${key} ×${existing.count}`;
      continue;
    }

    const tactics = enemy.aiCard?.tactics ? [...enemy.aiCard.tactics] : [enemy.preview?.summary ?? `${key} давит фронт.`];
    cards.set(key, {
      name: key,
      roleLabel: enemy.preview?.roleLabel ?? getFallbackRoleLabel(enemy),
      summary: enemy.preview?.summary ?? tactics[0],
      focusHint: enemy.preview?.focusHint,
      count: 1,
      hp: enemy.hp,
      atk: enemy.atk,
      def: enemy.def,
      characterClass: enemy.characterClass,
      attackType: enemy.attackType,
      rank: enemy.aiCard?.rank,
      tactics,
      weaknesses: enemy.aiCard?.weaknesses ? [...enemy.aiCard.weaknesses] : undefined,
    });
  }

  return [...cards.values()];
}

export function getLevelEnemyCardByName(levelId: number, enemyName: string): LevelEnemyCard | null {
  const normalizedName = normalizeEnemyPreviewName(enemyName);
  const explicitCard = getLevelEnemyCards(levelId)
    .find(card => normalizeEnemyPreviewName(card.name) === normalizedName);
  if (explicitCard) return explicitCard;

  const enemy = LEVELS.find(candidate => candidate.id === levelId)?.enemies
    .find(candidate => normalizeEnemyPreviewName(candidate.name) === normalizedName);
  if (!enemy) return null;
  return {
    name: normalizedName,
    roleLabel: getFallbackRoleLabel(enemy),
    summary: `${normalizedName} давит фронт.`,
    count: 1,
    hp: enemy.hp,
    atk: enemy.atk,
    def: enemy.def,
    characterClass: enemy.characterClass,
    attackType: enemy.attackType,
    tactics: [`${normalizedName} давит фронт.`],
  };
}

export function getLevelEnemySummary(levelId: number): string {
  const level = LEVELS.find(candidate => candidate.id === levelId);
  if (!level) return '?';

  const counts = new Map<string, number>();
  for (const enemy of level.enemies) {
    const key = normalizeEnemyPreviewName(enemy.name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([name, count]) => count > 1 ? `${name} ×${count}` : name)
    .join(' + ');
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
}

class LevelManager {
  public currentLevel: number = 1;
  private _battleEnded: boolean = false;
  private runMode: 'story' | 'sandbox' | 'endless' = 'story';
  private startTime: number = 0;
  private primaryHeroId: string | null = null;
  private heroIds: string[] = [];
  private heroCharMap: Map<string, string> = new Map(); // entityId → charId
  private enemyCardByEntityId: Map<string, LevelEnemyCard> = new Map();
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
    this.pendingResultNotes = ['Бой завершён через skip-симуляцию без рендера.'];
    const simulation = battleSystem.simulateToEnd(3200, 320);
    if (simulation.outcome === 'timeout') {
      this.pendingResultNotes = [
        'Бой завершён через skip-симуляцию без рендера.',
        'Симуляция упёрлась в лимит и засчитала поражение по таймауту.',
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

  getEnemyCardByEntityId(entityId: string): LevelEnemyCard | null {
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
    return this.currentNodeName || (this.runMode === 'endless' ? 'Натиск' : `Уровень ${this.currentLevel}`);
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

  loadEndlessRun(selectedCharIds?: string[], displayName = 'Натиск', nodeId = 'endless1') {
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
    this.currentNodeName = displayName ?? `Уровень ${levelId}`;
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
      if (entity) this.enemyCardByEntityId.set(entity.id, buildEnemyCardFromConfig(cfg));
    });

    this.assignTargetsForWave(enemies);
    replayRecorder.registerParticipants(enemies.map(entity => ({
      entityId: entity.id,
      name: ecs.getComponent<NameComponent>(entity, 'name')?.name ?? entity.id,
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
        name: 'Громила', width: 100, height: 100, color: 0xe74c3c, hp: 120, atk: 14, def: 6, cdSec: 1.5,
        characterClass: 'warrior', attackType: 'melee', charKind: 'thug',
      },
      enemy_healer: {
        name: 'Лекарь', width: 100, height: 100, color: 0x9b59b6, hp: 80, atk: 5, def: 3, cdSec: 2.0,
        characterClass: 'support', attackType: 'magic', charKind: 'enemy_healer', heal: { value: 0.20, cooldown: 4.0 },
      },
      guard: {
        name: 'Страж', width: 100, height: 100, color: 0xc0392b, hp: 130, atk: 12, def: 8, cdSec: 1.8,
        characterClass: 'warrior', attackType: 'melee', charKind: 'guard',
        statusSkill: { type: 'stun', duration: 1.5, cooldown: 6.0 },
      },
      swamp_shaman: {
        name: 'Шаман', width: 100, height: 100, color: 0x6b8f5f, hp: 120, atk: 16, def: 6, cdSec: 1.9,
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
        name: 'Призыватель', width: 100, height: 100, color: 0x7f6a57, hp: 145, atk: 18, def: 7, cdSec: 1.8,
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
        name: 'Щитовик', width: 100, height: 100, color: 0xe67e22, hp: 210, atk: 18, def: 14, cdSec: 1.8,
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
        name: 'Бронебойщик', width: 100, height: 100, color: 0xd35400, hp: 170, atk: 26, def: 8, cdSec: 1.3,
        characterClass: 'warrior', attackType: 'melee', charKind: 'armor_breaker',
      },
      chapter2_boss: {
        name: 'Маршал натиска', width: 110, height: 110, color: 0x4b3b6b, hp: 360, atk: 22, def: 12, cdSec: 1.8,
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
          { id: 'precise_shot', name: 'Точный выстрел', icon: '🎯', cooldown: 8, currentCd: 0 },
          { id: 'volley',       name: 'Залп',           icon: '💥', cooldown: 12, currentCd: 0 },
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
    const timeSec = Math.round((performance.now() - this.startTime) / 1000);
    const def = LEVELS.find(l => l.id === levelId)!;

    if (this.sandboxMode) {
      if (this.sandboxAutoRestart) setTimeout(() => this.restartLevel(), 250);
      else this.showVictoryOverlay(levelId, timeSec, this.getPartyHpSummary(), 'Тестовый бой: прогресс не изменён.');
      return;
    }

    // Собираем HP всех героев для статистики
    const heroStats = this.getPartyHpSummary();
    const nodeType = this.currentNodeId ? worldMap.getNodeById(this.currentNodeId)?.type : undefined;
    const lootItems = this.shouldShowLootInCurrentRun()
      ? rollLootItems({
        nodeType,
        levelId,
        ownedItemIds: roster.getOwnedItemIds(),
        rosterClasses: CHARACTER_DEFS.map(charDef => charDef.characterClass),
      })
      : [];
    const lootResolution = resolvePostBattleLoot(lootItems);
    lootResolution.autoGrantedItems.forEach((item) => roster.addItem(item.id));

    // Прогрессия: XP, level-up, unlock — всё до показа оверлея победы
    const objectiveStates = combatStats.getStates();
    const objectiveBonus = combatStats.getEarnedXpBonus();
    const objectiveEssenceBonus = combatStats.getEarnedEssenceBonus();
    const growth = this.processVictoryProgression(
      levelId,
      def.xpReward + objectiveBonus,
      def.essenceReward + objectiveEssenceBonus,
    );

    if (levelId === AUTOMATION_UNLOCK_LEVEL_ID && !scriptEngine.isRunning()) {
      tooltipSystem.show(
        'first_win',
        'Победа! Теперь ты уже управлял несколькими героями руками. На экране подготовки откроется автоматизация.',
      );
    }

    const battleResultFlags = battleSystem.getBattleResultFlags();
    const celebrateFirstAutoWin = shouldCelebrateFirstAutoWin({
      automationUnlocked: roster.isAutomationUnlocked(),
      firstAutoWinShown: roster.hasSeenFirstAutoWin(),
    }, {
      runMode: this.runMode,
      levelId,
      wonWithoutInput: battleResultFlags.wonWithoutInput,
      scriptRunning: scriptEngine.isRunning(),
      skipped: this.currentBattleSkipped,
    });
    if (celebrateFirstAutoWin && roster.markFirstAutoWinShown()) {
      emitFirstAutoWin(levelId);
    }
    if (levelId === 4) {
      emitChapter1Complete();
    }

    replayRecorder.finishRecording({ resultLabel: 'Победа' });
    const completedObjectives = objectiveStates.filter(state => state.status === 'completed').length;
    const nextWorkshopAction = roster.getNextWorkshopActionable();
    const nextMainPathNode = this.currentNodeId
      ? worldMap.getSuggestedMainPathNode(this.currentNodeId)
      : worldMap.getSuggestedMainPathNode();
    const nextBattleDescription = nextMainPathNode
      ? `Следующий основной бой: «${nextMainPathNode.name}». Необязательные ветки можно оставить на потом.`
      : 'Новых обязательных апгрейдов нет: возвращайся на карту и выбирай доступный основной бой.';
    const pickedItem = await showPostBattleOverlay({
      outcome: 'victory',
      battleLabel: this.currentNodeName,
      elapsedSec: timeSec,
      partyHp: heroStats,
      primaryLabel: nextWorkshopAction ? 'В мастерскую' : 'К следующему бою',
      summaryLines: [
        ...this.consumePendingResultNotes(),
        `Задачи выполнены: ${completedObjectives}/${objectiveStates.length}`,
        ...narrativeManager.getEventLines(this.currentNodeId, 'after_win').map((line) => line.text),
        ...(def.victoryHint ? [def.victoryHint] : []),
      ],
      objectives: objectiveStates.map((state) => ({
        id: state.objective.id,
        description: state.objective.description,
        status: state.status,
        xpBonus: state.objective.reward.xpBonus ?? 0,
        essenceBonus: state.objective.reward.essence ?? 0,
      })),
      rewards: {
        xp: def.xpReward,
        xpBonus: objectiveBonus,
        essence: def.essenceReward,
        essenceBonus: objectiveEssenceBonus,
      },
      stats: combatStats.getEntityBattleStats(),
      grantedLootItems: lootResolution.autoGrantedItems,
      lootItems: lootResolution.choiceItems,
      growth,
      nextStep: nextWorkshopAction
        ? {
          label: 'Быстрый апгрейд готов',
          description: nextMainPathNode
            ? `${nextWorkshopAction.description} Затем возвращайся к бою «${nextMainPathNode.name}».`
            : nextWorkshopAction.description,
        }
        : {
          label: nextMainPathNode ? `Следующий бой: ${nextMainPathNode.name}` : 'Можно идти дальше',
          description: nextBattleDescription,
        },
      celebration: celebrateFirstAutoWin ? {
        title: 'Ты автоматизировал бой!',
        body: 'Пати победила по твоему скрипту, без единого ручного действия.',
      } : undefined,
      onPrimary: nextWorkshopAction
        ? async ({ lootChoice }) => {
          if (lootChoice) {
            roster.addItem(lootChoice);
          }
          await this.callbacks?.onOpenWorkshop?.({
            initialCharId: nextWorkshopAction.charId,
            initialSection: nextWorkshopAction.section,
          });
        }
        : undefined,
      replayAvailable: !!replayRecorder.getLastBattle(),
      onReplay: async () => {
        await showReplayScreen();
      },
    });
    if (pickedItem.lootChoice) {
      roster.addItem(pickedItem.lootChoice);
    }
    this.callbacks?.onNextLevel?.(levelId);
  }

  private processVictoryProgression(levelId: number, xpReward: number, essenceReward: number) {
    roster.addEssence(essenceReward);

    // Начисляем XP всем участникам боя
    const leveledUpIds: string[] = [];
    for (const entityId of this.heroIds) {
      const charId = this.heroCharMap.get(entityId);
      if (charId && roster.addXp(charId, xpReward)) {
        leveledUpIds.push(charId);
      }
    }

    // Показываем экраны level-up последовательно
    const levelUps: LevelUpArgs[] = [];
    for (const charId of leveledUpIds) {
      const result = roster.levelUp(charId);
      if (!result) continue;
      const charDef = roster.getDef(charId)!;
      levelUps.push({
        characterName: charDef.name,
        newLevel: result.newLevel,
        hpGain: Math.round(result.hpGain * 10) / 10,
        atkGain: Math.round(result.atkGain * 10) / 10,
        defGain: Math.round(result.defGain * 10) / 10,
      });
    }

    const automationUnlocked = levelId === AUTOMATION_UNLOCK_LEVEL_ID && roster.unlockAutomation();

    // Разблокировка новых персонажей
    const toUnlock = roster.getToUnlock(levelId);
    for (const charDef of toUnlock) {
      roster.unlock(charDef.id);
    }

    return {
      automationUnlocked,
      levelUps,
      unlockedChars: toUnlock,
    };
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
    if (this.sandboxMode) {
      if (this.sandboxAutoRestart) setTimeout(() => this.restartLevel(), 250);
      else this.showDefeatOverlay(this.currentLevel, 'Тестовый бой: прогресс не изменён.');
      return;
    }
    if (this.runMode === 'endless' && this.endlessRun) {
      const defeatTimeSec = Math.round((performance.now() - this.startTime) / 1000);
      replayRecorder.finishRecording({ resultLabel: `Натиск · поражение на волне ${this.endlessRun.wave}` });
      await showBattleStatsScreen({ elapsedSec: defeatTimeSec, stats: combatStats.getEntityBattleStats() });

      const topPerformer = combatStats.getEntityBattleStats()
        .sort((left, right) => right.damageDealt - left.damageDealt)[0];
      const recordResult = endlessModeManager.recordRun(
        this.currentSelectedCharIds,
        this.endlessRun.partyLabel,
        this.endlessRun.clearedWaves,
      );

      while (true) {
        const action = await showEndlessResultScreen({
          wavesCleared: this.endlessRun.clearedWaves,
          currentWave: this.endlessRun.wave,
          elapsedSec: defeatTimeSec,
          partyLabel: this.endlessRun.partyLabel,
          personalBestWave: recordResult.personalBestWave,
          partyBestWave: recordResult.partyBestWave,
          isNewPersonalBest: recordResult.isNewPersonalBest,
          isNewPartyBest: recordResult.isNewPartyBest,
          topPerformer: topPerformer ? { name: topPerformer.displayName, damage: topPerformer.damageDealt } : null,
        }, !!replayRecorder.getLastBattle());
        if (action === 'replay') {
          await showReplayScreen();
          continue;
        }
        this.callbacks?.onNextLevel?.(ENDLESS_LEVEL_ID);
        return;
      }
    }
    const defeatTimeSec = Math.round((performance.now() - this.startTime) / 1000);
    const def = LEVELS.find(l => l.id === this.currentLevel);
    replayRecorder.finishRecording({ resultLabel: 'Поражение' });
    await showPostBattleOverlay({
      outcome: 'defeat',
      battleLabel: this.currentNodeName,
      elapsedSec: defeatTimeSec,
      partyHp: this.getPartyHpSummary(),
      primaryLabel: 'Попробовать снова',
      summaryLines: [
        ...this.consumePendingResultNotes(),
        ...(def?.defeatHint ? [`Подсказка: ${def.defeatHint}`] : []),
        ...narrativeManager.getEventLines(this.currentNodeId, 'after_loss').map((line) => line.text),
      ],
      objectives: combatStats.getStates().map((state) => ({
        id: state.objective.id,
        description: state.objective.description,
        status: state.status,
        xpBonus: state.objective.reward.xpBonus ?? 0,
        essenceBonus: state.objective.reward.essence ?? 0,
      })),
      rewards: {
        xp: 0,
        xpBonus: 0,
        essence: 0,
        essenceBonus: 0,
      },
      stats: combatStats.getEntityBattleStats(),
      replayAvailable: !!replayRecorder.getLastBattle(),
      onReplay: async () => {
        await showReplayScreen();
      },
    });
    this.callbacks?.onRetry?.(this.currentLevel);
  }

  private consumePendingResultNotes(): string[] {
    const notes = [...this.pendingResultNotes];
    this.pendingResultNotes = [];
    return notes;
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

    titleEl.textContent = 'ПОБЕДА';
    titleEl.className = 'result-title victory';
    subtitleEl.textContent = `${this.currentNodeName}  ·  Время: ${timeSec}с  ·  HP: ${partyHp.current}/${partyHp.max}`;
    hintEl.textContent = victoryHint ?? '';
    hintEl.style.display = victoryHint ? 'block' : 'none';

    btnEl.textContent = 'На карту мира →';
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

    titleEl.textContent = 'ПОРАЖЕНИЕ';
    titleEl.className = 'result-title defeat';
    subtitleEl.textContent = this.currentNodeName;
    hintEl.textContent = hint ? `Подсказка: ${hint}` : '';
    hintEl.style.display = hint ? 'block' : 'none';

    btnEl.textContent = 'Попробовать снова';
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
      await showReplayScreen(replay);
      overlay.style.display = 'flex';
    };
  }

  private hideOverlay() {
    const overlay = document.getElementById('result-overlay');
    if (overlay) overlay.style.display = 'none';
  }
}

export const levelManager = new LevelManager();
