import { ecs, Entity } from './ecs';
import {
  HealthComponent, TargetComponent,
  CooldownComponent,
  FactionComponent, ActiveSkillsComponent, SkillComponent,
  CharacterClassComponent, CharacterClass, SkillTag,
  StatusEffect, StatusEffectsComponent, AttackType,
  NameComponent,
} from './components';
import { combatLog } from './combatLog';
import { combatStats } from './combatStats';
import { getUnlockHint, getUnlockedSkills, isUnlocked, SKILL_UNLOCK_KEYS } from './skillTree';
import { roster } from './roster';
import { text } from '../content/texts';

// ── Блочная грамматика: типы ─────────────────────────────────────────────────

export type ConditionSubject = 'skill' | 'current_enemy' | 'any_enemy' | 'ally' | 'self';

export type ConditionPredicate =
  | 'is_ready'      // subject=skill
  | 'is_recharging' // subject=skill
  | 'exists'        // subject=current_enemy, any_enemy
  | 'has_class'     // subject=current_enemy, any_enemy
  | 'hp_below'      // subject=current_enemy, any_enemy, ally, self
  | 'hp_above'      // subject=current_enemy, ally, self
  | 'has_skill_tag'   // subject=current_enemy, any_enemy
  | 'applies_status'  // subject=current_enemy, any_enemy
  | 'has_status'      // subject=current_enemy, any_enemy, ally, self
  | 'has_attack_type'; // subject=current_enemy, any_enemy

export type ConditionParam =
  | { type: 'skill_id'; value: string }
  | { type: 'enemy_class'; value: CharacterClass }
  | { type: 'percentage'; value: number }
  | { type: 'skill_tag'; value: SkillTag }
  | { type: 'status_effect'; value: StatusEffect }
  | { type: 'attack_type'; value: AttackType }
  | null;

export type ActionType = 'attack' | 'use_skill' | 'switch_target' | 'wait';

export type ActionParam =
  | { type: 'skill_id'; value: string }
  | { type: 'enemy_class'; value: CharacterClass }
  | { type: 'target_priority'; value: 'lowest_hp' | 'highest_hp' | 'any' }
  | { type: 'enemy_name'; value: string }
  | { type: 'applies_status'; value: StatusEffect }
  | { type: 'attack_type'; value: AttackType }
  | { type: 'status_effect'; value: StatusEffect }
  | { type: 'skill_tag'; value: SkillTag }
  | null;

export interface ConditionBlock {
  subject: ConditionSubject;
  predicate: ConditionPredicate;
  param: ConditionParam;
}

export interface ActionBlock {
  type: ActionType;
  param: ActionParam;
}

export interface Rule {
  id: string;
  condition: ConditionBlock;
  conditions?: ConditionBlock[];
  action: ActionBlock;
  enabled: boolean;
  label?: string;
}

export type TargetPrioritySelector =
  | { type: 'enemy_class'; value: CharacterClass }
  | { type: 'target_priority'; value: 'lowest_hp' | 'highest_hp' | 'any' }
  | { type: 'enemy_name'; value: string }
  | { type: 'applies_status'; value: StatusEffect }
  | { type: 'attack_type'; value: AttackType }
  | { type: 'status_effect'; value: StatusEffect }
  | { type: 'skill_tag'; value: SkillTag };

export type TargetPrioritySelectorType = TargetPrioritySelector['type'];

export interface TargetPriorityRule {
  id: string;
  enabled: boolean;
  selector: TargetPrioritySelector;
  label?: string;
}

export interface PriorityCharacterScript {
  version: 2;
  targetPriorities: TargetPriorityRule[];
  rules: Rule[];
}

export interface ParallelCharacterScript {
  version: 3;
  targetPriorities: TargetPriorityRule[];
  rules: Rule[];
}

export interface LegacyCharacterScript {
  version: 1;
  rules: Rule[];
}

export type CharacterScript = PriorityCharacterScript | ParallelCharacterScript | LegacyCharacterScript;
export type CharacterScriptInput = CharacterScript | Rule[];

export interface ScriptAction {
  type: ActionType;
  param: ActionParam;
  ruleId: string;
  targetId?: string | null;
}

export interface EvalStep {
  ruleId: string;
  conditionMet: boolean;
  failReason: string | null;
}

export type ActionRank = 'urgent_support' | 'defense_control' | 'offense_skill' | 'basic_attack' | 'wait';

export type ActionArbitrationReason =
  | 'selected'
  | 'wait_fallback'
  | 'skill_unavailable'
  | 'skill_on_cooldown'
  | 'no_valid_target'
  | 'basic_attack_on_cooldown'
  | 'switch_target_unsupported_v3'
  | 'higher_priority_action'
  | 'same_rank_tie_by_rule_order';

export interface ActionCandidateDebug {
  ruleId: string;
  action: ActionBlock;
  actionRank: ActionRank;
  executable: boolean;
  targetId?: string | null;
  reason?: ActionArbitrationReason;
}

export interface RejectedCandidateDebug {
  ruleId: string;
  reason: ActionArbitrationReason;
}

export interface ScriptEvaluationDebug {
  schemaVersion: 3;
  scriptVersion: CharacterScript['version'];
  compatMode: boolean;
  selectedPriorityId: string | null;
  selectedTargetId: string | null;
  selectedTargetName: string | null;
  prioritySteps: EvalStep[];
  ruleSteps: EvalStep[];
  matchedRuleIds: string[];
  candidateActions: ActionCandidateDebug[];
  selectedAction: ActionCandidateDebug | null;
  arbitrationReason: ActionArbitrationReason | null;
  rejectedCandidates: RejectedCandidateDebug[];
}

function cloneConditionBlock(condition: ConditionBlock): ConditionBlock {
  return {
    ...condition,
    param: condition.param ? { ...condition.param } : null,
  };
}

export function cloneRule(rule: Rule): Rule {
  return {
    ...rule,
    condition: cloneConditionBlock(rule.condition),
    conditions: rule.conditions?.map(cloneConditionBlock),
    action: {
      ...rule.action,
      param: rule.action.param ? { ...rule.action.param } : null,
    },
  };
}

export function cloneRules(rules: Rule[]): Rule[] {
  return rules.map(cloneRule);
}

export function cloneTargetPriority(priority: TargetPriorityRule): TargetPriorityRule {
  return {
    ...priority,
    selector: { ...priority.selector },
  };
}

export function cloneTargetPriorities(priorities: TargetPriorityRule[]): TargetPriorityRule[] {
  return priorities.map(cloneTargetPriority);
}

function createLegacyScript(rules: Rule[]): LegacyCharacterScript {
  return { version: 1, rules: cloneRules(rules) };
}

export function createPriorityScript(
  targetPriorities: TargetPriorityRule[],
  rules: Rule[],
): PriorityCharacterScript {
  return {
    version: 2,
    targetPriorities: cloneTargetPriorities(targetPriorities.filter(priority => priority.enabled)),
    rules: cloneRules(rules.filter(rule => rule.action.type !== 'switch_target')),
  };
}

export function createParallelScript(
  targetPriorities: TargetPriorityRule[],
  rules: Rule[],
): ParallelCharacterScript {
  return {
    version: 3,
    targetPriorities: cloneTargetPriorities(targetPriorities.filter(priority => priority.enabled)),
    rules: cloneRules(rules),
  };
}

export function isPriorityScript(script: CharacterScript): script is PriorityCharacterScript | ParallelCharacterScript {
  return 'targetPriorities' in script;
}

export function isParallelScript(script: CharacterScript): script is ParallelCharacterScript {
  return script.version === 3;
}

export function isLegacyScript(script: CharacterScript): script is LegacyCharacterScript {
  return !isPriorityScript(script);
}

export function cloneCharacterScript(script: CharacterScript): CharacterScript {
  if (isParallelScript(script)) return createParallelScript(script.targetPriorities, script.rules);
  return isPriorityScript(script)
    ? createPriorityScript(script.targetPriorities, script.rules)
    : createLegacyScript(script.rules);
}

