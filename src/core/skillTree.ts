import { archetype, forgedLook } from './forging';
import { StatusEffect } from './components';
import { is3D } from '../editionMode';
import { masteryEffect } from './artifacts';
import type { CharacterState } from './roster';
import { text, textf } from '../content/texts';

export interface SkillNodeBonus {
  hp?: number;
  atk?: number;
  def?: number;
  cd?: number; // negative = reduce cooldown
}

export interface SkillNodeCost {
  skillPoints: number;
}

export interface UnlockedSkillDef {
  id: string;
  name: string;
  icon: string;
  cooldown: number;
  description: string;
}

export interface SkillNode {
  id: string;
  name: string;
  description: string;
  tier: number; // legacy UI label; depth is the progression source of truth
  depth: number;
  cost: SkillNodeCost;
  prerequisiteId?: string;
  branch: string;
  bonus: SkillNodeBonus;
  grantsSkill?: UnlockedSkillDef;
  unlocksCondition?: string;
  unlocksAction?: string;
  appliesStatus?: StatusEffect;
}

export interface SkillBranch {
  id: string;
  name: string;
  nodes: SkillNode[]; // ordered by tier
}

export interface CharacterSkillTree {
  charId: string;
  branches: SkillBranch[];
}

export const BRANCH_ASCENSION_COSTS = [80, 120, 180] as const;
export const MAX_BRANCH_ASCENSION_STEPS = BRANCH_ASCENSION_COSTS.length;

export type BranchAscensionBlockReason =
  | 'capstone_locked'
  | 'insufficient_essence'
  | 'maxed';

export interface BranchAscensionStatus {
  charId: string;
  branchId: string;
  branchName: string;
  step: number;
  maxSteps: number;
  effectDescription: string;
  capstoneNodeId: string;
  capstoneUnlocked: boolean;
  nextCost: number | null;
  canPurchase: boolean;
  blockReason: BranchAscensionBlockReason | null;
}

type SkillNodeInput = Omit<SkillNode, 'depth' | 'cost' | 'prerequisiteId'> & {
  depth?: number;
  cost?: SkillNodeCost;
  prerequisiteId?: string;
};

interface SkillBranchInput {
  id: string;
  name: string;
  nodes: SkillNodeInput[];
}

interface CharacterSkillTreeInput {
  charId: string;
  branches: SkillBranchInput[];
}

export const SKILL_UNLOCK_KEYS = {
  archerMarkedCondition: 'condition:marked',
  archerShrapnelAction: 'action:shrapnel',
  archerPiercingShotAction: 'action:piercing_shot',
  archerEnemyHpBelow35Condition: 'condition:enemy_hp_below_35',
  archerEnemyHasNoMarkCondition: 'condition:enemy_has_no_mark',
  archerPinningShotAction: 'action:pinning_shot',
  zaraBurningEnemyCondition: 'condition:burning_enemy',
  zaraPoisonedEnemyCondition: 'condition:poisoned_enemy',
  zaraDecayBoltAction: 'action:decay_bolt',
  zaraAshBindAction: 'action:ash_bind',
  kaiosSelfHpBelow50Condition: 'condition:self_hp_below_50',
  kaiosFrenzyRoarAction: 'action:frenzy_roar',
  kaiosSelfRalliedCondition: 'condition:self_rallied',
  kaiosIronGutAction: 'action:iron_gut',
  kaiosSelfHasShieldCondition: 'condition:self_has_shield',
  grimEnemyWeakenedCondition: 'condition:enemy_weakened',
  grimWeakeningHexAction: 'action:weakening_hex',
  grimSummonAliveCondition: 'condition:summon_alive',
  grimBoneSpikesAction: 'action:bone_spikes',
  grimLifeLinkAction: 'action:life_link',
  grimLinkedAllyCondition: 'condition:linked_ally',
  healerShieldCondition: 'condition:shielded_ally',
  healerRegenerationCondition: 'condition:regeneration',
  paladinRalliedCondition: 'condition:rallied',
  paladinCoverAction: 'action:cover_ally',
} as const;

const CONDITION_UNLOCK_LABELS: Record<string, string> = {
  [SKILL_UNLOCK_KEYS.archerMarkedCondition]: text('skilltree.condition.marked'),
  [SKILL_UNLOCK_KEYS.archerEnemyHpBelow35Condition]: text('skilltree.condition.enemyHpBelow35'),
  [SKILL_UNLOCK_KEYS.archerEnemyHasNoMarkCondition]: text('skilltree.condition.enemyHasNoMark'),
  [SKILL_UNLOCK_KEYS.zaraBurningEnemyCondition]: text('skilltree.condition.burningEnemy'),
  [SKILL_UNLOCK_KEYS.zaraPoisonedEnemyCondition]: text('skilltree.condition.poisonedEnemy'),
  [SKILL_UNLOCK_KEYS.kaiosSelfHpBelow50Condition]: text('skilltree.condition.selfHpBelow50'),
  [SKILL_UNLOCK_KEYS.kaiosSelfRalliedCondition]: text('skilltree.condition.selfRallied'),
  [SKILL_UNLOCK_KEYS.kaiosSelfHasShieldCondition]: text('skilltree.condition.selfHasShield'),
  [SKILL_UNLOCK_KEYS.grimEnemyWeakenedCondition]: text('skilltree.condition.enemyWeakened'),
  [SKILL_UNLOCK_KEYS.grimSummonAliveCondition]: text('skilltree.condition.summonAlive'),
  [SKILL_UNLOCK_KEYS.grimLinkedAllyCondition]: text('skilltree.condition.linkedAlly'),
  [SKILL_UNLOCK_KEYS.healerShieldCondition]: text('skilltree.condition.shieldedAlly'),
  [SKILL_UNLOCK_KEYS.healerRegenerationCondition]: text('skilltree.condition.regeneration'),
  [SKILL_UNLOCK_KEYS.paladinRalliedCondition]: text('skilltree.condition.rallied'),
};

