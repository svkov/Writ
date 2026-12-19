import {
  getRuleConditions,
  type CharacterScript,
  type ConditionBlock,
  type Rule,
  type TargetPriorityRule,
  type TargetPrioritySelector,
} from '../core/scriptEngine';

type HealthSubject = 'self' | 'ally' | 'current_enemy';

function uniqueId(script: CharacterScript, base: string): string {
  const ids = new Set(script.rules.map(({ id }) => id));
  if (script.version !== 1) script.targetPriorities.forEach(({ id }) => ids.add(id));
  let id = base;
  for (let n = 1; ids.has(id); n++) id = base + '_' + n;
  return id;
}

function defaultCondition(action: Rule['action'], version: CharacterScript['version']): ConditionBlock {
  if (action.type === 'use_skill' && action.param?.type === 'skill_id') {
    return { subject: 'skill', predicate: 'is_ready', param: { ...action.param } };
  }
  return {
    subject: action.type === 'attack' && version === 3 ? 'current_enemy' : 'any_enemy',
    predicate: 'exists',
    param: null,
  };
}

function lowHealth(subject: HealthSubject, hp: number): ConditionBlock {
  return { subject, predicate: 'hp_below', param: { type: 'percentage', value: hp } };
}

function position(index: number, max: number) {
  return Math.min(max, Math.max(0, Math.trunc(index)));
}

export function addQuickRule(script: CharacterScript, skillId: string, at?: number): CharacterScript {
  const attack = skillId === 'attack';
  const exists = script.rules.some(({ action }) =>
    attack
      ? action.type === 'attack'
      : action.type === 'use_skill' && action.param?.type === 'skill_id' && action.param.value === skillId,
  );
  if (!skillId || exists) return script;

  const action: Rule['action'] = attack
    ? { type: 'attack', param: null }
    : { type: 'use_skill', param: { type: 'skill_id', value: skillId } };
  const rule: Rule = {
    id: uniqueId(script, 'order_' + skillId),
    enabled: true,
    action,
    condition: defaultCondition(action, script.version),
  };
  if (skillId === 'ally_heal') {
    rule.conditions = [lowHealth('ally', 70), rule.condition];
    rule.condition = rule.conditions[0];
  }
  const next = structuredClone(script);
  const basic = next.rules.findIndex(({ action }) => action.type === 'attack');
  const index = at ?? (basic < 0 ? next.rules.length : basic);
  next.rules.splice(position(index, next.rules.length), 0, rule);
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
  next.targetPriorities.forEach((p, i) => {
    if (p.label) p.label = p.label.replace(/^P\d+(?=:)/, `P${i + 1}`);
  });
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

export function setQuickCondition(
  script: CharacterScript,
  id: string,
  subject: HealthSubject | null,
  hp: number,
): CharacterScript {
  const next = structuredClone(script);
  const rule = next.rules.find((item) => item.id === id);
  if (!rule) return script;
  const conditions = [...getRuleConditions(rule)];
  if (
    subject &&
    next.version === 3 &&
    rule.action.type === 'attack' &&
    conditions.length === 1 &&
    conditions[0].subject === 'any_enemy' &&
    conditions[0].predicate === 'exists'
  ) {
    conditions[0] = defaultCondition(rule.action, next.version);
  }
  const index = conditions.findIndex(
    (c) =>
      c.predicate === 'hp_below' &&
      (c.subject === 'self' || c.subject === 'ally' || c.subject === 'current_enemy'),
  );
  if (!subject) {
    if (index < 0) return script;
    conditions.splice(index, 1);
  } else {
    if (!Number.isFinite(hp)) return script;
    const threshold = lowHealth(subject, Math.min(100, Math.max(1, hp)));
    // The healing tutorial checks the primary condition, even in a compound rule.
    if (subject === 'ally' && rule.action.type === 'use_skill' && rule.action.param?.value === 'ally_heal') {
      if (index >= 0) conditions.splice(index, 1);
      conditions.unshift(threshold);
    } else {
      conditions[index < 0 ? conditions.length : index] = threshold;
    }
  }
  rule.condition = conditions[0] ?? defaultCondition(rule.action, script.version);
  if (conditions.length > 1) rule.conditions = conditions;
  else delete rule.conditions;
  return next;
}
