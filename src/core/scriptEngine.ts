import { ecs, Entity } from './ecs';
import {
  HealthComponent, TargetComponent,
  FactionComponent, ActiveSkillsComponent, SkillComponent,
  CharacterClassComponent, CharacterClass, SkillTag,
  StatusEffect, StatusEffectsComponent, AttackType,
  NameComponent,
} from './components';
import { combatLog } from './combatLog';
import { combatStats } from './combatStats';
import { getUnlockHint, getUnlockedSkills, isUnlocked, SKILL_UNLOCK_KEYS } from './skillTree';
import { roster } from './roster';

// ── Блочная грамматика: типы ─────────────────────────────────────────────────

export type ConditionSubject = 'skill' | 'current_enemy' | 'any_enemy' | 'ally' | 'self';

export type ConditionPredicate =
  | 'is_ready'      // subject=skill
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
  | { type: 'target_priority'; value: 'lowest_hp' | 'highest_hp' }
  | { type: 'enemy_name'; value: string }
  | { type: 'applies_status'; value: StatusEffect }
  | { type: 'attack_type'; value: AttackType }
  | { type: 'status_effect'; value: StatusEffect }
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

export interface ScriptAction {
  type: ActionType;
  param: ActionParam;
  ruleId: string;
}

export interface EvalStep {
  ruleId: string;
  conditionMet: boolean;
  failReason: string | null;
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
    { id: 'precise_shot', name: 'Точный выстрел', icon: '🎯', cooldown: 8, description: '250% ATK по текущей цели' },
    { id: 'volley',       name: 'Залп',           icon: '💥', cooldown: 12, description: '80% ATK по всем врагам' },
  ],
  healer: [
    { id: 'ally_heal', name: 'Лечение',    icon: '💚', cooldown: 4, description: 'Лечит союзника с наименьшим HP' },
  ],
  paladin: [
    { id: 'taunt', name: 'Провокация', icon: '🛡️', cooldown: 6, description: 'Переводит атаки врагов на Эйтана' },
  ],
  zara: [
    { id: 'ember_bolt', name: 'Ядовитый болт', icon: '🧪', cooldown: 5, description: 'Накладывает poison на текущую цель' },
  ],
  kaios: [
    { id: 'frenzy_strike', name: 'Яростный удар', icon: '🪓', cooldown: 5, description: 'Сильный удар с лечением при низком HP' },
  ],
  grim: [
    { id: 'bone_guard', name: 'Костяной страж', icon: '💀', cooldown: 9, description: 'Призывает миньона, принимающего урон' },
  ],
};

export const SKILL_DISPLAY_NAMES: Record<string, string> = {
  precise_shot: 'Точный выстрел',
  volley: 'Залп',
  ally_heal: 'Лечение',
  taunt: 'Провокация',
  ember_bolt: 'Ядовитый болт',
  frenzy_strike: 'Яростный удар',
  bone_guard: 'Костяной страж',
  mark: 'Отметить цель',
  shrapnel: 'Осколки',
  faith_shield: 'Щит веры',
  cover_ally: 'Прикрыть',
  firestorm: 'Огненный ливень',
  blood_cleave: 'Кровавый разлом',
  weakening_hex: 'Печать упадка',
  heal_ally: 'Лечение союзника',
  status_stun: 'Оглушающий удар',
  status_burn: 'Огненный удар',
  rally_swamp: 'Болотный клич',
  cave_summon: 'Призыв миньона',
  lava_shield: 'Лавовый щит',
  boss_burn: 'Пламя маршала',
  boss_summon: 'Костяной призыв',
  boss_poison: 'Ядовитый выброс',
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
  skill:         [{ value: 'is_ready',  label: 'готов' }],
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
  { value: 'attack',        label: 'Атаковать' },
  { value: 'use_skill',     label: 'Использовать скилл' },
  { value: 'switch_target', label: 'Сменить цель' },
  { value: 'wait',          label: 'Ждать' },
];

const BASE_SWITCH_TARGET_PARAM_OPTIONS: Array<{ key: string; label: string; param: ActionParam }> = [
  { key: 'lowest_hp',  label: 'Мин. HP',  param: { type: 'target_priority', value: 'lowest_hp' } },
  { key: 'highest_hp', label: 'Макс. HP', param: { type: 'target_priority', value: 'highest_hp' } },
  { key: 'warrior',    label: 'Воин',     param: { type: 'enemy_class',     value: 'warrior' } },
  { key: 'mage',       label: 'Маг',      param: { type: 'enemy_class',     value: 'mage' } },
  { key: 'support',    label: 'Саппорт',  param: { type: 'enemy_class',     value: 'support' } },
  { key: 'archer',     label: 'Лучник',   param: { type: 'enemy_class',     value: 'archer' } },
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
    return `${name} готов`;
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
    is_ready: 'готов', exists: 'существует', has_class: 'класс',
    hp_below: 'HP <', hp_above: 'HP >', has_skill_tag: 'умеет', applies_status: 'накладывает',
    has_status: 'под эффектом', has_attack_type: 'тип атаки',
  };
  const predLabel = predLabels[cond.predicate] ?? cond.predicate;

  return `${subjLabel} ${predLabel}${paramLabel ? ' ' + paramLabel : ''}`;
}

