import { StatusEffect } from './components';
import { CharacterState, roster } from './roster';

export interface SkillNodeBonus {
  hp?: number;
  atk?: number;
  def?: number;
  cd?: number; // negative = reduce cooldown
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
  tier: number; // 1 or 2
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

export const SKILL_UNLOCK_KEYS = {
  archerMarkedCondition: 'condition:marked',
  archerShrapnelAction: 'action:shrapnel',
  healerShieldCondition: 'condition:shielded_ally',
  healerRegenerationCondition: 'condition:regeneration',
  paladinRalliedCondition: 'condition:rallied',
  paladinCoverAction: 'action:cover_ally',
} as const;

const CONDITION_UNLOCK_LABELS: Record<string, string> = {
  [SKILL_UNLOCK_KEYS.archerMarkedCondition]: 'цель помечена',
  [SKILL_UNLOCK_KEYS.healerShieldCondition]: 'союзник под щитом',
  [SKILL_UNLOCK_KEYS.healerRegenerationCondition]: 'союзник с регенерацией',
  [SKILL_UNLOCK_KEYS.paladinRalliedCondition]: 'союзник воодушевлён',
};

const STATUS_LABELS: Record<StatusEffect, string> = {
  stun: 'Оглушение',
  shield: 'Щит',
  burn: 'Горение',
  poison: 'Яд',
  marked: 'Пометка',
  rallied: 'Воодушевление',
  regeneration: 'Регенерация',
  weakened: 'Ослабление',
};

const TREES: CharacterSkillTree[] = [
  {
    charId: 'archer',
    branches: [
      {
        id: 'accuracy', name: 'Точность',
        nodes: [
          { id: 'archer_accuracy_1', name: 'Острый глаз',         description: '+2 ATK',        tier: 1, branch: 'accuracy', bonus: { atk: 2 } },
          { id: 'archer_accuracy_2', name: 'Снайперский прицел',  description: '−0.2с КД атаки', tier: 2, branch: 'accuracy', bonus: { cd: -0.2 } },
        ],
      },
      {
        id: 'volley', name: 'Залп',
        nodes: [
          { id: 'archer_volley_1', name: 'Широкий залп',  description: '+2 ATK',        tier: 1, branch: 'volley', bonus: { atk: 2 } },
          {
            id: 'archer_volley_2',
            name: 'Осколки',
            description: '★ Открывает скилл «Осколки»',
            tier: 2,
            branch: 'volley',
            bonus: {},
            grantsSkill: {
              id: 'shrapnel',
              name: 'Осколки',
              icon: '🪓',
              cooldown: 10,
              description: '120% ATK по врагу с максимальной DEF',
            },
            unlocksAction: SKILL_UNLOCK_KEYS.archerShrapnelAction,
          },
        ],
      },
      {
        id: 'shadow', name: 'Тень',
        nodes: [
          { id: 'archer_shadow_1', name: 'Быстрые ноги', description: '+2 DEF',  tier: 1, branch: 'shadow', bonus: { def: 2 } },
          {
            id: 'archer_shadow_2',
            name: 'Отметить цель',
            description: '★ Открывает пометку цели и скилл «Отметить цель»',
            tier: 2,
            branch: 'shadow',
            bonus: {},
            grantsSkill: {
              id: 'mark',
              name: 'Отметить цель',
              icon: '🏹',
              cooldown: 6,
              description: 'Помечает цель на 6с: союзники наносят +15% урона',
            },
            unlocksCondition: SKILL_UNLOCK_KEYS.archerMarkedCondition,
            appliesStatus: 'marked',
          },
        ],
      },
    ],
  },
  {
    charId: 'healer',
    branches: [
      {
        id: 'light', name: 'Свет',
        nodes: [
          { id: 'healer_light_1', name: 'Прилив сил',    description: '+2 ATK', tier: 1, branch: 'light', bonus: { atk: 2 } },
          {
            id: 'healer_light_2',
            name: 'Щит веры',
            description: '★ Открывает скилл «Щит веры» и условие «союзник под щитом»',
            tier: 2,
            branch: 'light',
            bonus: {},
            grantsSkill: {
              id: 'faith_shield',
              name: 'Щит веры',
              icon: '✨',
              cooldown: 10,
              description: 'Даёт союзнику щит, поглощающий следующий удар',
            },
            unlocksCondition: SKILL_UNLOCK_KEYS.healerShieldCondition,
            appliesStatus: 'shield',
          },
        ],
      },
      {
        id: 'nature', name: 'Природа',
        nodes: [
          { id: 'healer_nature_1', name: 'Групповой настрой', description: '+15 HP', tier: 1, branch: 'nature', bonus: { hp: 15 } },
          {
            id: 'healer_nature_2',
            name: 'Регенерация',
            description: '★ Лечение накладывает регенерацию',
            tier: 2,
            branch: 'nature',
            bonus: {},
            unlocksCondition: SKILL_UNLOCK_KEYS.healerRegenerationCondition,
            appliesStatus: 'regeneration',
          },
        ],
      },
      {
        id: 'dark', name: 'Тьма',
        nodes: [
          { id: 'healer_dark_1', name: 'Тёмное касание', description: '+2 ATK',        tier: 1, branch: 'dark', bonus: { atk: 2 } },
          { id: 'healer_dark_2', name: 'Истощение',       description: '−0.3с КД атаки', tier: 2, branch: 'dark', bonus: { cd: -0.3 } },
        ],
      },
    ],
  },
  {
    charId: 'paladin',
    branches: [
      {
        id: 'shield', name: 'Защита',
        nodes: [
          { id: 'paladin_shield_1', name: 'Железная шкура', description: '+5 DEF', tier: 1, branch: 'shield', bonus: { def: 5 } },
          { id: 'paladin_shield_2', name: 'Несокрушимый',   description: '+40 HP', tier: 2, branch: 'shield', bonus: { hp: 40 } },
        ],
      },
      {
        id: 'wrath', name: 'Кара',
        nodes: [
          { id: 'paladin_wrath_1', name: 'Контрудар', description: '+2 ATK', tier: 1, branch: 'wrath', bonus: { atk: 2 } },
          { id: 'paladin_wrath_2', name: 'Отражение', description: '+3 ATK', tier: 2, branch: 'wrath', bonus: { atk: 3 } },
        ],
      },
      {
        id: 'command', name: 'Командование',
        nodes: [
          {
            id: 'paladin_command_1',
            name: 'Боевой клич',
            description: '★ Провокация даёт воодушевление союзникам',
            tier: 1,
            branch: 'command',
            bonus: { atk: 3 },
            unlocksCondition: SKILL_UNLOCK_KEYS.paladinRalliedCondition,
            appliesStatus: 'rallied',
          },
          { id: 'paladin_command_2', name: 'Вдохновение',  description: '−0.2с КД атаки', tier: 2, branch: 'command', bonus: { cd: -0.2 } },
        ],
      },
      {
        id: 'guard', name: 'Страж',
        nodes: [
          {
            id: 'paladin_guard_1',
            name: 'Прикрыть',
            description: '★ Открывает скилл «Прикрыть»',
            tier: 1,
            branch: 'guard',
            bonus: {},
            grantsSkill: {
              id: 'cover_ally',
              name: 'Прикрыть',
              icon: '🛡️',
              cooldown: 9,
              description: 'Перехватывает следующий удар по самому слабому союзнику',
            },
            unlocksAction: SKILL_UNLOCK_KEYS.paladinCoverAction,
          },
          { id: 'paladin_guard_2', name: 'Жертвенность', description: '+20 HP', tier: 2, branch: 'guard', bonus: { hp: 20 } },
        ],
      },
    ],
  },
  {
    charId: 'zara',
    branches: [
      {
        id: 'embers', name: 'Угли',
        nodes: [
          { id: 'zara_embers_1', name: 'Искра', description: '+3 ATK', tier: 1, branch: 'embers', bonus: { atk: 3 } },
          {
            id: 'zara_embers_2',
            name: 'Огненный ливень',
            description: '★ Открывает массовый скилл с горением',
            tier: 2,
            branch: 'embers',
            bonus: {},
            grantsSkill: {
              id: 'firestorm',
              name: 'Огненный ливень',
              icon: '🔥',
              cooldown: 10,
              description: '70% ATK по всем врагам и поджигает на 3с',
            },
            appliesStatus: 'burn',
          },
        ],
      },
      {
        id: 'venom', name: 'Яд',
        nodes: [
          { id: 'zara_venom_1', name: 'Токсичный шлейф', description: '+15 HP', tier: 1, branch: 'venom', bonus: { hp: 15 } },
          { id: 'zara_venom_2', name: 'Терпкая магия', description: '−0.2с КД атаки', tier: 2, branch: 'venom', bonus: { cd: -0.2 } },
        ],
      },
    ],
  },
  {
    charId: 'kaios',
    branches: [
      {
        id: 'rage', name: 'Ярость',
        nodes: [
          { id: 'kaios_rage_1', name: 'Рывок', description: '+4 ATK', tier: 1, branch: 'rage', bonus: { atk: 4 } },
          {
            id: 'kaios_rage_2',
            name: 'Кровавый разлом',
            description: '★ Открывает удар с вампиризмом',
            tier: 2,
            branch: 'rage',
            bonus: {},
            grantsSkill: {
              id: 'blood_cleave',
              name: 'Кровавый разлом',
              icon: '🩸',
              cooldown: 9,
              description: '150% ATK по цели и лечение от нанесённого урона',
            },
          },
        ],
      },
      {
        id: 'feral', name: 'Берсерк',
        nodes: [
          { id: 'kaios_feral_1', name: 'Срыв тормозов', description: '+20 HP', tier: 1, branch: 'feral', bonus: { hp: 20 } },
          { id: 'kaios_feral_2', name: 'Шрам к шраму', description: '−0.2с КД атаки', tier: 2, branch: 'feral', bonus: { cd: -0.2 } },
        ],
      },
    ],
  },
  {
    charId: 'grim',
    branches: [
      {
        id: 'grave', name: 'Могильник',
        nodes: [
          { id: 'grim_grave_1', name: 'Праховой доспех', description: '+4 DEF', tier: 1, branch: 'grave', bonus: { def: 4 } },
          {
            id: 'grim_grave_2',
            name: 'Печать упадка',
            description: '★ Открывает ослабляющий сглаз',
            tier: 2,
            branch: 'grave',
            bonus: {},
            grantsSkill: {
              id: 'weakening_hex',
              name: 'Печать упадка',
              icon: '☠️',
              cooldown: 8,
              description: 'Накладывает ослабление на 5с и режет урон цели',
            },
            appliesStatus: 'weakened',
          },
        ],
      },
      {
        id: 'bone', name: 'Кости',
        nodes: [
          { id: 'grim_bone_1', name: 'Жуткий хор', description: '+2 ATK', tier: 1, branch: 'bone', bonus: { atk: 2 } },
          { id: 'grim_bone_2', name: 'Стойкий слуга', description: '+25 HP', tier: 2, branch: 'bone', bonus: { hp: 25 } },
        ],
      },
    ],
  },
];

const NODE_MAP = new Map<string, SkillNode>(
  TREES.flatMap(t => t.branches.flatMap(b => b.nodes)).map(n => [n.id, n])
);

export function getTree(charId: string): CharacterSkillTree | undefined {
  return TREES.find(t => t.charId === charId);
}

export function getNode(nodeId: string): SkillNode | undefined {
  return NODE_MAP.get(nodeId);
}

export function getSkillNodeBonusLines(bonus: SkillNodeBonus): string[] {
  const lines: string[] = [];
  if (bonus.hp) lines.push(`+${bonus.hp} HP`);
  if (bonus.atk) lines.push(`+${bonus.atk} ATK`);
  if (bonus.def) lines.push(`+${bonus.def} DEF`);
  if (bonus.cd) lines.push(`${bonus.cd < 0 ? '−' : '+'}${Math.abs(bonus.cd)}с КД атаки`);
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
    pushLine(`Открывает условие редактора: ${getUnlockConditionLabel(node.unlocksCondition)}`);
  }

