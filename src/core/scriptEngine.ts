import { ecs, Entity } from './ecs';
import {
  HealthComponent, TargetComponent, CooldownComponent,
  FactionComponent, NameComponent, ActiveSkillsComponent, SkillComponent,
  CharacterClassComponent
} from './components';

export type ConditionType =
  | 'target_dead'
  | 'hp_below'
  | 'ally_hp_below'
  | 'ally_under_attack'
  | 'cooldown_ready'
  | 'skill_ready'
  | 'enemy_type_present'
  | 'enemy_class_present'
  | 'always';

export type ActionType =
  | 'attack_target'
  | 'switch_target_lowest_hp'
  | 'switch_target_highest_hp'
  | 'switch_target_by_name'
  | 'switch_target_by_class'
  | 'use_skill'
  | 'heal_ally'
  | 'taunt'
  | 'wait';

export interface ConditionNode {
  type: ConditionType;
  value?: number | string;
}

export interface ActionNode {
  type: ActionType;
  value?: number | string;
}

export interface ScriptRuleConfig {
  id: string;
  condition: ConditionNode;
  action: ActionNode;
}

export interface ScriptAction {
  type: ActionType;
  value?: number | string;
  ruleId: string;
}

export interface ConditionOption {
  label: string;
  condition: ConditionNode;
}

export interface ActionOption {
  label: string;
  action: ActionNode;
}

export const CONDITION_OPTIONS: ConditionOption[] = [
  { label: 'Цель мертва',           condition: { type: 'target_dead' } },
  { label: 'HP героя < 50%',        condition: { type: 'hp_below', value: 50 } },
  { label: 'HP героя < 30%',        condition: { type: 'hp_below', value: 30 } },
  { label: 'Союзник HP < 50%',      condition: { type: 'ally_hp_below', value: 50 } },
  { label: 'Союзник HP < 30%',      condition: { type: 'ally_hp_below', value: 30 } },
  { label: 'Союзник под атакой',    condition: { type: 'ally_under_attack' } },
  { label: 'Кулдаун атаки готов',   condition: { type: 'cooldown_ready' } },
  { label: 'Скилл 1 готов',         condition: { type: 'skill_ready', value: 0 } },
  { label: 'Скилл 2 готов',         condition: { type: 'skill_ready', value: 1 } },
  { label: 'Есть враг «Лекарь»',    condition: { type: 'enemy_type_present', value: 'Лекарь' } },
  { label: 'Есть враг: саппорт',    condition: { type: 'enemy_class_present', value: 'support' } },
  { label: 'Есть враг: воин',       condition: { type: 'enemy_class_present', value: 'warrior' } },
  { label: 'Есть враг: лучник',     condition: { type: 'enemy_class_present', value: 'archer' } },
  { label: 'Есть враг: маг',        condition: { type: 'enemy_class_present', value: 'mage' } },
  { label: 'Всегда',                condition: { type: 'always' } },
];

export const ACTION_OPTIONS: ActionOption[] = [
  { label: 'Атаковать цель',             action: { type: 'attack_target' } },
  { label: 'Сменить цель: мин. HP',      action: { type: 'switch_target_lowest_hp' } },
  { label: 'Сменить цель: макс. HP',     action: { type: 'switch_target_highest_hp' } },
  { label: 'Сменить цель: Лекарь',        action: { type: 'switch_target_by_name', value: 'Лекарь' } },
  { label: 'Цель: враг-саппорт',          action: { type: 'switch_target_by_class', value: 'support' } },
  { label: 'Цель: враг-воин',             action: { type: 'switch_target_by_class', value: 'warrior' } },
  { label: 'Цель: враг-лучник',           action: { type: 'switch_target_by_class', value: 'archer' } },
  { label: 'Цель: враг-маг',              action: { type: 'switch_target_by_class', value: 'mage' } },
  { label: 'Использовать скилл 1',       action: { type: 'use_skill', value: 0 } },
  { label: 'Использовать скилл 2',       action: { type: 'use_skill', value: 1 } },
  { label: 'Лечить союзника (мин. HP)',  action: { type: 'heal_ally' } },
  { label: 'Провокация',                 action: { type: 'taunt' } },
  { label: 'Ждать',                      action: { type: 'wait' } },
];

