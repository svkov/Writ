import { ecs, Entity } from './ecs';
import {
  HealthComponent, TargetComponent, CooldownComponent,
  FactionComponent, NameComponent, ActiveSkillsComponent
} from './components';

export type ConditionType =
  | 'target_dead'
  | 'hp_below'
  | 'cooldown_ready'
  | 'skill_ready'
  | 'enemy_type_present'
  | 'always';

export type ActionType =
  | 'attack_target'
  | 'switch_target_lowest_hp'
  | 'switch_target_by_name'
  | 'use_skill'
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
  { label: 'Цель мертва',          condition: { type: 'target_dead' } },
  { label: 'HP героя < 50%',       condition: { type: 'hp_below', value: 50 } },
  { label: 'HP героя < 30%',       condition: { type: 'hp_below', value: 30 } },
  { label: 'Кулдаун атаки готов',  condition: { type: 'cooldown_ready' } },
  { label: 'Скилл 1 готов',        condition: { type: 'skill_ready', value: 0 } },
  { label: 'Скилл 2 готов',        condition: { type: 'skill_ready', value: 1 } },
  { label: 'Есть враг «Лекарь»',   condition: { type: 'enemy_type_present', value: 'Лекарь' } },
  { label: 'Всегда',               condition: { type: 'always' } },
];

export const ACTION_OPTIONS: ActionOption[] = [
  { label: 'Атаковать цель',        action: { type: 'attack_target' } },
  { label: 'Сменить цель: мин. HP', action: { type: 'switch_target_lowest_hp' } },
  { label: 'Сменить цель: Лекарь', action: { type: 'switch_target_by_name', value: 'Лекарь' } },
  { label: 'Использовать скилл 1',  action: { type: 'use_skill', value: 0 } },
  { label: 'Использовать скилл 2',  action: { type: 'use_skill', value: 1 } },
  { label: 'Ждать',                 action: { type: 'wait' } },
];

function isSwitchAction(type: ActionType): boolean {
  return type === 'switch_target_lowest_hp' || type === 'switch_target_by_name';
}

class ScriptEngine {
  private rules: ScriptRuleConfig[] = [];
  private running = false;
  private _activeRuleId: string | null = null;

  get activeRuleId(): string | null { return this._activeRuleId; }
  isRunning(): boolean { return this.running; }

  setRules(rules: ScriptRuleConfig[]) { this.rules = rules; }
  getRules(): ScriptRuleConfig[] { return this.rules; }

  start() { this.running = true; }
  stop() { this.running = false; this._activeRuleId = null; }

  // Двухпроходная оценка:
  // 1й проход — применяем все сработавшие target-switch правила (не блокируют атаку)
  // 2й проход — возвращаем первое сработавшее action-правило (атака / скилл / wait)
  evaluateScript(playerId: string): ScriptAction | null {
    if (!this.running || this.rules.length === 0) return null;
    if (!ecs.getEntity(playerId)) return null;

    this._activeRuleId = null;

    // Проход 1: применяем switch-правила напрямую к ECS
    let lastSwitchRuleId: string | null = null;
    for (const rule of this.rules) {
      if (isSwitchAction(rule.action.type) && this.checkCondition(playerId, rule.condition)) {
        this.applyTargetSwitch(playerId, rule.action);
        lastSwitchRuleId = rule.id;
      }
    }

    // Проход 2: ищем первое action-правило
    for (const rule of this.rules) {
      if (!isSwitchAction(rule.action.type) && this.checkCondition(playerId, rule.condition)) {
        this._activeRuleId = rule.id;
        return { type: rule.action.type, value: rule.action.value, ruleId: rule.id };
      }
    }

    // Нет action-правила — подсвечиваем последний сработавший switch
    if (lastSwitchRuleId) this._activeRuleId = lastSwitchRuleId;
    return null;
  }

  private applyTargetSwitch(playerId: string, action: ActionNode) {
    const player = ecs.getEntity(playerId);
    if (!player) return;
    const tc = ecs.getComponent<TargetComponent>(player, 'target');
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

    } else if (action.type === 'switch_target_by_name') {
      const name = typeof action.value === 'string' ? action.value : '';
      const found = ecs.getEntities().find(e => {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const n = ecs.getComponent<NameComponent>(e, 'name');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        return f?.side === 'enemy' && n?.name.includes(name) && h && h.current > 0;
      });
      if (found) tc.targetId = found.id;
    }
  }

  checkCondition(playerId: string, cond: ConditionNode): boolean {
    const player = ecs.getEntity(playerId);
    if (!player) return false;

    switch (cond.type) {
      case 'always':
        return true;

      case 'target_dead': {
        const tc = ecs.getComponent<TargetComponent>(player, 'target');
        if (!tc || !tc.targetId) return true;
        const target = ecs.getEntity(tc.targetId);
        if (!target) return true;
        const hp = ecs.getComponent<HealthComponent>(target, 'health');
        return !hp || hp.current <= 0;
      }

      case 'hp_below': {
        const hp = ecs.getComponent<HealthComponent>(player, 'health');
        if (!hp) return false;
        const threshold = typeof cond.value === 'number' ? cond.value : 50;
        return (hp.current / hp.max) * 100 < threshold;
      }

      case 'cooldown_ready': {
        const cd = ecs.getComponent<CooldownComponent>(player, 'cooldown');
        return !cd || cd.current <= 0;
      }

      case 'skill_ready': {
        const skills = ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills');
        const idx = typeof cond.value === 'number' ? cond.value : 0;
        const s = skills?.skills[idx];
        return s ? s.currentCd <= 0 : false;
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

      default:
        return false;
    }
  }
}

export const scriptEngine = new ScriptEngine();
