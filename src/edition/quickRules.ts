import { text } from '../content/texts';
import { isFieldOrder } from '../content/fieldOrders';
import {
  getRuleConditions,
  type CharacterScript,
  type ConditionBlock,
  type Rule,
  type TargetPriorityRule,
  type TargetPrioritySelector,
} from '../core/scriptEngine';

function uniqueId(script: CharacterScript, base: string): string {
  const ids = new Set(script.rules.map(({ id }) => id));
  if (script.version !== 1) script.targetPriorities.forEach(({ id }) => ids.add(id));
  let id = base;
  for (let n = 1; ids.has(id); n++) id = base + '_' + n;
  return id;
}

export function defaultCondition(
  action: Rule['action'],
  version: CharacterScript['version'],
): ConditionBlock {
  if (action.type === 'maneuver' && action.param?.type === 'maneuver') {
    switch (action.param.value) {
      case 'evade': return { subject: 'self', predicate: 'in_danger', param: null };
      case 'interrupt': return { subject: 'any_enemy', predicate: 'winding_up', param: null };
      case 'distance': return { subject: 'self', predicate: 'enemy_near', param: null };
      case 'retreat': return { subject: 'self', predicate: 'hp_below', param: { type: 'percentage', value: 35 } };
      case 'guard': return { subject: 'ally', predicate: 'exists', param: null };
      case 'flank': return { subject: 'current_enemy', predicate: 'exists', param: null };
    }
  }
  if (action.type === 'use_skill' && action.param?.type === 'skill_id') {
    return { subject: 'skill', predicate: 'is_ready', param: { ...action.param } };
  }
  return {
    subject: action.type === 'attack' && version === 3 ? 'current_enemy' : 'any_enemy',
    predicate: 'exists',
    param: null,
  };
}

function quickAction(key: string, allyCharId?: string): Rule['action'] {
  if (isFieldOrder(key)) {
    return {
      type: 'maneuver',
      param: key === 'guard'
        ? { type: 'maneuver', value: key, allyCharId: allyCharId ?? 'healer' }
        : { type: 'maneuver', value: key },
    };
  }
  if (key === 'attack' || key === 'wait') return { type: key, param: null };
  if (key === 'switch_target') return { type: key, param: { type: 'target_priority', value: 'lowest_hp' } };
  return { type: 'use_skill', param: { type: 'skill_id', value: key } };
}

function position(index: number, max: number) {
  return Math.min(max, Math.max(0, Math.trunc(index)));
}

export function addQuickRule(script: CharacterScript, skillId: string, at?: number, allyCharId?: string): CharacterScript {
  const action = quickAction(skillId, allyCharId);
  if (action.type === 'switch_target' && script.version !== 1) return script;
  const exists = script.rules.some(
    ({ action: other }) =>
      other.type === action.type && (
        (other.type !== 'use_skill' && other.type !== 'maneuver') || other.param?.value === skillId
      ),
  );
  if (!skillId || exists) return script;
  const rule: Rule = {
    id: uniqueId(script, 'order_' + skillId),
    enabled: true,
    action,
    condition: defaultCondition(action, script.version),
  };
  if (skillId === 'ally_heal') {
    rule.conditions = [
      { subject: 'ally', predicate: 'hp_below', param: { type: 'percentage', value: 70 } },
      rule.condition,
    ];
    rule.condition = rule.conditions[0];
  }
  const next = structuredClone(script);
  const basic = next.rules.findIndex(
    ({ action: other }) =>
      action.type === 'maneuver' ? other.type !== 'maneuver' :
      action.type !== 'wait' &&
      (other.type === 'wait' || (action.type !== 'attack' && other.type === 'attack')),
  );
  const index = at ?? (basic < 0 ? next.rules.length : basic);
  next.rules.splice(position(index, next.rules.length), 0, rule);
  return next;
}

function renumberPriorities(priorities: TargetPriorityRule[]) {
  priorities.forEach((p, i) => {
    if (p.label) p.label = p.label.replace(/^P\d+(?=:)/, `P${i + 1}`);
  });
}

export function removeQuickTarget(script: CharacterScript, id: string): CharacterScript {
  if (script.version === 1) return script;
  const index = script.targetPriorities.findIndex((priority) => priority.id === id);
  if (index < 0) return script;
  const next = structuredClone(script);
  next.targetPriorities.splice(index, 1);
  renumberPriorities(next.targetPriorities);
  return next;
}

export function setQuickTarget(script: CharacterScript, selector: TargetPrioritySelector): CharacterScript {
  if (script.version === 1 || !selector.value) return script;
  // Normalizing a script here would discard its disabled priorities before we can re-enable one.
  const next = structuredClone(script);
  // In v3 an any_enemy match overrides the priority. Bind the starter attack to the
  // chosen target, leaving every custom filter and compound condition intact.
  if (next.version === 3) {
    for (const rule of next.rules) {
      if (rule.action.type !== 'attack' || !rule.enabled || rule.conditions?.length) continue;
      if (rule.condition.subject === 'any_enemy' && rule.condition.predicate === 'exists') {
        rule.condition = { ...rule.condition, subject: 'current_enemy' };
      }
    }
  }
  const priorities = next.targetPriorities;
  const matches = (p: TargetPriorityRule) =>
    p.selector.type === selector.type && p.selector.value === selector.value;
  const first = priorities.find(matches) ?? {
    id: uniqueId(script, 'priority'),
    enabled: true,
    selector: { ...selector },
  };
  first.enabled = true;
  next.targetPriorities = [first, ...priorities.filter((p) => !matches(p))];
  renumberPriorities(next.targetPriorities);
  return next;
}