  if (node.unlocksAction) {
    const actionName = node.grantsSkill?.name ?? node.unlocksAction;
    pushLine(`Открывает команду редактора: использовать «${actionName}»`);
  }

  if (node.appliesStatus && !node.grantsSkill && !node.unlocksCondition) {
    pushLine(`Связан со статусом: ${getStatusLabel(node.appliesStatus)}`);
  }

  return lines;
}

function getState(charId: string): CharacterState | undefined {
  return roster.getState(charId);
}

export function canUnlock(charState: CharacterState, nodeId: string): boolean {
  if (charState.skillPoints <= 0) return false;
  if (charState.unlockedNodes.includes(nodeId)) return false;

  const node = NODE_MAP.get(nodeId);
  if (!node) return false;

  if (node.tier === 1) return true;

  // Tier 2: require same-branch tier 1 to be unlocked
  const tree = TREES.find(t => t.charId === charState.id);
  if (!tree) return false;
  const branch = tree.branches.find(b => b.id === node.branch);
  if (!branch) return false;
  const tier1 = branch.nodes.find(n => n.tier === 1);
  return tier1 ? charState.unlockedNodes.includes(tier1.id) : false;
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

export function getUnlockedSkills(charId: string): UnlockedSkillDef[] {
  const state = getState(charId);
  if (!state) return [];
  return state.unlockedNodes
    .map(nodeId => NODE_MAP.get(nodeId)?.grantsSkill)
    .filter((skill): skill is UnlockedSkillDef => !!skill);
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