export function normalizeCharacterScript(input: CharacterScriptInput | null | undefined): CharacterScript {
  if (!input) return createLegacyScript([]);
  if (Array.isArray(input)) return createLegacyScript(input);
  if (input.version === 3) return createParallelScript(input.targetPriorities, input.rules);
  if (input.version === 2) return createPriorityScript(input.targetPriorities, input.rules);
  return createLegacyScript(input.rules);
}

// ── Определения скиллов (для UI редактора) ───────────────────────────────────

export interface SkillDef {
  id: string;
  name: string;
  icon: string;
  cooldown: number;
  description?: string;
}

export const BASE_CHAR_SKILL_DEFS: Record<string, SkillDef[]> = {
  archer: [
    { id: 'precise_shot', name: text('skill.precise_shot.name'), icon: '🎯', cooldown: 8, description: text('skill.precise_shot.desc') },
    { id: 'volley',       name: text('skill.volley.name'),       icon: '💥', cooldown: 12, description: text('skill.volley.desc') },
  ],
  healer: [
    { id: 'ally_heal', name: text('skill.ally_heal.name'), icon: '💚', cooldown: 4, description: text('skill.ally_heal.desc') },
  ],
  paladin: [
    { id: 'taunt', name: text('skill.taunt.name'), icon: '🛡️', cooldown: 6, description: text('skill.taunt.desc') },
  ],
  zara: [
    { id: 'ember_bolt', name: text('skill.ember_bolt.name'), icon: '🧪', cooldown: 5, description: text('skill.ember_bolt.desc') },
  ],
  kaios: [
    { id: 'frenzy_strike', name: text('skill.frenzy_strike.name'), icon: '🪓', cooldown: 5, description: text('skill.frenzy_strike.desc') },
  ],
  grim: [
    { id: 'bone_guard', name: text('skill.bone_guard.name'), icon: '💀', cooldown: 9, description: text('skill.bone_guard.desc') },
  ],
};

export const SKILL_DISPLAY_NAMES: Record<string, string> = {
  precise_shot: text('skill.precise_shot.name'),
  volley: text('skill.volley.name'),
  ally_heal: text('skill.ally_heal.name'),
  taunt: text('skill.taunt.name'),
  ember_bolt: text('skill.ember_bolt.name'),
  frenzy_strike: text('skill.frenzy_strike.name'),
  bone_guard: text('skill.bone_guard.name'),
  mark: text('skill.mark.name'),
  shrapnel: text('skill.shrapnel.name'),
  faith_shield: text('skill.faith_shield.name'),
  cover_ally: text('skill.cover_ally.name'),
  firestorm: text('skill.firestorm.name'),
  blood_cleave: text('skill.blood_cleave.name'),
  weakening_hex: text('skill.weakening_hex.name'),
  heal_ally: text('skill.heal_ally.name'),
  status_stun: text('skill.status_stun.name'),
  status_burn: text('skill.status_burn.name'),
  rally_swamp: text('skill.rally_swamp.name'),
  cave_summon: text('skill.cave_summon.name'),
  lava_shield: text('skill.lava_shield.name'),
  boss_burn: text('skill.boss_burn.name'),
  boss_summon: text('skill.boss_summon.name'),
  boss_poison: text('skill.boss_poison.name'),
};

