import { StatusEffect } from './components';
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
  healerShieldCondition: 'condition:shielded_ally',
  healerRegenerationCondition: 'condition:regeneration',
  paladinRalliedCondition: 'condition:rallied',
  paladinCoverAction: 'action:cover_ally',
} as const;

const CONDITION_UNLOCK_LABELS: Record<string, string> = {
  [SKILL_UNLOCK_KEYS.archerMarkedCondition]: text('skilltree.condition.marked'),
  [SKILL_UNLOCK_KEYS.archerEnemyHpBelow35Condition]: text('skilltree.condition.enemyHpBelow35'),
  [SKILL_UNLOCK_KEYS.archerEnemyHasNoMarkCondition]: text('skilltree.condition.enemyHasNoMark'),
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
            description: 'Открывает условие "враг ранен"',
            tier: 4,
            branch: 'accuracy',
            bonus: { atk: 2 },
            unlocksCondition: SKILL_UNLOCK_KEYS.archerEnemyHpBelow35Condition,
          },
          {
            id: 'archer_accuracy_5',
            name: 'Глаз охотника',
            description: 'Пронзающий выстрел быстрее добивает раненую цель',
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
            description: 'Залп помечает основную цель для команды',
            tier: 3,
            branch: 'volley',
            bonus: {},
            appliesStatus: 'marked',
          },
          { id: 'archer_volley_4', name: 'Быстрый перезаряд', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 4, branch: 'volley', bonus: { cd: -0.2 } },
          {
            id: 'archer_volley_5',
            name: 'Каскад осколков',
            description: 'Осколки цепляют отмеченные цели разлётом',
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
              description: 'Помечает цель на 6с: союзники наносят +15% урона',
            },
            unlocksCondition: SKILL_UNLOCK_KEYS.archerMarkedCondition,
            appliesStatus: 'marked',
          },
          {
            id: 'archer_shadow_3',
            name: 'Смена позиции',
            description: 'Можно искать цель без метки',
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
            description: 'Атаки по отмеченной цели ускоряют контроль',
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
        ],
      },
      {
        id: 'nature', name: text('skilltree.branch.nature'),
        nodes: [
          { id: 'healer_nature_1', name: 'Групповой настрой', description: textf('stat.bonus.health', { amount: 15 }), tier: 1, branch: 'nature', bonus: { hp: 15 } },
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
        id: 'dark', name: text('skilltree.branch.dark'),
        nodes: [
          { id: 'healer_dark_1', name: 'Тёмное касание', description: textf('stat.bonus.damage', { amount: 2 }),        tier: 1, branch: 'dark', bonus: { atk: 2 } },
          { id: 'healer_dark_2', name: 'Истощение',       description: textf('stat.bonus.attackRecovery', { amount: -0.3 }), tier: 2, branch: 'dark', bonus: { cd: -0.3 } },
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
        ],
      },
      {
        id: 'wrath', name: text('skilltree.branch.wrath'),
        nodes: [
          { id: 'paladin_wrath_1', name: 'Контрудар', description: textf('stat.bonus.damage', { amount: 2 }), tier: 1, branch: 'wrath', bonus: { atk: 2 } },
          { id: 'paladin_wrath_2', name: 'Отражение', description: textf('stat.bonus.damage', { amount: 3 }), tier: 2, branch: 'wrath', bonus: { atk: 3 } },
        ],
      },
      {
        id: 'command', name: text('skilltree.branch.command'),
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
          { id: 'paladin_command_2', name: 'Вдохновение',  description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'command', bonus: { cd: -0.2 } },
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
        ],
      },
      {
        id: 'venom', name: text('skilltree.branch.venom'),
        nodes: [
          { id: 'zara_venom_1', name: 'Токсичный шлейф', description: textf('stat.bonus.health', { amount: 15 }), tier: 1, branch: 'venom', bonus: { hp: 15 } },
          { id: 'zara_venom_2', name: 'Терпкая магия', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'venom', bonus: { cd: -0.2 } },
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
            description: '★ Открывает удар с вампиризмом',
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
        ],
      },
      {
        id: 'feral', name: text('skilltree.branch.feral'),
        nodes: [
          { id: 'kaios_feral_1', name: 'Срыв тормозов', description: textf('stat.bonus.health', { amount: 20 }), tier: 1, branch: 'feral', bonus: { hp: 20 } },
          { id: 'kaios_feral_2', name: 'Шрам к шраму', description: textf('stat.bonus.attackRecovery', { amount: -0.2 }), tier: 2, branch: 'feral', bonus: { cd: -0.2 } },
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
        ],
      },
      {
        id: 'bone', name: text('skilltree.branch.bone'),
        nodes: [
          { id: 'grim_bone_1', name: 'Жуткий хор', description: textf('stat.bonus.damage', { amount: 2 }), tier: 1, branch: 'bone', bonus: { atk: 2 } },
          { id: 'grim_bone_2', name: 'Стойкий слуга', description: textf('stat.bonus.health', { amount: 25 }), tier: 2, branch: 'bone', bonus: { hp: 25 } },
        ],
      },
    ],
  },
]);

const NODE_MAP = new Map<string, SkillNode>(
  TREES.flatMap(t => t.branches.flatMap(b => b.nodes)).map(n => [n.id, n])
);

let characterStateProvider: ((charId: string) => CharacterState | undefined) | null = null;

export function setSkillTreeStateProvider(provider: (charId: string) => CharacterState | undefined): void {
  characterStateProvider = provider;
}

export interface NormalizedUnlockedNodes {
  unlockedNodes: string[];
  orphanedUnlockedNodes: string[];
}

export function getTree(charId: string): CharacterSkillTree | undefined {
  return TREES.find(t => t.charId === charId);
}

export function getNode(nodeId: string): SkillNode | undefined {
  return NODE_MAP.get(nodeId);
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
  return characterStateProvider?.(charId);
}

export function canUnlock(charState: CharacterState, nodeId: string): boolean {
  if (charState.unlockedNodes.includes(nodeId)) return false;

  const node = NODE_MAP.get(nodeId);
  if (!node) return false;
  if (charState.skillPoints < node.cost.skillPoints) return false;

  if (!node.prerequisiteId) return true;

  const tree = TREES.find(t => t.charId === charState.id);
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
  return getCharacterUnlockedSkillsFromNodes(charId, state.unlockedNodes);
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