export function editQuickRule(
  script: CharacterScript,
  id: string,
  change: 'toggle' | 'delete' | 'duplicate' | number,
): CharacterScript {
  const index = script.rules.findIndex((rule) => rule.id === id);
  if (index < 0) return script;
  const next = structuredClone(script);
  const { rules } = next;
  const rule = rules[index];
  if (change === 'toggle') rule.enabled = !rule.enabled;
  else if (change === 'delete') rules.splice(index, 1);
  else if (change === 'duplicate') {
    rules.splice(index + 1, 0, { ...structuredClone(rule), id: uniqueId(script, id + '_copy') });
  } else if (Number.isFinite(change)) {
    rules.splice(index, 1);
    rules.splice(position(change, rules.length), 0, rule);
  }
  return next;
}

function writeConditions(rule: Rule, conditions: ConditionBlock[], source: CharacterScript) {
  rule.condition = conditions[0] ?? defaultCondition(rule.action, source.version);
  if (conditions.length > 1) rule.conditions = conditions;
  else delete rule.conditions;
  // The combat log displays a stored label instead of deriving one from the edited order.
  if (rule.label !== text('ruleTemplate.rule.firstOrderAttack')) return;
  const original = source.rules.find((item) => item.id === rule.id)!;
  const before = getRuleConditions(original);
  const after = getRuleConditions(rule);
  const changed =
    before.length !== after.length ||
    before.some(
      (c, i) =>
        c.subject !== after[i].subject ||
        c.predicate !== after[i].predicate ||
        c.param?.type !== after[i].param?.type ||
        c.param?.value !== after[i].param?.value,
    );
  if (
    changed ||
    original.action.type !== rule.action.type ||
    original.action.param?.type !== rule.action.param?.type ||
    original.action.param?.value !== rule.action.param?.value
  )
    delete rule.label;
}

export function editQuickCondition(
  script: CharacterScript,
  id: string,
  index: number,
  value: ConditionBlock | null,
): CharacterScript {
  const next = structuredClone(script);
  const rule = next.rules.find((item) => item.id === id);
  if (!rule) return script;
  const conditions = [...getRuleConditions(rule)];
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > conditions.length ||
    (!value && index === conditions.length)
  ) {
    return script;
  }
  // An unfiltered any_enemy match would override the selected target in a v3 starter attack.
  if (
    index === 1 &&
    conditions.length === 1 &&
    next.version === 3 &&
    rule.action.type === 'attack' &&
    conditions[0].subject === 'any_enemy' &&
    conditions[0].predicate === 'exists'
  ) {
    conditions[0] = defaultCondition(rule.action, next.version);
  }
  if (value) conditions[index] = structuredClone(value);
  else conditions.splice(index, 1);
  writeConditions(rule, conditions, script);
  return next;
}

export function setQuickAction(
  script: CharacterScript,
  id: string,
  key: string,
  target?: TargetPrioritySelector,
  allyCharId?: string,
): CharacterScript {
  if (!key || (key === 'switch_target' && script.version !== 1)) return script;
  const next = structuredClone(script);
  const rule = next.rules.find((item) => item.id === id);
  if (!rule) return script;
  const previous = rule.action;
  rule.action = quickAction(key, allyCharId);
  if (key === 'switch_target' && target) rule.action.param = { ...target };
  const conditions = getRuleConditions(rule);
  const base = defaultCondition(previous, next.version);
  // Only rebind readiness for the action itself. Conditions on other cooldowns are deliberate.
  const updated = conditions.flatMap((condition) => {
    if (
      previous.type === 'maneuver' &&
      condition.subject === base.subject &&
      condition.predicate === base.predicate &&
      condition.param?.value === base.param?.value
    ) {
      return [defaultCondition(rule.action, next.version)];
    }
    if (
      previous.type === 'use_skill' &&
      condition.subject === 'skill' &&
      condition.predicate === 'is_ready' &&
      condition.param?.value === previous.param?.value
    ) {
      return rule.action.type === 'use_skill' || rule.action.type === 'maneuver'
        ? [defaultCondition(rule.action, next.version)] : [];
    }
    if (
      conditions.length === 1 &&
      previous.type !== 'use_skill' &&
      condition.predicate === 'exists' &&
      (condition.subject === defaultCondition(previous, next.version).subject ||
        (next.version === 3 &&
          previous.type === 'attack' &&
          condition.subject === 'any_enemy' &&
          rule.action.type === 'use_skill'))
    ) {
      return [defaultCondition(rule.action, next.version)];
    }
    return [condition];
  });
  writeConditions(rule, updated, script);
  return next;
}

export function setQuickCondition(
  script: CharacterScript,
  id: string,
  subject: 'self' | 'ally' | 'current_enemy' | null,
  hp: number,
): CharacterScript {
  const rule = script.rules.find((item) => item.id === id);
  if (!rule || !Number.isFinite(hp)) return script;
  const conditions = getRuleConditions(rule);
  const index = conditions.findIndex((c) => c.predicate === 'hp_below' && c.subject !== 'any_enemy');
  if (!subject) return index === -1 ? script : editQuickCondition(script, id, index, null);
  const condition: ConditionBlock = {
    subject,
    predicate: 'hp_below',
    param: { type: 'percentage', value: Math.min(100, Math.max(1, hp)) },
  };
  if (subject === 'ally' && rule.action.type === 'use_skill' && rule.action.param?.value === 'ally_heal') {
    const next = structuredClone(script);
    const heal = next.rules.find((item) => item.id === id)!;
    writeConditions(heal, [condition, ...getRuleConditions(heal).filter((_, i) => i !== index)], script);
    return next;
  }
  return editQuickCondition(script, id, index < 0 ? conditions.length : index, condition);
}