function humanizeSkillId(skillId: string): string {
  return skillId
    .split('_')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getSkillDisplayName(skillId: string, charId?: string): string {
  const charSkillName = charId
    ? getCharacterSkillDefs(charId).find(skill => skill.id === skillId)?.name
    : undefined;

  return charSkillName
    ?? SKILL_DISPLAY_NAMES[skillId]
    ?? Object.values(BASE_CHAR_SKILL_DEFS)
      .flat()
      .find(skill => skill.id === skillId)?.name
    ?? humanizeSkillId(skillId);
}

export function getCharacterSkillDefs(charId: string): SkillDef[] {
  return [
    ...(BASE_CHAR_SKILL_DEFS[charId] ?? []),
    ...getUnlockedSkills(charId),
  ];
}

// ── Варианты UI ──────────────────────────────────────────────────────────────

export const SUBJECT_OPTIONS: Array<{ value: ConditionSubject; label: string }> = [
  { value: 'skill',         label: 'Скилл' },
  { value: 'current_enemy', label: 'Текущий враг' },
  { value: 'any_enemy',     label: 'Любой враг' },
  { value: 'ally',          label: 'Союзник' },
  { value: 'self',          label: 'Я' },
];

export const PREDICATES_FOR_SUBJECT: Record<
  ConditionSubject,
  Array<{ value: ConditionPredicate; label: string }>
> = {
  skill: [
    { value: 'is_ready',       label: 'готов' },
    { value: 'is_recharging',  label: 'перезаряжается' },
  ],
  current_enemy: [
    { value: 'exists',           label: 'существует' },
    { value: 'hp_below',         label: 'HP ниже' },
    { value: 'hp_above',         label: 'HP выше' },
    { value: 'has_class',        label: 'класс' },
    { value: 'has_skill_tag',    label: 'умеет' },
    { value: 'applies_status',   label: 'накладывает' },
    { value: 'has_status',       label: 'под эффектом' },
    { value: 'has_attack_type',  label: 'тип атаки' },
  ],
  any_enemy: [
    { value: 'exists',           label: 'существует' },
    { value: 'hp_below',         label: 'HP ниже' },
    { value: 'has_class',        label: 'класс' },
    { value: 'has_skill_tag',    label: 'умеет' },
    { value: 'applies_status',   label: 'накладывает' },
    { value: 'has_status',       label: 'под эффектом' },
    { value: 'has_attack_type',  label: 'тип атаки' },
  ],
  ally:  [
    { value: 'hp_below',   label: 'HP ниже' },
    { value: 'hp_above',   label: 'HP выше' },
    { value: 'has_status', label: 'под эффектом' },
  ],
  self:  [
    { value: 'hp_below',   label: 'HP ниже' },
    { value: 'hp_above',   label: 'HP выше' },
    { value: 'has_status', label: 'под эффектом' },
  ],
};

export const CLASS_OPTIONS: Array<{ value: CharacterClass; label: string }> = [
  { value: 'warrior', label: 'Воин' },
  { value: 'mage',    label: 'Маг' },
  { value: 'support', label: 'Саппорт' },
  { value: 'archer',  label: 'Лучник' },
];

export const ACTION_TYPE_OPTIONS: Array<{ value: ActionType; label: string }> = [
  { value: 'attack',        label: 'Атаковать приоритетную цель' },
  { value: 'use_skill',     label: 'Использовать скилл' },
  { value: 'switch_target', label: 'Сменить цель' },
  { value: 'wait',          label: 'Ждать' },
];

const BASE_SWITCH_TARGET_PARAM_OPTIONS: Array<{ key: string; label: string; param: ActionParam }> = [
  { key: 'any',        label: 'Любой враг', param: { type: 'target_priority', value: 'any' } },
  { key: 'lowest_hp',  label: 'Мин. HP',  param: { type: 'target_priority', value: 'lowest_hp' } },
  { key: 'highest_hp', label: 'Макс. HP', param: { type: 'target_priority', value: 'highest_hp' } },
  { key: 'warrior',    label: 'Воин',     param: { type: 'enemy_class',     value: 'warrior' } },
  { key: 'mage',       label: 'Маг',      param: { type: 'enemy_class',     value: 'mage' } },
  { key: 'support',    label: 'Саппорт',  param: { type: 'enemy_class',     value: 'support' } },
  { key: 'archer',     label: 'Лучник',   param: { type: 'enemy_class',     value: 'archer' } },
];

export const TARGET_PRIORITY_TYPE_OPTIONS: Array<{ value: TargetPrioritySelectorType; label: string }> = [
  { value: 'enemy_class', label: 'Класс врага' },
  { value: 'skill_tag', label: 'Умеет' },
  { value: 'status_effect', label: 'Под эффектом' },
  { value: 'applies_status', label: 'Накладывает эффект' },
  { value: 'attack_type', label: 'Тип атаки' },
  { value: 'target_priority', label: 'Приоритет HP / любой' },
  { value: 'enemy_name', label: 'Имя врага' },
];

export const PERCENTAGE_OPTIONS = [100, 75, 50, 30, 20];

export const SKILL_TAG_OPTIONS: Array<{ value: SkillTag; label: string }> = [
  { value: 'heal',   label: 'Лечить' },
  { value: 'buff',   label: 'Усилять' },
  { value: 'debuff', label: 'Ослаблять' },
  { value: 'aoe',    label: 'AoE' },
  { value: 'taunt',  label: 'Провокация' },
  { value: 'dot',    label: 'DoT' },
  { value: 'summon', label: 'Призывать' },
];

export const STATUS_EFFECT_OPTIONS: Array<{ value: StatusEffect; label: string }> = [
  { value: 'stun',   label: 'Оглушение' },
  { value: 'shield', label: 'Щит' },
  { value: 'burn',   label: 'Горение' },
  { value: 'poison', label: 'Яд' },
  { value: 'marked', label: 'Отметка' },
  { value: 'rallied', label: 'Воодушевление' },
  { value: 'regeneration', label: 'Регенерация' },
  { value: 'weakened', label: 'Ослабление' },
];

export const APPLIED_STATUS_OPTIONS = STATUS_EFFECT_OPTIONS.filter(option =>
  option.value === 'stun' ||
  option.value === 'shield' ||
  option.value === 'burn' ||
  option.value === 'poison',
);

export const ATTACK_TYPE_OPTIONS: Array<{ value: AttackType; label: string }> = [
  { value: 'melee',  label: 'Ближний бой' },
  { value: 'ranged', label: 'Дальний бой' },
  { value: 'magic',  label: 'Магия' },
];

const CLASS_LABELS: Record<CharacterClass, string> = {
  warrior: 'воин', mage: 'маг', support: 'саппорт', archer: 'лучник',
};

const TAG_LABELS: Record<SkillTag, string> = {
  heal: 'лечить', buff: 'усилять', debuff: 'ослаблять',
  aoe: 'AoE', taunt: 'провокация', dot: 'DoT', summon: 'призывать',
};

const STATUS_LABELS: Record<StatusEffect, string> = {
  stun: 'оглушение',
  shield: 'щит',
  burn: 'горение',
  poison: 'яд',
  marked: 'отметка',
  rallied: 'воодушевление',
  regeneration: 'регенерация',
  weakened: 'ослабление',
};

const TARGET_STATUS_LABELS: Record<StatusEffect, string> = {
  stun: 'оглушённый',
  shield: 'со щитом',
  burn: 'в огне',
  poison: 'отравленный',
  marked: 'отмеченный',
  rallied: 'воодушевлённый',
  regeneration: 'регенерирует',
  weakened: 'ослаблен',
};

const ATTACK_TYPE_LABELS: Record<AttackType, string> = {
  melee: 'ближний бой', ranged: 'дальний бой', magic: 'магия',
};

export function getSwitchTargetParamOptions(enemyNames: string[] = []): Array<{ key: string; label: string; param: ActionParam }> {
  const enemyNameOptions = enemyNames.map(name => ({
    key: `enemy_name:${name}`,
    label: name,
    param: { type: 'enemy_name', value: name } as ActionParam,
  }));

  return [
    ...BASE_SWITCH_TARGET_PARAM_OPTIONS,
    ...enemyNameOptions,
    ...APPLIED_STATUS_OPTIONS.map((status) => ({
      key: `applies_status:${status.value}`,
      label: `Кто ${status.label.toLowerCase() === 'оглушение' ? 'оглушает' : `накладывает ${status.label.toLowerCase()}`}`,
      param: { type: 'applies_status', value: status.value } as ActionParam,
    })),
    ...ATTACK_TYPE_OPTIONS.map((attackType) => ({
      key: `attack_type:${attackType.value}`,
      label: attackType.label,
      param: { type: 'attack_type', value: attackType.value } as ActionParam,
    })),
    ...SKILL_TAG_OPTIONS.map((tag) => ({
      key: `skill_tag:${tag.value}`,
      label: `Умеет ${tag.label.toLowerCase()}`,
      param: { type: 'skill_tag', value: tag.value } as ActionParam,
    })),
    ...APPLIED_STATUS_OPTIONS.map((status) => ({
      key: `status_effect:${status.value}`,
      label: TARGET_STATUS_LABELS[status.value],
      param: { type: 'status_effect', value: status.value } as ActionParam,
    })),
  ];
}

export const SWITCH_TARGET_PARAM_OPTIONS = getSwitchTargetParamOptions();

interface StatusOptionRequirement {
  key: string;
  subjects: ConditionSubject[];
  status: StatusEffect;
}

const CONDITION_STATUS_REQUIREMENTS: StatusOptionRequirement[] = [
  {
    key: SKILL_UNLOCK_KEYS.archerMarkedCondition,
    subjects: ['current_enemy', 'any_enemy'],
    status: 'marked',
  },
  {
    key: SKILL_UNLOCK_KEYS.healerShieldCondition,
    subjects: ['ally'],
    status: 'shield',
  },
  {
    key: SKILL_UNLOCK_KEYS.healerRegenerationCondition,
    subjects: ['ally'],
    status: 'regeneration',
  },
  {
    key: SKILL_UNLOCK_KEYS.paladinRalliedCondition,
    subjects: ['ally'],
    status: 'rallied',
  },
];

export interface StatusEffectOptionView {
  value: StatusEffect;
  label: string;
  disabled: boolean;
  title?: string;
}

export function getConditionStatusOptions(charId: string, subject: ConditionSubject): StatusEffectOptionView[] {
  return STATUS_EFFECT_OPTIONS.map(option => {
    const requirement = CONDITION_STATUS_REQUIREMENTS.find(candidate =>
      candidate.status === option.value &&
      candidate.subjects.includes(subject),
    );
    if (
      !requirement ||
      isUnlocked(charId, requirement.key) ||
      roster.hasEquipmentConditionUnlock(charId, requirement.key)
    ) {
      return { value: option.value, label: option.label, disabled: false };
    }
    return {
      value: option.value,
      label: option.label,
      disabled: true,
      title: getUnlockHint(charId, requirement.key) ?? 'Разблокировка недоступна',
    };
  });
}

// ── Лейблы для flow view ─────────────────────────────────────────────────────

export function getConditionLabel(cond: ConditionBlock, charId?: string): string {
  if (cond.subject === 'skill') {
    const skillId = cond.param?.type === 'skill_id' ? cond.param.value : '';
    const skills = getCharacterSkillDefs(charId ?? '');
    const def = skills.find(s => s.id === skillId);
    const name = def ? `${def.icon} ${def.name}` : (skillId || '?');
    return `${name} ${cond.predicate === 'is_recharging' ? 'перезаряжается' : 'готов'}`;
  }

  const subjLabels: Record<ConditionSubject, string> = {
    current_enemy: 'Тек. враг', any_enemy: 'Любой враг', ally: 'Союзник', self: 'Я', skill: 'Скилл',
  };
  const subjLabel = subjLabels[cond.subject] ?? cond.subject;

  let paramLabel = '';
  if (cond.param?.type === 'enemy_class') paramLabel = CLASS_LABELS[cond.param.value] ?? cond.param.value;
  else if (cond.param?.type === 'percentage') paramLabel = `${cond.param.value}%`;
  else if (cond.param?.type === 'skill_tag') paramLabel = TAG_LABELS[cond.param.value] ?? cond.param.value;
  else if (cond.param?.type === 'status_effect') paramLabel = STATUS_LABELS[cond.param.value] ?? cond.param.value;
  else if (cond.param?.type === 'attack_type') paramLabel = ATTACK_TYPE_LABELS[cond.param.value] ?? cond.param.value;

  const predLabels: Record<ConditionPredicate, string> = {
    is_ready: 'готов', is_recharging: 'перезаряжается', exists: 'существует', has_class: 'класс',
    hp_below: 'HP <', hp_above: 'HP >', has_skill_tag: 'умеет', applies_status: 'накладывает',
    has_status: 'под эффектом', has_attack_type: 'тип атаки',
  };
  const predLabel = predLabels[cond.predicate] ?? cond.predicate;

  return `${subjLabel} ${predLabel}${paramLabel ? ' ' + paramLabel : ''}`;
}

export function getActionLabel(action: ActionBlock, charId?: string): string {
  switch (action.type) {
    case 'attack': return 'Атаковать приоритетную цель';
    case 'wait':   return 'Ждать';
    case 'use_skill': {
      const skillId = action.param?.type === 'skill_id' ? action.param.value : '';
      const def = getCharacterSkillDefs(charId ?? '').find(s => s.id === skillId);
      return def ? `${def.icon} ${def.name}` : (skillId ? `Скилл ${skillId}` : '— выбрать скилл —');
    }
    case 'switch_target': {
      if (action.param?.type === 'target_priority') {
        if (action.param.value === 'any') return 'Цель → любой враг';
        return action.param.value === 'lowest_hp' ? 'Цель → Мин. HP' : 'Цель → Макс. HP';
      }
      if (action.param?.type === 'enemy_class') {
        return `Цель → ${CLASS_LABELS[action.param.value] ?? action.param.value}`;
      }
      if (action.param?.type === 'enemy_name') {
        return `Цель → ${action.param.value}`;
      }
      if (action.param?.type === 'applies_status') {
        return `Цель → кто накладывает ${STATUS_LABELS[action.param.value] ?? action.param.value}`;
      }
      if (action.param?.type === 'attack_type') {
        return `Цель → ${ATTACK_TYPE_LABELS[action.param.value] ?? action.param.value}`;
      }
      if (action.param?.type === 'skill_tag') {
        return `Цель → умеет ${TAG_LABELS[action.param.value] ?? action.param.value}`;
      }
      if (action.param?.type === 'status_effect') {
        return `Цель → ${TARGET_STATUS_LABELS[action.param.value] ?? action.param.value}`;
      }
      return 'Сменить цель';
    }
  }
}

export function getTargetPrioritySelectorLabel(
  selector: TargetPrioritySelector,
  enemyNames: string[] = [],
): string {
  if (selector.type === 'enemy_class') return CLASS_LABELS[selector.value] ?? selector.value;
  if (selector.type === 'skill_tag') return `умеет ${TAG_LABELS[selector.value] ?? selector.value}`;
  if (selector.type === 'status_effect') return TARGET_STATUS_LABELS[selector.value] ?? selector.value;
  if (selector.type === 'applies_status') return `накладывает ${STATUS_LABELS[selector.value] ?? selector.value}`;
  if (selector.type === 'attack_type') return ATTACK_TYPE_LABELS[selector.value] ?? selector.value;
  if (selector.type === 'enemy_name') return enemyNames.includes(selector.value) ? selector.value : selector.value;
  if (selector.value === 'any') return 'любой враг';
  return selector.value === 'lowest_hp' ? 'мин. HP' : 'макс. HP';
}

export function getTargetPriorityLabel(
  priority: TargetPriorityRule,
  index: number,
  enemyNames: string[] = [],
): string {
  return priority.label?.trim() || `P${index + 1}: ${getTargetPrioritySelectorLabel(priority.selector, enemyNames)}`;
}

export function getDefaultTargetPrioritySelector(type: TargetPrioritySelectorType = 'enemy_class'): TargetPrioritySelector {
  switch (type) {
    case 'skill_tag':
      return { type: 'skill_tag', value: 'heal' };
    case 'status_effect':
      return { type: 'status_effect', value: 'stun' };
    case 'applies_status':
      return { type: 'applies_status', value: 'stun' };
    case 'attack_type':
      return { type: 'attack_type', value: 'magic' };
    case 'target_priority':
      return { type: 'target_priority', value: 'any' };
    case 'enemy_name':
      return { type: 'enemy_name', value: '' };
    case 'enemy_class':
    default:
      return { type: 'enemy_class', value: 'support' };
  }
}

function targetPriorityFromActionParam(param: ActionParam): TargetPrioritySelector | null {
  if (!param || param.type === 'skill_id') return null;
  return { ...param } as TargetPrioritySelector;
}

export function migrateLegacyRulesToPriorityScript(legacyRules: Rule[]): ParallelCharacterScript | null {
  const priorities: TargetPriorityRule[] = [];
  legacyRules
    .filter(rule => rule.enabled && rule.action.type === 'switch_target')
    .forEach((rule) => {
      const selector = targetPriorityFromActionParam(rule.action.param);
      if (!selector) return;
      priorities.push({
        id: rule.id,
        enabled: true,
        selector,
      });
    });

  if (priorities.length === 0) return null;

  const actionRules = legacyRules.filter(rule => rule.action.type !== 'switch_target');
  const hasAnyFallback = priorities.some(priority =>
    priority.selector.type === 'target_priority' &&
    priority.selector.value === 'any',
  );
  if (!hasAnyFallback) {
    priorities.push({
      id: `${priorities[priorities.length - 1]?.id ?? 'priority'}_fallback`,
      enabled: true,
      selector: { type: 'target_priority', value: 'any' },
    });
  }

  return createParallelScript(priorities, actionRules);
}

export function createParallelMigrationPreview(script: CharacterScript): ParallelCharacterScript {
  if (isParallelScript(script)) return createParallelScript(script.targetPriorities, script.rules);
  if (isPriorityScript(script)) return createParallelScript(script.targetPriorities, script.rules);
  return migrateLegacyRulesToPriorityScript(script.rules) ?? createParallelScript([{
    id: 'migration_fallback_target',
    enabled: true,
    selector: { type: 'target_priority', value: 'any' },
  }], script.rules.filter(rule => rule.action.type !== 'switch_target'));
}

export function getRuleLabel(rule: Rule, charId?: string): string {
  const label = rule.label?.trim();
  const conditions = getRuleConditions(rule).map(condition => getConditionLabel(condition, charId)).join(' И ');
  return label || `${conditions} → ${getActionLabel(rule.action, charId)}`;
}

export function getRuleConditions(rule: Rule): ConditionBlock[] {
  return rule.conditions?.length ? rule.conditions : [rule.condition];
}

export function getDefaultParam(_subject: ConditionSubject, predicate: ConditionPredicate): ConditionParam {
  if (predicate === 'has_class') return { type: 'enemy_class', value: 'support' };
  if (predicate === 'hp_below' || predicate === 'hp_above') return { type: 'percentage', value: 50 };
  if (predicate === 'has_skill_tag') return { type: 'skill_tag', value: 'heal' };
  if (predicate === 'applies_status') return { type: 'status_effect', value: 'stun' };
  if (predicate === 'has_status') return { type: 'status_effect', value: 'stun' };
  if (predicate === 'has_attack_type') return { type: 'attack_type', value: 'melee' };
  return null;
}

function enemyAppliesStatus(skill: SkillComponent | undefined, status: StatusEffect | null): boolean {
  return !!status && skill?.appliesStatus?.type === status;
}

function enemyHasStatus(statusEffects: StatusEffectsComponent | undefined, status: StatusEffect | null): boolean {
  return !!status && (statusEffects?.effects.some(effect => effect.type === status) ?? false);
}

function getEntitySkillCooldown(entity: Entity, skillId: string): { currentCd: number } | null {
  const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
  const activeSkill = activeSkills?.skills.find(sk => sk.id === skillId);
  if (activeSkill) return activeSkill;

  const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
  if (!skill || skill.id !== skillId) return null;
  return skill;
}

function getEntitySkillComponent(entity: Entity, skillId: string): SkillComponent | null {
  const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
  return skill?.id === skillId ? skill : null;
}

function hasLivingTarget(entity: Entity): boolean {
  const targetId = ecs.getComponent<TargetComponent>(entity, 'target')?.targetId;
  if (!targetId) return false;
  const target = ecs.getEntity(targetId);
  const health = target ? ecs.getComponent<HealthComponent>(target, 'health') : null;
  return !!health && health.current > 0;
}

function hasLivingAlly(entity: Entity, includeSelf = true): boolean {
  const faction = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
  if (!faction) return false;
  return ecs.getEntities().some(candidate => {
    if (!includeSelf && candidate.id === entity.id) return false;
    const candidateFaction = ecs.getComponent<FactionComponent>(candidate, 'faction')?.side;
    const health = ecs.getComponent<HealthComponent>(candidate, 'health');
    return candidateFaction === faction && !!health && health.current > 0;
  });
}

function getRuleActionSkillId(action: ActionBlock): string | null {
  return action.type === 'use_skill' && action.param?.type === 'skill_id'
    ? action.param.value
    : null;
}

function getActionRank(entity: Entity, action: ActionBlock): ActionRank {
  if (action.type === 'wait') return 'wait';
  if (action.type === 'attack') return 'basic_attack';

  const skillId = getRuleActionSkillId(action);
  if (!skillId) return 'offense_skill';
  const skill = getEntitySkillComponent(entity, skillId);
  const tags = skill?.tags ?? [];
  const supportSkillIds = new Set(['ally_heal', 'faith_shield']);
  const defenseSkillIds = new Set(['taunt', 'cover_ally', 'bone_guard']);

  if (skill?.type === 'heal' || tags.includes('heal') || supportSkillIds.has(skillId)) return 'urgent_support';
  if (
    skill?.type === 'taunt' ||
    skill?.type === 'buff' ||
    tags.includes('taunt') ||
    tags.includes('buff') ||
    defenseSkillIds.has(skillId)
  ) {
    return 'defense_control';
  }
  return 'offense_skill';
}

const ACTION_RANK_SCORE: Record<ActionRank, number> = {
  urgent_support: 5,
  defense_control: 4,
  offense_skill: 3,
  basic_attack: 2,
  wait: 1,
};

// ── Логика скрипта ───────────────────────────────────────────────────────────

export function isSwitchAction(type: ActionType): boolean {
  return type === 'switch_target';
}

class ScriptEngine {
  private entityScripts: Map<string, CharacterScript> = new Map();
  private entityActiveRuleId: Map<string, string | null> = new Map();
  private entityLastPath: Map<string, EvalStep[]> = new Map();
  private entitySelectedPriorityId: Map<string, string | null> = new Map();
  private entityPriorityPath: Map<string, EvalStep[]> = new Map();
  private entityLastDebug: Map<string, ScriptEvaluationDebug> = new Map();
  private recentlyAttackedIds: Set<string> = new Set();
  private running = false;

  isRunning(): boolean { return this.running; }
  start() { this.running = true; }
  stop() {
    this.running = false;
    this.entityActiveRuleId.clear();
    this.entityLastPath.clear();
    this.entitySelectedPriorityId.clear();
    this.entityPriorityPath.clear();
    this.entityLastDebug.clear();
  }

  markAttacked(entityId: string) { this.recentlyAttackedIds.add(entityId); }
  clearAttackedThisTick() { this.recentlyAttackedIds.clear(); }

  setEntityRules(entityId: string, script: CharacterScriptInput) {
    this.entityScripts.set(entityId, normalizeCharacterScript(script));
  }
  getEntityRules(entityId: string): CharacterScript {
    return cloneCharacterScript(this.entityScripts.get(entityId) ?? createLegacyScript([]));
  }
  getActiveRuleId(entityId: string): string | null { return this.entityActiveRuleId.get(entityId) ?? null; }
  getLastEvaluatedPath(entityId: string): EvalStep[] { return this.entityLastPath.get(entityId) ?? []; }
  getSelectedPriorityId(entityId: string): string | null { return this.entitySelectedPriorityId.get(entityId) ?? null; }
  getLastPriorityPath(entityId: string): EvalStep[] { return this.entityPriorityPath.get(entityId) ?? []; }
  getLastEvaluationDebug(entityId: string): ScriptEvaluationDebug | null { return this.entityLastDebug.get(entityId) ?? null; }

  clearAll() {
    this.entityScripts.clear();
    this.entityActiveRuleId.clear();
    this.entityLastPath.clear();
    this.entitySelectedPriorityId.clear();
    this.entityPriorityPath.clear();
    this.entityLastDebug.clear();
  }

  evaluateScript(entityId: string): ScriptAction | null {
    if (!this.running) return null;
    const script = this.entityScripts.get(entityId);
    if (!script) return null;
    if (!ecs.getEntity(entityId)) return null;
    if (isParallelScript(script)) return this.evaluateParallelScript(entityId, script);
    if (isPriorityScript(script)) return this.evaluatePriorityScript(entityId, script);
    return this.evaluateLegacyScript(entityId, script.rules);
  }

  private evaluateParallelScript(entityId: string, script: ParallelCharacterScript): ScriptAction | null {
    const prevActiveId = this.entityActiveRuleId.get(entityId) ?? null;
    this.entityActiveRuleId.set(entityId, null);
    const priorityResult = this.resolvePriorityTarget(entityId, script.targetPriorities);
    const ruleSteps: EvalStep[] = [];
    const matchedRuleIds: string[] = [];
    const candidateActions: ActionCandidateDebug[] = [];

    for (const rule of script.rules) {
      if (!rule.enabled) continue;
      const { met, reason, matchedEnemyId } = this.checkRuleConditionsWithMatch(entityId, rule);
      ruleSteps.push({ ruleId: rule.id, conditionMet: met, failReason: met ? null : reason });
      if (!met) continue;
      matchedRuleIds.push(rule.id);
      candidateActions.push(this.createActionCandidate(entityId, rule, matchedEnemyId));
    }

    const executableCandidates = candidateActions.filter(candidate => candidate.executable);
    let selectedAction: ActionCandidateDebug | null = null;
    for (const candidate of executableCandidates) {
      if (!selectedAction || ACTION_RANK_SCORE[candidate.actionRank] > ACTION_RANK_SCORE[selectedAction.actionRank]) {
        selectedAction = candidate;
      }
    }

    const rejectedCandidates: RejectedCandidateDebug[] = [];
    for (const candidate of candidateActions) {
      if (!candidate.executable) {
        rejectedCandidates.push({
          ruleId: candidate.ruleId,
          reason: candidate.reason ?? 'no_valid_target',
        });
        continue;
      }
      if (!selectedAction || candidate.ruleId === selectedAction.ruleId) continue;
      const reason = ACTION_RANK_SCORE[candidate.actionRank] === ACTION_RANK_SCORE[selectedAction.actionRank]
        ? 'same_rank_tie_by_rule_order'
        : 'higher_priority_action';
      candidate.reason = reason;
      rejectedCandidates.push({ ruleId: candidate.ruleId, reason });
    }

    const arbitrationReason = selectedAction
      ? (selectedAction.action.type === 'wait' ? 'wait_fallback' : 'selected')
      : null;

    this.entityLastPath.set(entityId, ruleSteps);
    this.entityActiveRuleId.set(entityId, selectedAction?.ruleId ?? null);
    this.entityLastDebug.set(entityId, {
      schemaVersion: 3,
      scriptVersion: 3,
      compatMode: false,
      selectedPriorityId: priorityResult.selectedPriorityId,
      selectedTargetId: priorityResult.selectedTargetId,
      selectedTargetName: priorityResult.selectedTargetName,
      prioritySteps: priorityResult.path,
      ruleSteps,
      matchedRuleIds,
      candidateActions,
      selectedAction,
      arbitrationReason,
      rejectedCandidates,
    });

    if (!selectedAction) {
      if (script.rules.some(rule => rule.enabled && !isSwitchAction(rule.action.type))) {
        combatStats.recordScriptSilence(entityId);
      }
      return null;
    }

    if (selectedAction.ruleId !== prevActiveId && selectedAction.action.type !== 'switch_target') {
      const ent = ecs.getEntity(entityId);
      const name = ent ? (ecs.getComponent<NameComponent>(ent, 'name')?.name ?? entityId) : entityId;
      const rule = script.rules.find(candidate => candidate.id === selectedAction?.ruleId);
      if (rule) combatLog.add('script', `[${name}] ${getRuleLabel(rule)}`);
    }
    if (selectedAction.action.type !== 'wait') {
      combatStats.recordScriptFiring(entityId);
    }
    return {
      type: selectedAction.action.type,
      param: selectedAction.action.param,
      ruleId: selectedAction.ruleId,
      targetId: selectedAction.targetId ?? null,
    };
  }

  private createActionCandidate(entityId: string, rule: Rule, conditionTargetId: string | null = null): ActionCandidateDebug {
    const entity = ecs.getEntity(entityId);
    const fallback = (reason: ActionArbitrationReason, rank: ActionRank = 'offense_skill'): ActionCandidateDebug => ({
      ruleId: rule.id,
      action: rule.action,
      actionRank: rank,
      executable: false,
      targetId: null,
      reason,
    });
    if (!entity) return fallback('no_valid_target');

    const rank = getActionRank(entity, rule.action);
    const canonicalTargetId = ecs.getComponent<TargetComponent>(entity, 'target')?.targetId ?? null;

    const resolveConditionTarget = (): string | null => {
      if (!conditionTargetId) return null;
      const condTarget = ecs.getEntity(conditionTargetId);
      if (!condTarget) return null;
      const hp = ecs.getComponent<HealthComponent>(condTarget, 'health');
      if (!hp || hp.current <= 0) return null;
      return conditionTargetId;
    };

    if (rule.action.type === 'switch_target') return fallback('switch_target_unsupported_v3', rank);
    if (rule.action.type === 'wait') {
      return { ruleId: rule.id, action: rule.action, actionRank: rank, executable: true, targetId: null };
    }
    if (rule.action.type === 'attack') {
      const targetId = resolveConditionTarget() ?? canonicalTargetId;
      if (!targetId) return fallback('no_valid_target', rank);
      const cooldown = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
      if (!cooldown || cooldown.current > 0) return fallback('basic_attack_on_cooldown', rank);
      return { ruleId: rule.id, action: rule.action, actionRank: rank, executable: true, targetId };
    }

    const skillId = getRuleActionSkillId(rule.action);
    if (!skillId) return fallback('skill_unavailable', rank);
    const skillCooldown = getEntitySkillCooldown(entity, skillId);
    if (!skillCooldown) return fallback('skill_unavailable', rank);
    if (skillCooldown.currentCd > 0) return fallback('skill_on_cooldown', rank);

    const skill = getEntitySkillComponent(entity, skillId);
    const isEnemyTargetSkill = !skill || skill.targetType === 'enemy' || skill.targetType === 'all_enemies';
    if (isEnemyTargetSkill) {
      const targetId = resolveConditionTarget() ?? canonicalTargetId;
      if (!targetId) return fallback('no_valid_target', rank);
      return { ruleId: rule.id, action: rule.action, actionRank: rank, executable: true, targetId };
    }
    if (skill) {
      if (skill.targetType === 'ally' || skill.targetType === 'lowest_hp_ally') {
        if (!hasLivingAlly(entity, skill.targetType !== 'ally')) {
          return fallback('no_valid_target', rank);
        }
        return { ruleId: rule.id, action: rule.action, actionRank: rank, executable: true, targetId: canonicalTargetId };
      }
    } else if (!hasLivingTarget(entity)) {
      return fallback('no_valid_target', rank);
    }

    return { ruleId: rule.id, action: rule.action, actionRank: rank, executable: true, targetId: canonicalTargetId };
  }

  private evaluatePriorityScript(entityId: string, script: PriorityCharacterScript): ScriptAction | null {
    const prevActiveId = this.entityActiveRuleId.get(entityId) ?? null;
    this.entityActiveRuleId.set(entityId, null);
    this.entitySelectedPriorityId.set(entityId, null);
    this.entityLastDebug.delete(entityId);
    this.resolvePriorityTarget(entityId, script.targetPriorities);
    return this.evaluateActionRules(entityId, script.rules, prevActiveId);
  }

  private evaluateLegacyScript(entityId: string, rules: Rule[]): ScriptAction | null {
    const prevActiveId = this.entityActiveRuleId.get(entityId) ?? null;
    this.entityActiveRuleId.set(entityId, null);
    this.entitySelectedPriorityId.set(entityId, null);
    this.entityPriorityPath.set(entityId, []);
    this.entityLastDebug.delete(entityId);

    // Проход 1: switch-правила применяются напрямую к ECS; кэшируем результаты условий
    const switchResults = new Map<string, boolean>();
    const switchReasons = new Map<string, string | null>();
    let lastSwitchRuleId: string | null = null;
    for (const rule of rules) {
      if (!rule.enabled || !isSwitchAction(rule.action.type)) continue;
      const { met, reason } = this.checkRuleConditionsDetailed(entityId, rule);
      switchResults.set(rule.id, met);
      switchReasons.set(rule.id, reason);
      if (met) {
        this.applyTargetSwitch(entityId, rule.action);
        lastSwitchRuleId = rule.id;
      }
    }

    return this.evaluateActionRules(entityId, rules, prevActiveId, switchResults, switchReasons, lastSwitchRuleId);
  }

  private evaluateActionRules(
    entityId: string,
    rules: Rule[],
    prevActiveId: string | null,
    switchResults?: Map<string, boolean>,
    switchReasons?: Map<string, string | null>,
    lastSwitchRuleId: string | null = null,
  ): ScriptAction | null {
    const path: EvalStep[] = [];
    for (const rule of rules) {
      if (!rule.enabled) continue;
      if (isSwitchAction(rule.action.type)) {
        const conditionMet = switchResults?.get(rule.id) ?? false;
        path.push({ ruleId: rule.id, conditionMet, failReason: conditionMet ? null : (switchReasons?.get(rule.id) ?? null) });
        continue;
      }
      const { met, reason } = this.checkRuleConditionsDetailed(entityId, rule);
      path.push({ ruleId: rule.id, conditionMet: met, failReason: met ? null : reason });
      if (met) {
        this.entityActiveRuleId.set(entityId, rule.id);
        this.entityLastPath.set(entityId, path);
        if (rule.id !== prevActiveId && rule.action.type !== 'switch_target') {
          const ent = ecs.getEntity(entityId);
          const name = ent ? (ecs.getComponent<NameComponent>(ent, 'name')?.name ?? entityId) : entityId;
          combatLog.add('script', `[${name}] ${getRuleLabel(rule)}`);
        }
        if (rule.action.type !== 'wait' && rule.action.type !== 'switch_target') {
          combatStats.recordScriptFiring(entityId);
        }
        return { type: rule.action.type, param: rule.action.param, ruleId: rule.id };
      }
    }

    this.entityLastPath.set(entityId, path);
    if (lastSwitchRuleId) this.entityActiveRuleId.set(entityId, lastSwitchRuleId);
    // Ни одно action-правило не сработало — молчание скрипта
    const hasActionRules = (rules ?? []).some(r => r.enabled && !isSwitchAction(r.action.type));
    if (hasActionRules) combatStats.recordScriptSilence(entityId);
    return null;
  }

  private getLivingEnemies(): Entity[] {
    return ecs.getEntities().filter((enemy) => {
      const faction = ecs.getComponent<FactionComponent>(enemy, 'faction');
      const health = ecs.getComponent<HealthComponent>(enemy, 'health');
      return faction?.side === 'enemy' && !!health && health.current > 0;
    });
  }

  private resolvePriorityTarget(entityId: string, priorities: TargetPriorityRule[]): {
    path: EvalStep[];
    selectedPriorityId: string | null;
    selectedTargetId: string | null;
    selectedTargetName: string | null;
  } {
    const path: EvalStep[] = [];
    const entity = ecs.getEntity(entityId);
    const target = entity ? ecs.getComponent<TargetComponent>(entity, 'target') : null;
    const livingEnemies = this.getLivingEnemies();
    const currentTargetId = target?.targetId ?? null;
    let matchedPriorityId: string | null = null;
    let matchedTarget: Entity | null = null;

    for (const priority of priorities) {
      if (!priority.enabled) continue;
      const candidate = this.resolveTargetSelector(priority.selector, livingEnemies, currentTargetId);
      const conditionMet = !!candidate;
      path.push({
        ruleId: priority.id,
        conditionMet,
        failReason: conditionMet ? null : 'нет подходящей цели',
      });
      if (!matchedTarget && candidate) {
        matchedTarget = candidate;
        matchedPriorityId = priority.id;
      }
    }

    if (!matchedTarget) {
      matchedTarget = this.resolveTargetSelector({ type: 'target_priority', value: 'any' }, livingEnemies, currentTargetId);
    }

    if (target) target.targetId = matchedTarget?.id ?? null;
    const selectedTargetName = matchedTarget
      ? ecs.getComponent<NameComponent>(matchedTarget, 'name')?.name ?? null
      : null;
    this.entitySelectedPriorityId.set(entityId, matchedPriorityId);
    this.entityPriorityPath.set(entityId, path);
    return {
      path,
      selectedPriorityId: matchedPriorityId,
      selectedTargetId: matchedTarget?.id ?? null,
      selectedTargetName,
    };
  }

  private resolveTargetSelector(
    selector: TargetPrioritySelector,
    livingEnemies: Entity[] = this.getLivingEnemies(),
    currentTargetId: string | null = null,
  ): Entity | null {
    if (livingEnemies.length === 0) return null;
    const byMinHp = (predicate: (enemy: Entity) => boolean): Entity | null => {
      let best: Entity | null = null;
      let minHp = Infinity;
      for (const enemy of livingEnemies) {
        const health = ecs.getComponent<HealthComponent>(enemy, 'health');
        if (!health || !predicate(enemy) || health.current >= minHp) continue;
        minHp = health.current;
        best = enemy;
      }
      return best;
    };

    switch (selector.type) {
      case 'target_priority':
        if (selector.value === 'any') {
          const currentTarget = currentTargetId ? livingEnemies.find(enemy => enemy.id === currentTargetId) : null;
          return currentTarget ?? livingEnemies[0] ?? null;
        }
        return livingEnemies.reduce<Entity | null>((best, enemy) => {
          const health = ecs.getComponent<HealthComponent>(enemy, 'health');
          if (!health) return best;
          if (!best) return enemy;
          const bestHealth = ecs.getComponent<HealthComponent>(best, 'health');
          if (!bestHealth) return enemy;
          if (selector.value === 'lowest_hp') return health.current < bestHealth.current ? enemy : best;
          return health.current > bestHealth.current ? enemy : best;
        }, null);
      case 'enemy_class':
        return byMinHp((enemy) => ecs.getComponent<CharacterClassComponent>(enemy, 'characterClass')?.characterClass === selector.value);
      case 'enemy_name':
        return byMinHp((enemy) => ecs.getComponent<NameComponent>(enemy, 'name')?.name === selector.value);
      case 'applies_status':
        return byMinHp((enemy) => enemyAppliesStatus(ecs.getComponent<SkillComponent>(enemy, 'skill'), selector.value));
      case 'attack_type':
        return byMinHp((enemy) => ecs.getComponent<CharacterClassComponent>(enemy, 'characterClass')?.attackType === selector.value);
      case 'skill_tag':
        return byMinHp((enemy) => ecs.getComponent<SkillComponent>(enemy, 'skill')?.tags?.includes(selector.value) ?? false);
      case 'status_effect':
        return byMinHp((enemy) => enemyHasStatus(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects'), selector.value));
    }
  }

  private checkRuleConditionsDetailed(entityId: string, rule: Rule): { met: boolean; reason: string | null } {
    for (const condition of getRuleConditions(rule)) {
      const result = this.checkConditionDetailed(entityId, condition);
      if (!result.met) return result;
    }
    return { met: true, reason: null };
  }

  private checkRuleConditionsWithMatch(entityId: string, rule: Rule): { met: boolean; reason: string | null; matchedEnemyId: string | null } {
    let matchedEnemyId: string | null = null;
    for (const condition of getRuleConditions(rule)) {
      const result = this.checkConditionWithMatchDetailed(entityId, condition);
      if (!result.met) return { met: false, reason: result.reason, matchedEnemyId: null };
      if (result.matchedEntityId && !matchedEnemyId) matchedEnemyId = result.matchedEntityId;
    }
    return { met: true, reason: null, matchedEnemyId };
  }

  private applyTargetSwitch(entityId: string, action: ActionBlock) {
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    const tc = ecs.getComponent<TargetComponent>(entity, 'target');
    if (!tc) return;
    const selector = targetPriorityFromActionParam(action.param);
    if (!selector) return;
    const nextTarget = this.resolveTargetSelector(selector, this.getLivingEnemies(), tc.targetId);
    if (nextTarget) tc.targetId = nextTarget.id;
  }

  checkCondition(entityId: string, cond: ConditionBlock): boolean {
    return this.checkConditionDetailed(entityId, cond).met;
  }

  private checkConditionWithMatchDetailed(entityId: string, cond: ConditionBlock): { met: boolean; reason: string | null; matchedEntityId: string | null } {
    if (cond.subject !== 'any_enemy') {
      const result = this.checkConditionDetailed(entityId, cond);
      return { met: result.met, reason: result.reason, matchedEntityId: null };
    }
    const matched = this.findAnyEnemyMatch(cond);
    if (!matched) {
      const reason = this.anyEnemyFailReason(cond);
      return { met: false, reason, matchedEntityId: null };
    }
    return { met: true, reason: null, matchedEntityId: matched };
  }

  private findAnyEnemyMatch(cond: ConditionBlock): string | null {
    const cls = cond.param?.type === 'enemy_class' ? cond.param.value : null;
    const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
    const tag = cond.param?.type === 'skill_tag' ? cond.param.value : null;
    const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
    const attackTypeVal = cond.param?.type === 'attack_type' ? cond.param.value : null;
    for (const e of ecs.getEntities()) {
      const f = ecs.getComponent<FactionComponent>(e, 'faction');
      const h = ecs.getComponent<HealthComponent>(e, 'health');
      if (f?.side !== 'enemy' || !h || h.current <= 0) continue;
      if (cond.predicate === 'has_class') { const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass'); if (cc?.characterClass === cls) return e.id; continue; }
      if (cond.predicate === 'hp_below') { if ((h.current / h.max) * 100 < pct) return e.id; continue; }
      if (cond.predicate === 'has_skill_tag') { const skill = ecs.getComponent<SkillComponent>(e, 'skill'); if (skill?.tags?.includes(tag as SkillTag) ?? false) return e.id; continue; }
      if (cond.predicate === 'applies_status') { const skill = ecs.getComponent<SkillComponent>(e, 'skill'); if (enemyAppliesStatus(skill, statusVal)) return e.id; continue; }
      if (cond.predicate === 'has_status') { const se = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects'); if (enemyHasStatus(se, statusVal)) return e.id; continue; }
      if (cond.predicate === 'has_attack_type') { const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass'); if (cc?.attackType === attackTypeVal) return e.id; continue; }
      if (cond.predicate === 'exists') return e.id;
    }
    return null;
  }

  private anyEnemyFailReason(cond: ConditionBlock): string {
    if (cond.predicate === 'exists') return 'нет живых врагов';
    if (cond.predicate === 'hp_below') { const pct = cond.param?.type === 'percentage' ? cond.param.value : 50; return `нет с HP < ${pct}%`; }
    if (cond.predicate === 'has_class') return 'нет нужного класса';
    if (cond.predicate === 'has_skill_tag') return 'нет с таким умением';
    if (cond.predicate === 'applies_status') return 'нет с таким эффектом';
    if (cond.predicate === 'has_status') return 'нет под эффектом';
    if (cond.predicate === 'has_attack_type') return 'нет с таким типом';
    return 'условие не выполнено';
  }

  private checkConditionDetailed(entityId: string, cond: ConditionBlock): { met: boolean; reason: string | null } {
    const ok  = (): { met: boolean; reason: string | null } => ({ met: true,  reason: null });
    const fail = (reason: string): { met: boolean; reason: string | null } => ({ met: false, reason });

    const entity = ecs.getEntity(entityId);
    if (!entity) return fail('сущность не найдена');

    switch (cond.subject) {
      case 'skill': {
        const skillId = cond.param?.type === 'skill_id' ? cond.param.value : null;
        if (!skillId) return fail('скилл не выбран');
        const skillCooldown = getEntitySkillCooldown(entity, skillId);
        if (!skillCooldown) return fail('скилл не найден');
        if (cond.predicate === 'is_ready') {
          return skillCooldown.currentCd <= 0 ? ok() : fail(`КД ${skillCooldown.currentCd.toFixed(1)}с`);
        }
        if (cond.predicate === 'is_recharging') {
          return skillCooldown.currentCd > 0 ? ok() : fail('скилл готов');
        }
        return fail('неизвестный предикат');
      }

      case 'current_enemy': {
        const tc = ecs.getComponent<TargetComponent>(entity, 'target');
        const targetId = tc?.targetId;
        if (!targetId) return fail('нет цели');
        const target = ecs.getEntity(targetId);
        if (!target) return fail('цель не найдена');
        const hp = ecs.getComponent<HealthComponent>(target, 'health');
        if (!hp || hp.current <= 0) return fail('цель мертва');

        if (cond.predicate === 'exists') return ok();
        if (cond.predicate === 'hp_below') {
          const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
          const cur = Math.round((hp.current / hp.max) * 100);
          return cur < pct ? ok() : fail(`HP ${cur}% ≥ ${pct}%`);
        }
        if (cond.predicate === 'hp_above') {
          const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
          const cur = Math.round((hp.current / hp.max) * 100);
          return cur > pct ? ok() : fail(`HP ${cur}% ≤ ${pct}%`);
        }
        if (cond.predicate === 'has_class') {
          const cls = cond.param?.type === 'enemy_class' ? cond.param.value : null;
          const cc = ecs.getComponent<CharacterClassComponent>(target, 'characterClass');
          return cc?.characterClass === cls ? ok() : fail(`класс: ${cc?.characterClass ?? '?'}`);
        }
        if (cond.predicate === 'has_skill_tag') {
          const tag = cond.param?.type === 'skill_tag' ? cond.param.value : null;
          if (!tag) { console.warn('[script] has_skill_tag: skill_tag param is missing'); return fail('тег не выбран'); }
          const skill = ecs.getComponent<SkillComponent>(target, 'skill');
          return (skill?.tags?.includes(tag) ?? false) ? ok() : fail('нет умения');
        }
        if (cond.predicate === 'applies_status') {
          const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
          if (!statusVal) { console.warn('[script] applies_status: status_effect param is missing'); return fail('эффект не выбран'); }
          const skill = ecs.getComponent<SkillComponent>(target, 'skill');
          return enemyAppliesStatus(skill, statusVal) ? ok() : fail('не накладывает');
        }
        if (cond.predicate === 'has_status') {
          const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
          if (!statusVal) { console.warn('[script] has_status: status_effect param is missing'); return fail('эффект не выбран'); }
          const se = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
          return enemyHasStatus(se, statusVal) ? ok() : fail('нет эффекта');
        }
        if (cond.predicate === 'has_attack_type') {
          const at = cond.param?.type === 'attack_type' ? cond.param.value : null;
          if (!at) { console.warn('[script] has_attack_type: attack_type param is missing'); return fail('тип не выбран'); }
          const cc = ecs.getComponent<CharacterClassComponent>(target, 'characterClass');
          if (!cc) { console.warn(`[script] has_attack_type: target ${targetId} has no characterClass component`); return fail('нет типа атаки'); }
          return cc.attackType === at ? ok() : fail(`атака: ${cc.attackType ?? '?'}`);
        }
        return fail('неизвестный предикат');
      }

      case 'any_enemy': {
        const cls = cond.param?.type === 'enemy_class' ? cond.param.value : null;
        const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
        const tag = cond.param?.type === 'skill_tag' ? cond.param.value : null;
        const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
        const attackTypeVal = cond.param?.type === 'attack_type' ? cond.param.value : null;
        if (cond.predicate === 'has_skill_tag' && !tag) { console.warn('[script] has_skill_tag: skill_tag param is missing'); return fail('тег не выбран'); }
        if (cond.predicate === 'applies_status' && !statusVal) { console.warn('[script] applies_status: status_effect param is missing'); return fail('эффект не выбран'); }
        if (cond.predicate === 'has_status' && !statusVal) { console.warn('[script] has_status: status_effect param is missing'); return fail('эффект не выбран'); }
        if (cond.predicate === 'has_attack_type' && !attackTypeVal) { console.warn('[script] has_attack_type: attack_type param is missing'); return fail('тип не выбран'); }
        const met = ecs.getEntities().some(e => {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          if (f?.side !== 'enemy' || !h || h.current <= 0) return false;
          if (cond.predicate === 'has_class') { const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass'); return cc?.characterClass === cls; }
          if (cond.predicate === 'hp_below') return (h.current / h.max) * 100 < pct;
          if (cond.predicate === 'has_skill_tag') { const skill = ecs.getComponent<SkillComponent>(e, 'skill'); return skill?.tags?.includes(tag as SkillTag) ?? false; }
          if (cond.predicate === 'applies_status') { const skill = ecs.getComponent<SkillComponent>(e, 'skill'); return enemyAppliesStatus(skill, statusVal); }
          if (cond.predicate === 'has_status') { const se = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects'); return enemyHasStatus(se, statusVal); }
          if (cond.predicate === 'has_attack_type') { const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass'); return cc?.attackType === attackTypeVal; }
          if (cond.predicate === 'exists') return true;
          return false;
        });
        if (met) return ok();
        if (cond.predicate === 'exists') return fail('нет живых врагов');
        if (cond.predicate === 'hp_below') return fail(`нет с HP < ${pct}%`);
        if (cond.predicate === 'has_class') return fail('нет нужного класса');
        if (cond.predicate === 'has_skill_tag') return fail('нет с таким умением');
        if (cond.predicate === 'applies_status') return fail('нет с таким эффектом');
        if (cond.predicate === 'has_status') return fail('нет под эффектом');
        if (cond.predicate === 'has_attack_type') return fail('нет с таким типом');
        return fail('условие не выполнено');
      }

      case 'ally': {
        const myFaction = ecs.getComponent<FactionComponent>(entity, 'faction');
        const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
        const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
        if (cond.predicate === 'has_status' && !statusVal) { console.warn('[script] has_status: status_effect param is missing'); return fail('эффект не выбран'); }
        const met = ecs.getEntities().some(e => {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          if (f?.side !== myFaction?.side || !h || h.current <= 0) return false;
          if (cond.predicate === 'hp_below') return (h.current / h.max) * 100 < pct;
          if (cond.predicate === 'hp_above') return (h.current / h.max) * 100 > pct;
          if (cond.predicate === 'has_status') { const se = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects'); return se?.effects.some(ef => ef.type === statusVal) ?? false; }
          return false;
        });
        if (met) return ok();
        if (cond.predicate === 'hp_below') return fail(`нет с HP < ${pct}%`);
        if (cond.predicate === 'hp_above') return fail(`нет с HP > ${pct}%`);
        if (cond.predicate === 'has_status') return fail('нет под эффектом');
        return fail('условие не выполнено');
      }

      case 'self': {
        const hp = ecs.getComponent<HealthComponent>(entity, 'health');
        if (!hp) return fail('нет HP');
        const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
        const cur = Math.round((hp.current / hp.max) * 100);
        if (cond.predicate === 'hp_below') return cur < pct ? ok() : fail(`HP ${cur}% ≥ ${pct}%`);
        if (cond.predicate === 'hp_above') return cur > pct ? ok() : fail(`HP ${cur}% ≤ ${pct}%`);
        if (cond.predicate === 'has_status') {
          const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
          if (!statusVal) { console.warn('[script] has_status: status_effect param is missing'); return fail('эффект не выбран'); }
          const se = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
          return (se?.effects.some(e => e.type === statusVal) ?? false) ? ok() : fail('нет эффекта');
        }
        return fail('неизвестный предикат');
      }
    }
  }
}

export const scriptEngine = new ScriptEngine();