const STATUS_LABELS: Record<StatusEffect, string> = {
  stun: text('status.stun.label'),
  shield: text('status.shield.label'),
  burn: text('status.burn.label'),
  poison: text('status.poison.label'),
  marked: text('status.marked.label'),
  rallied: text('status.rallied.label'),
  regeneration: text('status.regeneration.label'),
  weakened: text('status.weakened.label'),
};

function withProgressionSchema(trees: CharacterSkillTreeInput[]): CharacterSkillTree[] {
  return trees.map(tree => ({
    ...tree,
    branches: tree.branches.map(branch => ({
      ...branch,
      nodes: branch.nodes.map((node, index) => ({
        ...node,
        depth: node.depth ?? node.tier ?? index + 1,
        cost: node.cost ?? { skillPoints: 1 },
        prerequisiteId: node.prerequisiteId ?? (index > 0 ? branch.nodes[index - 1]?.id : undefined),
      })),
    })),
  }));
}

const TREES: CharacterSkillTree[] = withProgressionSchema([
  {
    charId: 'archer',
    branches: [
      {
        id: 'accuracy', name: text('skilltree.branch.accuracy'),
        nodes: [
          { id: 'archer_accuracy_1', name: 'Острый глаз',         description: textf('stat.bonus.damage', { amount: 2 }),        tier: 1, branch: 'accuracy', bonus: { atk: 2 } },
          { id: 'archer_accuracy_2', name: 'Снайперский прицел',  description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'accuracy', bonus: { cd: -0.2 } },
          {
            id: 'archer_accuracy_3',
            name: 'Пронзающий выстрел',
            description: '★ Удар по текущей цели игнорирует часть защиты',
            tier: 3,
            branch: 'accuracy',
            bonus: {},
            grantsSkill: {
              id: 'piercing_shot',
              name: text('skill.piercing_shot.name'),
              icon: '🎯',
              cooldown: 8,
              description: text('skill.piercing_shot.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.archerPiercingShotAction,
          },
          {
            id: 'archer_accuracy_4',
            name: 'Прицел добивания',
            description: 'Позволяет добивать врагов, когда у них осталось меньше 35% здоровья.',
            tier: 4,
            branch: 'accuracy',
            bonus: { atk: 2 },
            unlocksCondition: SKILL_UNLOCK_KEYS.archerEnemyHpBelow35Condition,
          },
          {
            id: 'archer_accuracy_5',
            name: 'Глаз охотника',
            description: '«Пронзающий выстрел» восстанавливается на 2 с быстрее. Если у цели осталось 35% здоровья или меньше, урон вырастает со 135% до 165%.',
            tier: 5,
            branch: 'accuracy',
            bonus: {},
          },
        ],
      },
      {
        id: 'volley', name: text('skilltree.branch.volley'),
        nodes: [
          { id: 'archer_volley_1', name: 'Широкий залп',  description: textf('stat.bonus.damage', { amount: 2 }),        tier: 1, branch: 'volley', bonus: { atk: 2 } },
          {
            id: 'archer_volley_2',
            name: 'Осколки',
            description: '★ Открывает приём «Осколки»',
            tier: 2,
            branch: 'volley',
            bonus: {},
            grantsSkill: {
              id: 'shrapnel',
              name: text('skill.shrapnel.name'),
              icon: '🪓',
              cooldown: 10,
              description: text('skill.shrapnel.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.archerShrapnelAction,
          },
          {
            id: 'archer_volley_3',
            name: 'Пристрелка залпом',
            description: 'Открывает путь к быстрой перезарядке.',
            tier: 3,
            branch: 'volley',
            bonus: {},
            appliesStatus: 'marked',
          },
          { id: 'archer_volley_4', name: 'Быстрый перезаряд', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 4, branch: 'volley', bonus: { cd: -0.2 } },
          {
            id: 'archer_volley_5',
            name: 'Каскад осколков',
            description: 'Открывает возвышение ветки «Залп».',
            tier: 5,
            branch: 'volley',
            bonus: {},
          },
        ],
      },
      {
        id: 'shadow', name: text('skilltree.branch.shadow'),
        nodes: [
          { id: 'archer_shadow_1', name: 'Быстрые ноги', description: textf('stat.bonus.defense', { amount: 2 }),  tier: 1, branch: 'shadow', bonus: { def: 2 } },
          {
            id: 'archer_shadow_2',
            name: 'Отметить цель',
            description: '★ Открывает пометку цели и приём «Отметить цель»',
            tier: 2,
            branch: 'shadow',
            bonus: {},
            grantsSkill: {
              id: 'mark',
              name: text('skill.mark.name'),
              icon: '🏹',
              cooldown: 6,
              description: 'Весь отряд наносит помеченной цели на 15% больше урона в течение 6 с',
            },
            unlocksCondition: SKILL_UNLOCK_KEYS.archerMarkedCondition,
            appliesStatus: 'marked',
          },
          {
            id: 'archer_shadow_3',
            name: 'Смена позиции',
            description: 'Позволяет пропускать уже отмеченных врагов.',
            tier: 3,
            branch: 'shadow',
            bonus: { cd: -0.1 },
            unlocksCondition: SKILL_UNLOCK_KEYS.archerEnemyHasNoMarkCondition,
          },
          {
            id: 'archer_shadow_4',
            name: 'Прижать',
            description: '★ Коротко оглушает опасного врага',
            tier: 4,
            branch: 'shadow',
            bonus: {},
            grantsSkill: {
              id: 'pinning_shot',
              name: text('skill.pinning_shot.name'),
              icon: '📌',
              cooldown: 9,
              description: text('skill.pinning_shot.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.archerPinningShotAction,
            appliesStatus: 'stun',
          },
          {
            id: 'archer_shadow_5',
            name: 'Теневая охота',
            description: 'Открывает возвышение ветки «Тень».',
            tier: 5,
            branch: 'shadow',
            bonus: {},
          },
        ],
      },
    ],
  },
  {
    charId: 'healer',
    branches: [
      {
        id: 'light', name: text('skilltree.branch.light'),
        nodes: [
          { id: 'healer_light_1', name: 'Прилив сил',    description: textf('stat.bonus.damage', { amount: 2 }), tier: 1, branch: 'light', bonus: { atk: 2 } },
          {
            id: 'healer_light_2',
            name: 'Щит веры',
            description: '★ Открывает приём «Щит веры» и условие «союзник под щитом»',
            tier: 2,
            branch: 'light',
            bonus: {},
            grantsSkill: {
              id: 'faith_shield',
              name: text('skill.faith_shield.name'),
              icon: '✨',
              cooldown: 10,
              description: text('skill.faith_shield.desc'),
            },
            unlocksCondition: SKILL_UNLOCK_KEYS.healerShieldCondition,
            appliesStatus: 'shield',
          },
          { id: 'healer_light_3', name: 'Мягкий барьер', description: textf('stat.bonus.defense', { amount: 2 }), tier: 3, branch: 'light', bonus: { def: 2 } },
          { id: 'healer_light_4', name: 'Быстрая молитва', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 4, branch: 'light', bonus: { cd: -0.2 } },
          { id: 'healer_light_5', name: 'Светлый обет', description: textf('stat.bonus.health', { amount: 20 }), tier: 5, branch: 'light', bonus: { hp: 20 } },
        ],
      },
      {
        id: 'nature', name: text('skilltree.branch.nature'),
        nodes: [
          { id: 'healer_nature_1', name: 'Групповой настрой', description: textf('stat.bonus.health', { amount: 15 }), tier: 1, branch: 'nature', bonus: { hp: 15 } },
          {
            id: 'healer_nature_2',
            name: 'Регенерация',
            description: 'После «Лечения» союзник восстанавливает здоровье ещё 3 с.',
            tier: 2,
            branch: 'nature',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.healerRegenerationCondition,
            appliesStatus: 'regeneration',
          },
          { id: 'healer_nature_3', name: 'Длинное дыхание', description: textf('stat.bonus.health', { amount: 20 }), tier: 3, branch: 'nature', bonus: { hp: 20 } },
          { id: 'healer_nature_4', name: 'Спокойный ритм', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 4, branch: 'nature', bonus: { cd: -0.2 } },
          { id: 'healer_nature_5', name: 'Живой круг', description: textf('stat.bonus.defense', { amount: 2 }), tier: 5, branch: 'nature', bonus: { def: 2 } },
        ],
      },
      {
        id: 'dark', name: text('skilltree.branch.dark'),
        nodes: [
          { id: 'healer_dark_1', name: 'Тёмное касание', description: textf('stat.bonus.damage', { amount: 2 }),        tier: 1, branch: 'dark', bonus: { atk: 2 } },
          { id: 'healer_dark_2', name: 'Истощение',       description: textf('stat.bonus.attackRecovery', { amount: -0.3 }), tier: 2, branch: 'dark', bonus: { cd: -0.3 } },
          { id: 'healer_dark_3', name: 'Сдержанный вред', description: textf('stat.bonus.damage', { amount: 2 }), tier: 3, branch: 'dark', bonus: { atk: 2 } },
          { id: 'healer_dark_4', name: 'Тень между ударами', description: textf('stat.bonus.defense', { amount: 2 }), tier: 4, branch: 'dark', bonus: { def: 2 } },
          { id: 'healer_dark_5', name: 'Чёрная милость', description: textf('stat.bonus.health', { amount: 15 }), tier: 5, branch: 'dark', bonus: { hp: 15 } },
        ],
      },
    ],
  },
  {
    charId: 'paladin',
    branches: [
      {
        id: 'shield', name: text('skilltree.branch.shield'),
        nodes: [
          { id: 'paladin_shield_1', name: 'Железная шкура', description: textf('stat.bonus.defense', { amount: 5 }), tier: 1, branch: 'shield', bonus: { def: 5 } },
          { id: 'paladin_shield_2', name: 'Несокрушимый',   description: textf('stat.bonus.health', { amount: 40 }), tier: 2, branch: 'shield', bonus: { hp: 40 } },
          { id: 'paladin_shield_3', name: 'Стойка стены', description: textf('stat.bonus.defense', { amount: 3 }), tier: 3, branch: 'shield', bonus: { def: 3 } },
          { id: 'paladin_shield_4', name: 'Глухая оборона', description: textf('stat.bonus.health', { amount: 25 }), tier: 4, branch: 'shield', bonus: { hp: 25 } },
          { id: 'paladin_shield_5', name: 'Не сдвинуть', description: textf('stat.bonus.defense', { amount: 3 }), tier: 5, branch: 'shield', bonus: { def: 3 } },
        ],
      },
      {
        id: 'wrath', name: text('skilltree.branch.wrath'),
        nodes: [
          { id: 'paladin_wrath_1', name: 'Контрудар', description: textf('stat.bonus.damage', { amount: 2 }), tier: 1, branch: 'wrath', bonus: { atk: 2 } },
          { id: 'paladin_wrath_2', name: 'Отражение', description: textf('stat.bonus.damage', { amount: 3 }), tier: 2, branch: 'wrath', bonus: { atk: 3 } },
          { id: 'paladin_wrath_3', name: 'Слом строя', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 3, branch: 'wrath', bonus: { cd: -0.2 } },
          { id: 'paladin_wrath_4', name: 'Праведный натиск', description: textf('stat.bonus.damage', { amount: 3 }), tier: 4, branch: 'wrath', bonus: { atk: 3 } },
          { id: 'paladin_wrath_5', name: 'Судный шаг', description: textf('stat.bonus.health', { amount: 15 }), tier: 5, branch: 'wrath', bonus: { hp: 15 } },
        ],
      },
      {
        id: 'command', name: text('skilltree.branch.command'),
        nodes: [
          {
            id: 'paladin_command_1',
            name: 'Боевой клич',
            description: 'После «Провокации» союзники наносят на 10% больше урона в течение 6 с.',
            tier: 1,
            branch: 'command',
            bonus: { atk: 3 },
            unlocksCondition: SKILL_UNLOCK_KEYS.paladinRalliedCondition,
            appliesStatus: 'rallied',
          },
          { id: 'paladin_command_2', name: 'Вдохновение',  description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'command', bonus: { cd: -0.2 } },
          { id: 'paladin_command_3', name: 'Держать линию', description: textf('stat.bonus.defense', { amount: 2 }), tier: 3, branch: 'command', bonus: { def: 2 } },
          { id: 'paladin_command_4', name: 'Сигнал к атаке', description: textf('stat.bonus.damage', { amount: 2 }), tier: 4, branch: 'command', bonus: { atk: 2 } },
          { id: 'paladin_command_5', name: 'Военный порядок', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 5, branch: 'command', bonus: { cd: -0.2 } },
        ],
      },
      {
        id: 'guard', name: text('skilltree.branch.guard'),
        nodes: [
          {
            id: 'paladin_guard_1',
            name: 'Прикрыть',
            description: '★ Открывает приём «Прикрыть»',
            tier: 1,
            branch: 'guard',
            bonus: {},
            grantsSkill: {
              id: 'cover_ally',
              name: text('skill.cover_ally.name'),
              icon: '🛡️',
              cooldown: 9,
              description: text('skill.cover_ally.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.paladinCoverAction,
          },
          { id: 'paladin_guard_2', name: 'Жертвенность', description: textf('stat.bonus.health', { amount: 20 }), tier: 2, branch: 'guard', bonus: { hp: 20 } },
          { id: 'paladin_guard_3', name: 'Шаг навстречу', description: textf('stat.bonus.defense', { amount: 3 }), tier: 3, branch: 'guard', bonus: { def: 3 } },
          { id: 'paladin_guard_4', name: 'Цена долга', description: textf('stat.bonus.health', { amount: 25 }), tier: 4, branch: 'guard', bonus: { hp: 25 } },
          { id: 'paladin_guard_5', name: 'Последний заслон', description: textf('stat.bonus.defense', { amount: 2 }), tier: 5, branch: 'guard', bonus: { def: 2 } },
        ],
      },
    ],
  },
  {
    charId: 'zara',
    branches: [
      {
        id: 'embers', name: text('skilltree.branch.embers'),
        nodes: [
          { id: 'zara_embers_1', name: 'Искра', description: textf('stat.bonus.damage', { amount: 3 }), tier: 1, branch: 'embers', bonus: { atk: 3 } },
          {
            id: 'zara_embers_2',
            name: 'Огненный ливень',
            description: '★ Открывает массовый приём с горением',
            tier: 2,
            branch: 'embers',
            bonus: {},
            grantsSkill: {
              id: 'firestorm',
              name: text('skill.firestorm.name'),
              icon: '🔥',
              cooldown: 10,
              description: text('skill.firestorm.desc'),
            },
            appliesStatus: 'burn',
          },
          {
            id: 'zara_embers_3',
            name: 'Горящая цель',
            description: 'Позволяет направить удар на горящего врага.',
            tier: 3,
            branch: 'embers',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.zaraBurningEnemyCondition,
          },
          { id: 'zara_embers_4', name: 'Долгое пламя', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 4, branch: 'embers', bonus: { cd: -0.2 }, appliesStatus: 'burn' },
          {
            id: 'zara_embers_5',
            name: 'Пожар',
            description: '«Огненный ливень» наносит горящим врагам 95% урона вместо 70%.',
            tier: 5,
            branch: 'embers',
            bonus: {},
          },
        ],
      },
      {
        id: 'venom', name: text('skilltree.branch.venom'),
        nodes: [
          { id: 'zara_venom_1', name: 'Токсичный шлейф', description: textf('stat.bonus.health', { amount: 15 }), tier: 1, branch: 'venom', bonus: { hp: 15 } },
          { id: 'zara_venom_2', name: 'Терпкая магия', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'venom', bonus: { cd: -0.2 } },
          {
            id: 'zara_venom_3',
            name: 'Тленный болт',
            description: 'Тленный болт отравляет врага на 5 с',
            tier: 3,
            branch: 'venom',
            bonus: {},
            grantsSkill: {
              id: 'decay_bolt',
              name: text('skill.decay_bolt.name'),
              icon: '🧪',
              cooldown: 7,
              description: text('skill.decay_bolt.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.zaraDecayBoltAction,
            appliesStatus: 'poison',
          },
          {
            id: 'zara_venom_4',
            name: 'Тление',
            description: 'Позволяет выбрать отравленного врага.',
            tier: 4,
            branch: 'venom',
            bonus: { atk: 2 },
            unlocksCondition: SKILL_UNLOCK_KEYS.zaraPoisonedEnemyCondition,
          },
          {
            id: 'zara_venom_5',
            name: 'Нарастающий тлен',
            description: 'Открывает возвышение ветки «Яд».',
            tier: 5,
            branch: 'venom',
            bonus: {},
          },
        ],
      },
      {
        id: 'zara_control', name: text('skilltree.branch.zaraControl'),
        nodes: [
          { id: 'zara_control_1', name: 'Пепельный заслон', description: textf('stat.bonus.defense', { amount: 2 }), tier: 1, branch: 'zara_control', bonus: { def: 2 } },
          {
            id: 'zara_control_2',
            name: 'Пепельные путы',
            description: text('skilltree.ashBind.description'),
            tier: 2,
            branch: 'zara_control',
            bonus: {},
            grantsSkill: {
              id: 'ash_bind',
              name: text('skill.ash_bind.name'),
              icon: '🌋',
              cooldown: 9,
              description: text('skill.ash_bind.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.zaraAshBindAction,
            appliesStatus: 'stun',
          },
          { id: 'zara_control_3', name: 'Сорвать ритуал', description: textf('stat.bonus.health', { amount: 10 }), tier: 3, branch: 'zara_control', bonus: { hp: 10 } },
          { id: 'zara_control_4', name: 'Пепельный перенос', description: 'Открывает путь к «Воле пепла».', tier: 4, branch: 'zara_control', bonus: {} },
          { id: 'zara_control_5', name: 'Воля пепла', description: 'Открывает возвышение ветки «Контроль».', tier: 5, branch: 'zara_control', bonus: {} },
        ],
      },
    ],
  },
  {
    charId: 'kaios',
    branches: [
      {
        id: 'rage', name: text('skilltree.branch.rage'),
        nodes: [
          { id: 'kaios_rage_1', name: 'Рывок', description: textf('stat.bonus.damage', { amount: 4 }), tier: 1, branch: 'rage', bonus: { atk: 4 } },
          {
            id: 'kaios_rage_2',
            name: 'Кровавый разлом',
            description: 'Часть урона от удара восстанавливает здоровье бойца.',
            tier: 2,
            branch: 'rage',
            bonus: {},
            grantsSkill: {
              id: 'blood_cleave',
              name: text('skill.blood_cleave.name'),
              icon: '🩸',
              cooldown: 9,
              description: text('skill.blood_cleave.desc'),
            },
          },
          {
            id: 'kaios_rage_3',
            name: 'Берсерк',
            description: 'Позволяет задать приказ, когда у бойца меньше половины здоровья.',
            tier: 3,
            branch: 'rage',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.kaiosSelfHpBelow50Condition,
          },
          { id: 'kaios_rage_4', name: 'Ярость дороже защиты', description: textf('stat.bonus.damage', { amount: 3 }), tier: 4, branch: 'rage', bonus: { atk: 3 } },
          {
            id: 'kaios_rage_5',
            name: 'Красная черта',
            description: '«Кровавый разлом» восстанавливается за 7 с вместо 9 с.',
            tier: 5,
            branch: 'rage',
            bonus: {},
          },
        ],
      },
      {
        id: 'feral', name: text('skilltree.branch.feral'),
        nodes: [
          { id: 'kaios_feral_1', name: 'Срыв тормозов', description: textf('stat.bonus.health', { amount: 20 }), tier: 1, branch: 'feral', bonus: { hp: 20 } },
          { id: 'kaios_feral_2', name: 'Шрам к шраму', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'feral', bonus: { cd: -0.2 } },
          {
            id: 'kaios_feral_3',
            name: 'Рёв ярости',
            description: 'Рёв ярости усиливает удары бойца.',
            tier: 3,
            branch: 'feral',
            bonus: {},
            grantsSkill: {
              id: 'frenzy_roar',
              name: text('skill.frenzy_roar.name'),
              icon: '🪓',
              cooldown: 8,
              description: text('skill.frenzy_roar.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.kaiosFrenzyRoarAction,
            appliesStatus: 'rallied',
          },
          {
            id: 'kaios_feral_4',
            name: 'Срыв тормозов',
            description: 'Позволяет приберечь удар до воодушевления.',
            tier: 4,
            branch: 'feral',
            bonus: { atk: 2 },
            unlocksCondition: SKILL_UNLOCK_KEYS.kaiosSelfRalliedCondition,
          },
          { id: 'kaios_feral_5', name: 'Дикая серия', description: 'Открывает возвышение ветки «Берсерк».', tier: 5, branch: 'feral', bonus: {} },
        ],
      },
      {
        id: 'kaios_stalwart', name: text('skilltree.branch.kaiosStalwart'),
        nodes: [
          { id: 'kaios_stalwart_1', name: 'Стальная стойка', description: textf('stat.bonus.defense', { amount: 4 }), tier: 1, branch: 'kaios_stalwart', bonus: { def: 4 } },
          { id: 'kaios_stalwart_2', name: 'Тяжёлая кровь', description: textf('stat.bonus.health', { amount: 25 }), tier: 2, branch: 'kaios_stalwart', bonus: { hp: 25 } },
          {
            id: 'kaios_stalwart_3',
            name: 'Железная выдержка',
            description: 'Боец получает щит на 8 с.',
            tier: 3,
            branch: 'kaios_stalwart',
            bonus: {},
            grantsSkill: {
              id: 'iron_gut',
              name: text('skill.iron_gut.name'),
              icon: '🛡️',
              cooldown: 10,
              description: text('skill.iron_gut.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.kaiosIronGutAction,
            appliesStatus: 'shield',
          },
          {
            id: 'kaios_stalwart_4',
            name: 'Держать строй',
            description: 'Позволяет действовать, пока бойца защищает щит.',
            tier: 4,
            branch: 'kaios_stalwart',
            bonus: { def: 3 },
            unlocksCondition: SKILL_UNLOCK_KEYS.kaiosSelfHasShieldCondition,
          },
          { id: 'kaios_stalwart_5', name: 'Несломленный', description: 'Открывает возвышение ветки «Стойкость».', tier: 5, branch: 'kaios_stalwart', bonus: {} },
        ],
      },
    ],
  },
  {
    charId: 'grim',
    branches: [
      {
        id: 'grave', name: text('skilltree.branch.grave'),
        nodes: [
          { id: 'grim_grave_1', name: 'Праховой доспех', description: textf('stat.bonus.defense', { amount: 4 }), tier: 1, branch: 'grave', bonus: { def: 4 } },
          {
            id: 'grim_grave_2',
            name: 'Печать упадка',
            description: '★ Открывает ослабляющий сглаз',
            tier: 2,
            branch: 'grave',
            bonus: {},
            grantsSkill: {
              id: 'weakening_hex',
              name: text('skill.weakening_hex.name'),
              icon: '☠️',
              cooldown: 8,
              description: text('skill.weakening_hex.desc'),
            },
            appliesStatus: 'weakened',
          },
          {
            id: 'grim_grave_3',
            name: 'Цель под порчей',
            description: 'Позволяет направить удар на ослабленного врага.',
            tier: 3,
            branch: 'grave',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.grimEnemyWeakenedCondition,
            unlocksAction: SKILL_UNLOCK_KEYS.grimWeakeningHexAction,
          },
          { id: 'grim_grave_4', name: 'Долгая печать', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 4, branch: 'grave', bonus: { cd: -0.2 } },
          { id: 'grim_grave_5', name: 'Могильный приговор', description: 'Открывает возвышение ветки «Могильник».', tier: 5, branch: 'grave', bonus: {} },
        ],
      },
      {
        id: 'bone', name: text('skilltree.branch.bone'),
        nodes: [
          { id: 'grim_bone_1', name: 'Жуткий хор', description: textf('stat.bonus.damage', { amount: 2 }), tier: 1, branch: 'bone', bonus: { atk: 2 } },
          { id: 'grim_bone_2', name: 'Стойкий слуга', description: textf('stat.bonus.health', { amount: 25 }), tier: 2, branch: 'bone', bonus: { hp: 25 } },
          {
            id: 'grim_bone_3',
            name: 'Костяной дозор',
            description: 'Позволяет отдать приказ, пока Костяной страж жив.',
            tier: 3,
            branch: 'bone',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.grimSummonAliveCondition,
          },
          {
            id: 'grim_bone_4',
            name: 'Костяные шипы',
            description: 'Костяные шипы бьют по выбранной цели.',
            tier: 4,
            branch: 'bone',
            bonus: {},
            grantsSkill: {
              id: 'bone_spikes',
              name: text('skill.bone_spikes.name'),
              icon: '🦴',
              cooldown: 8,
              description: text('skill.bone_spikes.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.grimBoneSpikesAction,
          },
          { id: 'grim_bone_5', name: 'Панцирь стража', description: 'Открывает возвышение ветки «Кости».', tier: 5, branch: 'bone', bonus: {} },
        ],
      },
      {
        id: 'grim_bond', name: text('skilltree.branch.grimBond'),
        nodes: [
          { id: 'grim_bond_1', name: 'Праховая нить', description: textf('stat.bonus.health', { amount: 15 }), tier: 1, branch: 'grim_bond', bonus: { hp: 15 } },
          {
            id: 'grim_bond_2',
            name: 'Нить жизни',
            description: 'Защищает раненого союзника щитом на 10 с.',
            tier: 2,
            branch: 'grim_bond',
            bonus: {},
            grantsSkill: {
              id: 'life_link',
              name: text('skill.life_link.name'),
              icon: '🔗',
              cooldown: 11,
              description: text('skill.life_link.desc'),
            },
            unlocksAction: SKILL_UNLOCK_KEYS.grimLifeLinkAction,
          },
          {
            id: 'grim_bond_3',
            name: 'Связанный союзник',
            description: 'Позволяет выбрать союзника под защитой «Нити жизни».',
            tier: 3,
            branch: 'grim_bond',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.grimLinkedAllyCondition,
            appliesStatus: 'shield',
          },
          { id: 'grim_bond_4', name: 'Узел связи', description: textf('stat.bonus.defense', { amount: 3 }), tier: 4, branch: 'grim_bond', bonus: { def: 3 } },
          { id: 'grim_bond_5', name: 'Клятва праха', description: 'Открывает возвышение ветки «Связь».', tier: 5, branch: 'grim_bond', bonus: {} },
        ],
      },
    ],
  },
]);

const NODE_MAP = new Map<string, SkillNode>(
  TREES.flatMap(t => t.branches.flatMap(b => b.nodes)).map(n => [n.id, n])
);

const BRANCH_ASCENSION_EFFECTS: Record<string, Record<string, string>> = {
  archer: {
    accuracy: '+2% урона по раненым целям за шаг',
    volley: '+2% урона разлёта за шаг',
    shadow: '+0,5 с к длительности метки за шаг',
  },
  healer: {
    light: '+2% прочности щитов за шаг',
    nature: '+1 к восстановлению здоровья за шаг',
    dark: '+2% лечения от вытягивания жизни за шаг',
  },
  paladin: {
    shield: '+2% смягчения провокации за шаг',
    wrath: '+2% урона Возмездия за шаг',
    command: '+0,5 с воодушевления за шаг',
    guard: '+2% смягчения прикрытия за шаг',
  },
  zara: {
    embers: '+2% урона огня и горения за шаг',
    venom: '+1 к урону от яда за шаг',
    zara_control: '+0,25 с оглушения обычных врагов за шаг',
  },
  kaios: {
    rage: '+2% урона при низком здоровье за шаг',
    feral: '+1% скорости атаки под воодушевлением за шаг',
    kaios_stalwart: '+2% прочности личного щита за шаг',
  },
  grim: {
    grave: '+2% урона по ослабленным целям за шаг',
    bone: '+2% здоровья призыва за шаг',
    grim_bond: '+2% лимита перенаправленного урона за шаг',
  },
};

let characterStateProvider: ((charId: string) => CharacterState | undefined) | null = null;

export function setSkillTreeStateProvider(provider: (charId: string) => CharacterState | undefined): void {
  characterStateProvider = provider;
}

export interface NormalizedUnlockedNodes {
  unlockedNodes: string[];
  orphanedUnlockedNodes: string[];
}

export function getTree(charId: string): CharacterSkillTree | undefined {
  const model = archetype(charId);
  const tree = TREES.find(t => t.charId === model);
  return tree && model !== charId ? { ...tree, charId } : tree;
}

export function getNode(nodeId: string): SkillNode | undefined {
  return NODE_MAP.get(nodeId);
}

export function getBranchAscensionCost(currentStep: number): number | null {
  if (!Number.isInteger(currentStep) || currentStep < 0) return BRANCH_ASCENSION_COSTS[0];
  return BRANCH_ASCENSION_COSTS[currentStep] ?? null;
}

function normalizeAscensionStep(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_BRANCH_ASCENSION_STEPS, Math.floor(value)));
}

export function normalizeBranchAscension(charId: string, branchAscension: unknown): Record<string, number> {
  if (!branchAscension || typeof branchAscension !== 'object' || Array.isArray(branchAscension)) {
    return {};
  }

  const tree = getTree(charId);
  if (!tree) return {};

  const knownBranches = new Set(tree.branches.map(branch => branch.id));
  const normalized: Record<string, number> = {};
  for (const [branchId, value] of Object.entries(branchAscension)) {
    if (!knownBranches.has(branchId)) continue;
    const step = normalizeAscensionStep(value);
    if (step > 0) normalized[branchId] = step;
  }
  return normalized;
}

export function getBranchCapstoneNode(charId: string, branchId: string): SkillNode | null {
  const branch = getTree(charId)?.branches.find(candidate => candidate.id === branchId);
  if (!branch) return null;
  return branch.nodes.reduce<SkillNode | null>((capstone, node) => {
    if (!capstone || node.depth > capstone.depth) return node;
    return capstone;
  }, null);
}

export function getBranchAscensionStatus(
  charState: CharacterState,
  branchId: string,
  essence: number,
): BranchAscensionStatus | null {
  const tree = getTree(charState.id);
  const branch = tree?.branches.find(candidate => candidate.id === branchId);
  const effectDescription = BRANCH_ASCENSION_EFFECTS[archetype(charState.id)]?.[branchId];
  const capstone = getBranchCapstoneNode(charState.id, branchId);
  if (!tree || !branch || !effectDescription || !capstone) return null;

  const normalizedSteps = normalizeBranchAscension(charState.id, charState.branchAscension);
  const step = normalizedSteps[branchId] ?? 0;
  const nextCost = getBranchAscensionCost(step);
  const capstoneUnlocked = capstone.depth >= 5 && charState.unlockedNodes.includes(capstone.id);
  const isMaxed = step >= MAX_BRANCH_ASCENSION_STEPS || nextCost === null;
  const canPurchase = capstoneUnlocked && !isMaxed && essence >= (nextCost ?? Infinity);
  const blockReason: BranchAscensionBlockReason | null = canPurchase
    ? null
    : !capstoneUnlocked
      ? 'capstone_locked'
      : isMaxed
        ? 'maxed'
        : 'insufficient_essence';

  return {
    charId: charState.id,
    branchId,
    branchName: branch.name,
    step,
    maxSteps: MAX_BRANCH_ASCENSION_STEPS,
    effectDescription: is3D ? masteryEffect(branchId) : effectDescription,
    capstoneNodeId: capstone.id,
    capstoneUnlocked,
    nextCost,
    canPurchase,
    blockReason,
  };
}

export function getSkillNodeBonusLines(bonus: SkillNodeBonus): string[] {
  const lines: string[] = [];
  if (bonus.hp) lines.push(textf('stat.bonus.health', { amount: bonus.hp }));
  if (bonus.atk) lines.push(textf('stat.bonus.damage', { amount: bonus.atk }));
  if (bonus.def) lines.push(textf('stat.bonus.defense', { amount: bonus.def }));
  if (bonus.cd) lines.push(textf('stat.bonus.attackRecovery', { amount: bonus.cd }));
  return lines;
}

export function getStatusLabel(status: StatusEffect): string {
  return STATUS_LABELS[status];
}

export function getUnlockConditionLabel(key: string): string {
  return CONDITION_UNLOCK_LABELS[key] ?? key;
}

export function describeSkillNode(node: SkillNode): string[] {
  const lines: string[] = [];
  const seen = new Set<string>();
  const pushLine = (line: string | null | undefined) => {
    const normalized = line?.trim();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    lines.push(normalized);
  };

  pushLine(node.description);
  getSkillNodeBonusLines(node.bonus).forEach(pushLine);

  if (node.grantsSkill) {
    pushLine(`${node.grantsSkill.icon} ${node.grantsSkill.name}: ${node.grantsSkill.description}`);
  }

  if (node.unlocksCondition) {
    pushLine(`Новое условие — ${getUnlockConditionLabel(node.unlocksCondition)}`);
  }

  if (node.unlocksAction) {
    const actionName = node.grantsSkill?.name ??
      (node.unlocksAction === SKILL_UNLOCK_KEYS.grimWeakeningHexAction ? text('skill.weakening_hex.name') : null);
    if (actionName) pushLine(`Новый приказ — применить «${actionName}»`);
  }

  if (node.appliesStatus && !node.grantsSkill && !node.unlocksCondition) {
    pushLine(`Эффект — ${getStatusLabel(node.appliesStatus)}`);
  }

  return lines;
}

function getState(charId: string): CharacterState | undefined {
  return characterStateProvider?.(charId);
}

export function canUnlock(charState: CharacterState, nodeId: string): boolean {
  if (charState.unlockedNodes.includes(nodeId)) return false;

  const node = NODE_MAP.get(nodeId);
  if (!node) return false;
  if (charState.skillPoints < node.cost.skillPoints) return false;

  if (!node.prerequisiteId) return true;

  const tree = getTree(charState.id);
  if (!tree) return false;
  const branch = tree.branches.find(b => b.id === node.branch);
  if (!branch) return false;
  return branch.nodes.some(candidate => candidate.id === node.prerequisiteId) &&
    charState.unlockedNodes.includes(node.prerequisiteId);
}

function nodeMatchesUnlockKey(node: SkillNode, key: string): boolean {
  return node.unlocksCondition === key ||
    node.unlocksAction === key ||
    node.grantsSkill?.id === key;
}

export function isUnlocked(charId: string, key: string): boolean {
  const state = getState(charId);
  if (!state) return false;
  return state.unlockedNodes
    .map(nodeId => NODE_MAP.get(nodeId))
    .some((node): node is SkillNode => !!node && nodeMatchesUnlockKey(node, key));
}

export function isNodeUnlocked(charId: string, nodeId: string): boolean {
  return getState(charId)?.unlockedNodes.includes(nodeId) ?? false;
}

export function getUnlockedSkills(charId: string): UnlockedSkillDef[] {
  const state = getState(charId);
  if (!state) return [];
  const skills = getCharacterUnlockedSkillsFromNodes(archetype(charId), state.unlockedNodes);
  if (forgedLook(charId)?.heart === 'tungsten' && !skills.some(s => s.id === 'firestorm')) {
    skills.push({id:'firestorm',name:'Огненная буря',icon:'✦',cooldown:10,description:'Поражает огнём группу врагов.'});
  }
  return skills;
}

export function getCharacterUnlockedSkillsFromNodes(
  charId: string,
  unlockedNodes: string[],
): UnlockedSkillDef[] {
  const unlockedNodeSet = new Set(unlockedNodes);
  return unlockedNodes
    .map(nodeId => {
      const skill = NODE_MAP.get(nodeId)?.grantsSkill;
      if (!skill) return null;
      if (charId === 'archer' && skill.id === 'piercing_shot' && unlockedNodeSet.has('archer_accuracy_5')) {
        return {
          ...skill,
          cooldown: Math.max(1, skill.cooldown - 2),
          description: text('skill.piercing_shot.capstoneDesc'),
        };
      }
      if (charId === 'zara' && skill.id === 'firestorm' && unlockedNodeSet.has('zara_embers_5')) {
        return {
          ...skill,
          description: text('skill.firestorm.capstoneDesc'),
        };
      }
      if (charId === 'kaios' && skill.id === 'blood_cleave' && unlockedNodeSet.has('kaios_rage_5')) {
        return {
          ...skill,
          cooldown: Math.max(1, skill.cooldown - 2),
          description: text('skill.blood_cleave.capstoneDesc'),
        };
      }
      return skill;
    })
    .filter((skill): skill is UnlockedSkillDef => !!skill);
}

export function normalizeUnlockedNodes(charId: string, unlockedNodes: unknown): NormalizedUnlockedNodes {
  if (!Array.isArray(unlockedNodes)) {
    return { unlockedNodes: [], orphanedUnlockedNodes: [] };
  }

  const tree = getTree(charId);
  const knownForChar = new Set(tree?.branches.flatMap(branch => branch.nodes.map(node => node.id)) ?? []);
  const normalized: string[] = [];
  const orphaned: string[] = [];
  const seen = new Set<string>();
  for (const nodeId of unlockedNodes) {
    if (typeof nodeId !== 'string' || seen.has(nodeId)) continue;
    seen.add(nodeId);
    if (knownForChar.has(nodeId)) normalized.push(nodeId);
    else orphaned.push(nodeId);
  }

  return { unlockedNodes: normalized, orphanedUnlockedNodes: orphaned };
}

export function getUnlockHint(charId: string, key: string): string | null {
  const tree = getTree(charId);
  if (!tree) return null;

  for (const branch of tree.branches) {
    for (const node of branch.nodes) {
      if (!nodeMatchesUnlockKey(node, key)) continue;
      return `Разблокируется: ${branch.name} ур.${node.tier}`;
    }
  }

  return null;
}

export function applyNodeBonus(charState: CharacterState, nodeId: string): void {
  const node = NODE_MAP.get(nodeId);
  if (!node) return;
  if (node.bonus.hp)  charState.maxHp += node.bonus.hp;
  if (node.bonus.atk) charState.atk   += node.bonus.atk;
  if (node.bonus.def) charState.def   += node.bonus.def;
  if (node.bonus.cd)  charState.cd     = Math.max(0.4, charState.cd + node.bonus.cd);
}