export function isSwitchAction(type: ActionType): boolean {
  return type === 'switch_target_lowest_hp'
      || type === 'switch_target_highest_hp'
      || type === 'switch_target_by_name'
      || type === 'switch_target_by_class';
}

export interface EvalStep {
  ruleId: string;
  conditionMet: boolean;
}

class ScriptEngine {
  // Правила хранятся по entityId — каждый боец имеет свой скрипт
  private entityRules: Map<string, ScriptRuleConfig[]> = new Map();
  private entityActiveRuleId: Map<string, string | null> = new Map();
  private entityLastPath: Map<string, EvalStep[]> = new Map();
  private recentlyAttackedIds: Set<string> = new Set();
  private running = false;

  isRunning(): boolean { return this.running; }

  start() { this.running = true; }
  stop() { this.running = false; this.entityActiveRuleId.clear(); this.entityLastPath.clear(); }

  markAttacked(entityId: string) { this.recentlyAttackedIds.add(entityId); }
  clearAttackedThisTick() { this.recentlyAttackedIds.clear(); }

  setEntityRules(entityId: string, rules: ScriptRuleConfig[]) {
    this.entityRules.set(entityId, rules);
  }

  getEntityRules(entityId: string): ScriptRuleConfig[] {
    return this.entityRules.get(entityId) ?? [];
  }

  getActiveRuleId(entityId: string): string | null {
    return this.entityActiveRuleId.get(entityId) ?? null;
  }

  getLastEvaluatedPath(entityId: string): EvalStep[] {
    return this.entityLastPath.get(entityId) ?? [];
  }

  /** Очищает все скрипты — вызывается при сбросе битвы (entityId меняются) */
  clearAll() {
    this.entityRules.clear();
    this.entityActiveRuleId.clear();
    this.entityLastPath.clear();
  }

  // Двухпроходная оценка для конкретного бойца:
  // 1й проход — применяем все сработавшие target-switch правила (не блокируют атаку)
  // 2й проход — возвращаем первое сработавшее action-правило (атака / скилл / wait)
  evaluateScript(entityId: string): ScriptAction | null {
    if (!this.running) return null;
    const rules = this.entityRules.get(entityId);
    if (!rules || rules.length === 0) return null;
    if (!ecs.getEntity(entityId)) return null;

    this.entityActiveRuleId.set(entityId, null);

    // Проход 1: применяем switch-правила напрямую к ECS
    let lastSwitchRuleId: string | null = null;
    for (const rule of rules) {
      if (isSwitchAction(rule.action.type) && this.checkCondition(entityId, rule.condition)) {
        this.applyTargetSwitch(entityId, rule.action);
        lastSwitchRuleId = rule.id;
      }
    }

    // Проход 2: ищем первое action-правило + строим путь для flow-вида
    const path: EvalStep[] = [];
    for (const rule of rules) {
      if (isSwitchAction(rule.action.type)) continue;
      const met = this.checkCondition(entityId, rule.condition);
      path.push({ ruleId: rule.id, conditionMet: met });
      if (met) {
        this.entityActiveRuleId.set(entityId, rule.id);
        this.entityLastPath.set(entityId, path);
        return { type: rule.action.type, value: rule.action.value, ruleId: rule.id };
      }
    }

    // Нет сработавшего action-правила
    this.entityLastPath.set(entityId, path);
    if (lastSwitchRuleId) this.entityActiveRuleId.set(entityId, lastSwitchRuleId);
    return null;
  }

