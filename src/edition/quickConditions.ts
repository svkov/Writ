import {
  APPLIED_STATUS_OPTIONS,
  ATTACK_TYPE_OPTIONS,
  CLASS_OPTIONS,
  PREDICATES_FOR_SUBJECT,
  SKILL_TAG_OPTIONS,
  getCharacterSkillDefs,
  getConditionPercentageOptions,
  getConditionStatusOptions,
  getDefaultParam,
  type ConditionBlock,
  type ConditionParam,
  type ConditionPredicate,
  type ConditionSubject,
} from '../core/scriptEngine';

interface ParamChoice {
  label: string;
  param: NonNullable<ConditionParam>;
  disabled?: boolean;
  title?: string;
}

export function quickPredicates(subject: ConditionSubject, field: boolean, saved?: ConditionPredicate) {
  const options = PREDICATES_FOR_SUBJECT[subject];
  if (!field && !saved) return options;
  const extra: typeof options = [];
  if (subject === 'self') {
    extra.push(
      { value: 'in_danger', label: 'В опасном круге' },
      { value: 'enemy_near', label: 'Рядом с врагом' },
    );
  } else if (subject === 'current_enemy' || subject === 'any_enemy') {
    extra.push({ value: 'winding_up', label: 'Готовит удар' });
  } else if (subject === 'ally') {
    extra.push({ value: 'exists', label: 'В строю' });
  }
  return [...options, ...extra.filter(option => field || option.value === saved)];
}

export function paramChoices(
  charId: string,
  subject: ConditionSubject,
  predicate: ConditionPredicate,
): ParamChoice[] {
  switch (predicate) {
    case 'is_ready':
    case 'is_recharging':
      return getCharacterSkillDefs(charId).map(({ id, name }) => ({
        label: name,
        param: { type: 'skill_id', value: id },
      }));
    case 'has_class':
      return CLASS_OPTIONS.map(({ value, label }) => ({ label, param: { type: 'enemy_class', value } }));
    case 'has_attack_type':
      return ATTACK_TYPE_OPTIONS.map(({ value, label }) => ({
        label,
        param: { type: 'attack_type', value },
      }));
    case 'has_skill_tag':
      return SKILL_TAG_OPTIONS.map(({ value, label }) => ({ label, param: { type: 'skill_tag', value } }));
    case 'applies_status':
      return APPLIED_STATUS_OPTIONS.map(({ value, label }) => ({
        label,
        param: { type: 'status_effect', value },
      }));
    case 'has_status':
      return getConditionStatusOptions(charId, subject).map(({ value, ...option }) => ({
        ...option,
        param: { type: 'status_effect', value },
      }));
    default:
      return [];
  }
}

export function healthThreshold(
  charId: string,
  subject: ConditionSubject,
  predicate: ConditionPredicate,
  value: number,
  previous = 0,
): number {
  const locked = getConditionPercentageOptions(charId, subject, predicate).filter(
    (option) => option.disabled,
  );
  const maximum = predicate === 'hp_above' ? 99 : 100;
  let hp = Math.min(maximum, Math.max(1, Math.round(value)));
  // A range has no disabled ticks. Skip a locked value in the direction of travel.
  while (locked.some((option) => option.value === hp)) hp += previous > hp ? -1 : 1;
  return hp;
}

export function chooseCondition(
  charId: string,
  current: ConditionBlock,
  subject: ConditionSubject,
  requested: ConditionPredicate,
  actionSkill?: string,
  field = false,
): ConditionBlock {
  const allowed = quickPredicates(subject, field);
  const predicate = allowed.find((item) => item.value === requested)?.value ?? allowed[0].value;
  if (predicate === 'hp_below' || predicate === 'hp_above') {
    const hp = current.param?.type === 'percentage' ? current.param.value : 50;
    return {
      subject,
      predicate,
      param: { type: 'percentage', value: healthThreshold(charId, subject, predicate, hp) },
    };
  }
  const choices = paramChoices(charId, subject, predicate).filter((option) => !option.disabled);
  const preferred = getDefaultParam(subject, predicate)?.value ?? actionSkill;
  const pick =
    choices.find(({ param }) => param.type === current.param?.type && param.value === current.param.value) ??
    choices.find(({ param }) => param.value === preferred) ??
    choices[0];
  return { subject, predicate, param: pick?.param ?? null };
}