export function getActionLabel(action: ActionBlock, charId?: string): string {
  switch (action.type) {
    case 'attack': return 'Атаковать';
    case 'wait':   return 'Ждать';
    case 'use_skill': {
      const skillId = action.param?.type === 'skill_id' ? action.param.value : '';
      const def = getCharacterSkillDefs(charId ?? '').find(s => s.id === skillId);
      return def ? `${def.icon} ${def.name}` : (skillId ? `Скилл ${skillId}` : '— выбрать скилл —');
    }
    case 'switch_target': {
      if (action.param?.type === 'target_priority') {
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
      if (action.param?.type === 'status_effect') {
        return `Цель → ${TARGET_STATUS_LABELS[action.param.value] ?? action.param.value}`;
      }
      return 'Сменить цель';
    }
  }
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

// ── Логика скрипта ───────────────────────────────────────────────────────────

export function isSwitchAction(type: ActionType): boolean {
  return type === 'switch_target';
}

class ScriptEngine {
  private entityRules: Map<string, Rule[]> = new Map();
  private entityActiveRuleId: Map<string, string | null> = new Map();
  private entityLastPath: Map<string, EvalStep[]> = new Map();
  private recentlyAttackedIds: Set<string> = new Set();
  private running = false;

  isRunning(): boolean { return this.running; }
  start() { this.running = true; }
  stop() { this.running = false; this.entityActiveRuleId.clear(); this.entityLastPath.clear(); }

  markAttacked(entityId: string) { this.recentlyAttackedIds.add(entityId); }
  clearAttackedThisTick() { this.recentlyAttackedIds.clear(); }

  setEntityRules(entityId: string, rules: Rule[]) { this.entityRules.set(entityId, rules); }
  getEntityRules(entityId: string): Rule[] { return this.entityRules.get(entityId) ?? []; }
  getActiveRuleId(entityId: string): string | null { return this.entityActiveRuleId.get(entityId) ?? null; }
  getLastEvaluatedPath(entityId: string): EvalStep[] { return this.entityLastPath.get(entityId) ?? []; }

  clearAll() {
    this.entityRules.clear();
    this.entityActiveRuleId.clear();
    this.entityLastPath.clear();
  }

  evaluateScript(entityId: string): ScriptAction | null {
    if (!this.running) return null;
    const rules = this.entityRules.get(entityId);
    if (!rules || rules.length === 0) return null;
    if (!ecs.getEntity(entityId)) return null;

    const prevActiveId = this.entityActiveRuleId.get(entityId) ?? null;
    this.entityActiveRuleId.set(entityId, null);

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

    // Проход 2: первое сработавшее action-правило; switch-правила берём из кэша
    const path: EvalStep[] = [];
    for (const rule of rules) {
      if (!rule.enabled) continue;
      if (isSwitchAction(rule.action.type)) {
        const conditionMet = switchResults.get(rule.id) ?? false;
        path.push({ ruleId: rule.id, conditionMet, failReason: conditionMet ? null : (switchReasons.get(rule.id) ?? null) });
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

  private checkRuleConditionsDetailed(entityId: string, rule: Rule): { met: boolean; reason: string | null } {
    for (const condition of getRuleConditions(rule)) {
      const result = this.checkConditionDetailed(entityId, condition);
      if (!result.met) return result;
    }
    return { met: true, reason: null };
  }

  private applyTargetSwitch(entityId: string, action: ActionBlock) {
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    const tc = ecs.getComponent<TargetComponent>(entity, 'target');
    if (!tc) return;

    const livingEnemies = ecs.getEntities().filter((enemy) => {
      const faction = ecs.getComponent<FactionComponent>(enemy, 'faction');
      const health = ecs.getComponent<HealthComponent>(enemy, 'health');
      return faction?.side === 'enemy' && !!health && health.current > 0;
    });

    if (action.param?.type === 'target_priority') {
      const findLowest = action.param.value === 'lowest_hp';
      let bestHp = findLowest ? Infinity : -Infinity;
      let best: Entity | null = null;
      for (const e of livingEnemies) {
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        if (!h) continue;
        if (findLowest ? h.current < bestHp : h.current > bestHp) {
          bestHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;

    } else if (action.param?.type === 'enemy_class') {
      const cls = action.param.value;
      let minHp = Infinity;
      let best: Entity | null = null;
      for (const e of livingEnemies) {
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
        if (cc?.characterClass === cls && h && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;
    } else if (action.param?.type === 'enemy_name') {
      let minHp = Infinity;
      let best: Entity | null = null;
      for (const e of livingEnemies) {
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        const name = ecs.getComponent<NameComponent>(e, 'name');
        if (name?.name === action.param.value && h && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;
    } else if (action.param?.type === 'applies_status') {
      let minHp = Infinity;
      let best: Entity | null = null;
      for (const e of livingEnemies) {
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        const skill = ecs.getComponent<SkillComponent>(e, 'skill');
        if (enemyAppliesStatus(skill, action.param.value) && h && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;
    } else if (action.param?.type === 'attack_type') {
      let minHp = Infinity;
      let best: Entity | null = null;
      for (const e of livingEnemies) {
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
        if (cc?.attackType === action.param.value && h && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;
    } else if (action.param?.type === 'status_effect') {
      let minHp = Infinity;
      let best: Entity | null = null;
      for (const e of livingEnemies) {
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        const statusEffects = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects');
        if (enemyHasStatus(statusEffects, action.param.value) && h && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;
    }
  }

  checkCondition(entityId: string, cond: ConditionBlock): boolean {
    return this.checkConditionDetailed(entityId, cond).met;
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
        const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
        const activeSkill = activeSkills?.skills.find(sk => sk.id === skillId);
        if (activeSkill) {
          const s = activeSkill;
          return s.currentCd <= 0 ? ok() : fail(`КД ${s.currentCd.toFixed(1)}с`);
        }
        const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
        if (!skill || skill.id !== skillId) return fail('скилл не найден');
        return skill.currentCd <= 0 ? ok() : fail(`КД ${skill.currentCd.toFixed(1)}с`);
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
