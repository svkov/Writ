import { ecs, Entity } from './ecs';
import {
  HealthComponent, TargetComponent, CooldownComponent,
  FactionComponent, ActiveSkillsComponent, SkillComponent,
  CharacterClassComponent, CharacterClass, SkillTag,
  StatusEffect, StatusEffectsComponent, AttackType,
} from './components';

// ── Блочная грамматика: типы ─────────────────────────────────────────────────

export type ConditionSubject = 'skill' | 'current_enemy' | 'any_enemy' | 'ally' | 'self';

export type ConditionPredicate =
  | 'is_ready'      // subject=skill
  | 'exists'        // subject=current_enemy, any_enemy
  | 'has_class'     // subject=current_enemy, any_enemy
  | 'hp_below'      // subject=current_enemy, any_enemy, ally, self
  | 'hp_above'      // subject=current_enemy, ally, self
  | 'has_skill_tag'   // subject=current_enemy, any_enemy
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
  action: ActionBlock;
  enabled: boolean;
}

export interface ScriptAction {
  type: ActionType;
  param: ActionParam;
  ruleId: string;
}

export interface EvalStep {
  ruleId: string;
  conditionMet: boolean;
}

// ── Определения скиллов (для UI редактора) ───────────────────────────────────

export interface SkillDef {
  id: string;
  name: string;
  icon: string;
  cooldown: number;
}

export const CHAR_SKILL_DEFS: Record<string, SkillDef[]> = {
  archer: [
    { id: 'precise_shot', name: 'Точный выстрел', icon: '🎯', cooldown: 8 },
    { id: 'volley',       name: 'Залп',           icon: '💥', cooldown: 12 },
  ],
  healer: [
    { id: 'ally_heal', name: 'Лечение',    icon: '💚', cooldown: 4 },
  ],
  paladin: [
    { id: 'taunt', name: 'Провокация', icon: '🛡️', cooldown: 6 },
  ],
};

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
    { value: 'has_status',       label: 'под эффектом' },
    { value: 'has_attack_type',  label: 'тип атаки' },
  ],
  any_enemy: [
    { value: 'exists',           label: 'существует' },
    { value: 'hp_below',         label: 'HP ниже' },
    { value: 'has_class',        label: 'класс' },
    { value: 'has_skill_tag',    label: 'умеет' },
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

export const SWITCH_TARGET_PARAM_OPTIONS: Array<{ key: string; label: string; param: ActionParam }> = [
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
];

export const ATTACK_TYPE_OPTIONS: Array<{ value: AttackType; label: string }> = [
  { value: 'melee',  label: 'Ближний бой' },
  { value: 'ranged', label: 'Дальний бой' },
  { value: 'magic',  label: 'Магия' },
];

// ── Лейблы для flow view ─────────────────────────────────────────────────────

const CLASS_LABELS: Record<CharacterClass, string> = {
  warrior: 'воин', mage: 'маг', support: 'саппорт', archer: 'лучник',
};

export function getConditionLabel(cond: ConditionBlock, charId?: string): string {
  if (cond.subject === 'skill') {
    const skillId = cond.param?.type === 'skill_id' ? cond.param.value : '';
    const skills = CHAR_SKILL_DEFS[charId ?? ''] ?? [];
    const def = skills.find(s => s.id === skillId);
    const name = def ? `${def.icon} ${def.name}` : (skillId || '?');
    return `${name} готов`;
  }

  const subjLabels: Record<ConditionSubject, string> = {
    current_enemy: 'Тек. враг', any_enemy: 'Любой враг', ally: 'Союзник', self: 'Я', skill: 'Скилл',
  };
  const subjLabel = subjLabels[cond.subject] ?? cond.subject;

  const TAG_LABELS: Record<SkillTag, string> = {
    heal: 'лечить', buff: 'усилять', debuff: 'ослаблять',
    aoe: 'AoE', taunt: 'провокация', dot: 'DoT', summon: 'призывать',
  };
  const STATUS_LABELS: Record<StatusEffect, string> = {
    stun: 'оглушение', shield: 'щит', burn: 'горение', poison: 'яд',
  };
  const ATTACK_TYPE_LABELS: Record<AttackType, string> = {
    melee: 'ближний бой', ranged: 'дальний бой', magic: 'магия',
  };

  let paramLabel = '';
  if (cond.param?.type === 'enemy_class') paramLabel = CLASS_LABELS[cond.param.value] ?? cond.param.value;
  else if (cond.param?.type === 'percentage') paramLabel = `${cond.param.value}%`;
  else if (cond.param?.type === 'skill_tag') paramLabel = TAG_LABELS[cond.param.value] ?? cond.param.value;
  else if (cond.param?.type === 'status_effect') paramLabel = STATUS_LABELS[cond.param.value] ?? cond.param.value;
  else if (cond.param?.type === 'attack_type') paramLabel = ATTACK_TYPE_LABELS[cond.param.value] ?? cond.param.value;

  const predLabels: Record<ConditionPredicate, string> = {
    is_ready: 'готов', exists: 'существует', has_class: 'класс',
    hp_below: 'HP <', hp_above: 'HP >', has_skill_tag: 'умеет',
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
      const def = (CHAR_SKILL_DEFS[charId ?? ''] ?? []).find(s => s.id === skillId);
      return def ? `${def.icon} ${def.name}` : (skillId ? `Скилл ${skillId}` : '— выбрать скилл —');
    }
    case 'switch_target': {
      if (action.param?.type === 'target_priority') {
        return action.param.value === 'lowest_hp' ? 'Цель → Мин. HP' : 'Цель → Макс. HP';
      }
      if (action.param?.type === 'enemy_class') {
        return `Цель → ${CLASS_LABELS[action.param.value] ?? action.param.value}`;
      }
      return 'Сменить цель';
    }
  }
}