  private applyTargetSwitch(entityId: string, action: ActionNode) {
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    const tc = ecs.getComponent<TargetComponent>(entity, 'target');
    if (!tc) return;

    if (action.type === 'switch_target_lowest_hp') {
      let minHp = Infinity;
      let best: Entity | null = null;
      for (const e of ecs.getEntities()) {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        if (f?.side === 'enemy' && h && h.current > 0 && h.current < minHp) {
          minHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;

    } else if (action.type === 'switch_target_highest_hp') {
      let maxHp = -Infinity;
      let best: Entity | null = null;
      for (const e of ecs.getEntities()) {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        if (f?.side === 'enemy' && h && h.current > 0 && h.current > maxHp) {
          maxHp = h.current;
          best = e;
        }
      }
      if (best) tc.targetId = best.id;

    } else if (action.type === 'switch_target_by_name') {
      const name = typeof action.value === 'string' ? action.value : '';
      const found = ecs.getEntities().find(e => {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const n = ecs.getComponent<NameComponent>(e, 'name');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        return f?.side === 'enemy' && n?.name.includes(name) && h && h.current > 0;
      });
      if (found) tc.targetId = found.id;

    } else if (action.type === 'switch_target_by_class') {
      const cls = typeof action.value === 'string' ? action.value : '';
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

  checkCondition(entityId: string, cond: ConditionNode): boolean {
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;

    switch (cond.type) {
      case 'always':
        return true;

      case 'target_dead': {
        const tc = ecs.getComponent<TargetComponent>(entity, 'target');
        if (!tc || !tc.targetId) return true;
        const target = ecs.getEntity(tc.targetId);
        if (!target) return true;
        const hp = ecs.getComponent<HealthComponent>(target, 'health');
        return !hp || hp.current <= 0;
      }

      case 'hp_below': {
        const hp = ecs.getComponent<HealthComponent>(entity, 'health');
        if (!hp) return false;
        const threshold = typeof cond.value === 'number' ? cond.value : 50;
        return (hp.current / hp.max) * 100 < threshold;
      }

      case 'ally_hp_below': {
        const threshold = typeof cond.value === 'number' ? cond.value : 50;
        const myFaction = ecs.getComponent<FactionComponent>(entity, 'faction');
        for (const e of ecs.getEntities()) {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          if (f?.side !== myFaction?.side) continue;
          if (h && h.current > 0 && (h.current / h.max) * 100 < threshold) return true;
        }
        return false;
      }

      case 'ally_under_attack': {
        const myFaction = ecs.getComponent<FactionComponent>(entity, 'faction');
        for (const e of ecs.getEntities()) {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          if (f?.side !== myFaction?.side) continue;
          if (this.recentlyAttackedIds.has(e.id)) return true;
        }
        return false;
      }

      case 'cooldown_ready': {
        const cd = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
        return !cd || cd.current <= 0;
      }

      case 'skill_ready': {
        const idx = typeof cond.value === 'number' ? cond.value : 0;
        // Стрелок: activeSkills; Лекарь/Паладин: skill (idx=0)
        const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
        if (activeSkills) {
          const s = activeSkills.skills[idx];
          return s ? s.currentCd <= 0 : false;
        }
        if (idx === 0) {
          const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
          return skill ? skill.currentCd <= 0 : false;
        }
        return false;
      }

      case 'enemy_type_present': {
        const name = typeof cond.value === 'string' ? cond.value : '';
        return ecs.getEntities().some(e => {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const n = ecs.getComponent<NameComponent>(e, 'name');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          return f?.side === 'enemy' && n?.name.includes(name) && h && h.current > 0;
        });
      }

      case 'enemy_class_present': {
        const cls = typeof cond.value === 'string' ? cond.value : '';
        return ecs.getEntities().some(e => {
          const f = ecs.getComponent<FactionComponent>(e, 'faction');
          const h = ecs.getComponent<HealthComponent>(e, 'health');
          const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
          return f?.side === 'enemy' && cc?.characterClass === cls && h && h.current > 0;
        });
      }

      default:
        return false;
    }
  }
}

export const scriptEngine = new ScriptEngine();