export function getDefaultParam(subject: ConditionSubject, predicate: ConditionPredicate): ConditionParam {
  if (predicate === 'has_class') return { type: 'enemy_class', value: 'support' };
  if (predicate === 'hp_below' || predicate === 'hp_above') return { type: 'percentage', value: 50 };
  if (predicate === 'has_skill_tag') return { type: 'skill_tag', value: 'heal' };
  if (predicate === 'has_status') return { type: 'status_effect', value: 'stun' };
  if (predicate === 'has_attack_type') return { type: 'attack_type', value: 'melee' };
  return null;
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

    this.entityActiveRuleId.set(entityId, null);

    // Проход 1: switch-правила применяются напрямую к ECS; кэшируем результаты условий
    const switchResults = new Map<string, boolean>();
    let lastSwitchRuleId: string | null = null;
    for (const rule of rules) {
      if (!rule.enabled || !isSwitchAction(rule.action.type)) continue;
      const met = this.checkCondition(entityId, rule.condition);
      switchResults.set(rule.id, met);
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
        path.push({ ruleId: rule.id, conditionMet: switchResults.get(rule.id) ?? false });
        continue;
      }
      const met = this.checkCondition(entityId, rule.condition);
      path.push({ ruleId: rule.id, conditionMet: met });
      if (met) {
        this.entityActiveRuleId.set(entityId, rule.id);
        this.entityLastPath.set(entityId, path);
        return { type: rule.action.type, param: rule.action.param, ruleId: rule.id };
      }
    }

    this.entityLastPath.set(entityId, path);
    if (lastSwitchRuleId) this.entityActiveRuleId.set(entityId, lastSwitchRuleId);
    return null;
  }

  private applyTargetSwitch(entityId: string, action: ActionBlock) {
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    const tc = ecs.getComponent<TargetComponent>(entity, 'target');
    if (!tc) return;

    if (action.param?.type === 'target_priority') {
      const findLowest = action.param.value === 'lowest_hp';
      let bestHp = findLowest ? Infinity : -Infinity;
      let best: Entity | null = null;
      for (const e of ecs.getEntities()) {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        if (f?.side !== 'enemy' || !h || h.current <= 0) continue;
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
      for (const e of ecs.getEntities()) {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
        if (f?.side === 'enemy' && cc?.characterClass === cls && h && h.current > 0 && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;
    }
  }

  checkCondition(entityId: string, cond: ConditionBlock): boolean {
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;

    switch (cond.subject) {
      case 'skill': {
        const skillId = cond.param?.type === 'skill_id' ? cond.param.value : null;
        if (!skillId) return false;
        const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
        if (activeSkills) {
          const s = activeSkills.skills.find(sk => sk.id === skillId);
          return s ? s.currentCd <= 0 : false;
        }
        // SkillComponent (Лекарь/Паладин)
        const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
        return skill?.id === skillId ? skill.currentCd <= 0 : false;
      }

      case 'current_enemy': {
        const tc = ecs.getComponent<TargetComponent>(entity, 'target');
        const targetId = tc?.targetId;
        if (!targetId) return false;
        const target = ecs.getEntity(targetId);
        if (!target) return false;
        const hp = ecs.getComponent<HealthComponent>(target, 'health');
        if (!hp || hp.current <= 0) return false;

        if (cond.predicate === 'exists') return true;
        if (cond.predicate === 'hp_below') {
          const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
          return (hp.current / hp.max) * 100 < pct;
        }
        if (cond.predicate === 'hp_above') {
          const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
          return (hp.current / hp.max) * 100 > pct;
        }
        if (cond.predicate === 'has_class') {
          const cls = cond.param?.type === 'enemy_class' ? cond.param.value : null;
          const cc = ecs.getComponent<CharacterClassComponent>(target, 'characterClass');
          return cc?.characterClass === cls;
        }
        if (cond.predicate === 'has_skill_tag') {
          const tag = cond.param?.type === 'skill_tag' ? cond.param.value : null;
          if (!tag) { console.warn('[script] has_skill_tag: skill_tag param is missing'); return false; }
          const skill = ecs.getComponent<SkillComponent>(target, 'skill');
          return skill?.tags?.includes(tag) ?? false;
        }
        if (cond.predicate === 'has_status') {
          const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
          if (!statusVal) { console.warn('[script] has_status: status_effect param is missing'); return false; }
          const se = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
          return se?.effects.some(e => e.type === statusVal) ?? false;
        }
        if (cond.predicate === 'has_attack_type') {
          const at = cond.param?.type === 'attack_type' ? cond.param.value : null;
          if (!at) { console.warn('[script] has_attack_type: attack_type param is missing'); return false; }
          const cc = ecs.getComponent<CharacterClassComponent>(target, 'characterClass');
          if (!cc) { console.warn(`[script] has_attack_type: target ${targetId} has no characterClass component`); return false; }
          return cc.attackType === at;
        }
        return false;
      }

      case 'any_enemy': {
        const cls = cond.param?.type === 'enemy_class' ? cond.param.value : null;
        const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
        const tag = cond.param?.type === 'skill_tag' ? cond.param.value : null;
        const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
        const attackTypeVal = cond.param?.type === 'attack_type' ? cond.param.value : null;
        if (cond.predicate === 'has_skill_tag' && !tag) {
          console.warn('[script] has_skill_tag: skill_tag param is missing');
          return false;
        }
        if (cond.predicate === 'has_status' && !statusVal) {
          console.warn('[script] has_status: status_effect param is missing');
          return false;
        }
        if (cond.predicate === 'has_attack_type' && !attackTypeVal) {
          console.warn('[script] has_attack_type: attack_type param is missing');
          return false;
        }
        return ecs.getEntities().some(e => {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          if (f?.side !== 'enemy' || !h || h.current <= 0) return false;
          if (cond.predicate === 'has_class') {
            const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
            return cc?.characterClass === cls;
          }
          if (cond.predicate === 'hp_below') return (h.current / h.max) * 100 < pct;
          if (cond.predicate === 'has_skill_tag') {
            const skill = ecs.getComponent<SkillComponent>(e, 'skill');
            return skill?.tags?.includes(tag as SkillTag) ?? false;
          }
          if (cond.predicate === 'has_status') {
            const se = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects');
            return se?.effects.some(ef => ef.type === statusVal) ?? false;
          }
          if (cond.predicate === 'has_attack_type') {
            const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
            return cc?.attackType === attackTypeVal;
          }
          if (cond.predicate === 'exists') return true;
          return false;
        });
      }

      case 'ally': {
        const myFaction = ecs.getComponent<FactionComponent>(entity, 'faction');
        const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
        const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
        if (cond.predicate === 'has_status' && !statusVal) {
          console.warn('[script] has_status: status_effect param is missing');
          return false;
        }
        return ecs.getEntities().some(e => {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          if (f?.side !== myFaction?.side || !h || h.current <= 0) return false;
          if (cond.predicate === 'hp_below') return (h.current / h.max) * 100 < pct;
          if (cond.predicate === 'hp_above') return (h.current / h.max) * 100 > pct;
          if (cond.predicate === 'has_status') {
            const se = ecs.getComponent<StatusEffectsComponent>(e, 'statusEffects');
            return se?.effects.some(ef => ef.type === statusVal) ?? false;
          }
          return false;
        });
      }

      case 'self': {
        const hp = ecs.getComponent<HealthComponent>(entity, 'health');
        if (!hp) return false;
        const pct = cond.param?.type === 'percentage' ? cond.param.value : 50;
        if (cond.predicate === 'hp_below') return (hp.current / hp.max) * 100 < pct;
        if (cond.predicate === 'hp_above') return (hp.current / hp.max) * 100 > pct;
        if (cond.predicate === 'has_status') {
          const statusVal = cond.param?.type === 'status_effect' ? cond.param.value : null;
          if (!statusVal) { console.warn('[script] has_status: status_effect param is missing'); return false; }
          const se = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
          return se?.effects.some(e => e.type === statusVal) ?? false;
        }
        return false;
      }
    }
  }
}

export const scriptEngine = new ScriptEngine();
