import { BASE_CHAR_SKILL_DEFS } from '../core/scriptEngine';
import type { QuickLessonParams } from '../ui/arenaPrepScreen';
import { addQuickRule, setQuickTarget } from './quickRules';

const titles = {
  priority: 'Лира · Первая цель',
  heal: 'Фрея · Лечение союзника',
  skill: 'Лира · Приём по готовности',
};

export function quickLesson({ kind, selectedCharIds, objectives, read, apply }: QuickLessonParams) {
  const healer = kind === 'heal';
  const hero = healer ? 'healer' : 'archer';
  const requested = objectives.find((o) => o.criterion.type === 'skill_uses')?.criterion;
  const skills = BASE_CHAR_SKILL_DEFS[hero];
  const skill =
    skills.find((s) => requested?.type === 'skill_uses' && s.id === requested.skillId) ?? skills[0];
  const card = document.createElement('div');
  card.dataset.quickLessonKind = kind;
  card.style.cssText =
    'flex:none;display:grid;gap:6px;border:1px solid #82debf4a;border-radius:8px;padding:10px 12px;background:#15343f;color:#d4e6ed;font-size:12px;line-height:1.45;';
  const title = document.createElement('strong');
  title.style.cssText = 'color:var(--hud-mint);font-size:13px;';
  title.textContent = titles[kind];
  const body = document.createElement('div');
  card.append(title, body);

  if (!selectedCharIds.includes(hero)) {
    body.textContent = healer
      ? 'Добавь Фрею в отряд, чтобы настроить лечение.'
      : 'Добавь Лиру в отряд, чтобы настроить приказ.';
    return card;
  }

  const script = read(hero);
  if (
    script.rules.some((rule) => rule.action.type === 'switch_target') ||
    (kind === 'priority' && script.version === 1)
  ) {
    body.textContent = 'В этом скрипте смену цели задают сами приказы. Проверь их условия во вкладке «Скрипт».';
    return card;
  }

  const button = document.createElement('button');
  button.dataset.quickLesson = kind;
  button.style.cssText =
    'justify-self:start;padding:7px 12px;border:1px solid #8de5cc;border-radius:5px;background:var(--hud-mint);color:#0a2529;font-weight:800;font-size:12px;';
  if (kind === 'priority') {
    if (
      script.version !== 1 &&
      script.targetPriorities.some(
        (p) => !p.enabled && p.selector.type === 'enemy_class' && p.selector.value === 'support',
      )
    ) {
      body.textContent = 'Приоритет лекарей отключён. Включи его в редакторе и поставь первым.';
      return card;
    }
    body.textContent = 'Лекарь восстанавливает здоровье Громиле. Пусть Лира сначала атакует лекарей.';
    button.textContent = 'Сначала бить лекарей';
    button.onclick = () => apply(hero, setQuickTarget(read(hero), { type: 'enemy_class', value: 'support' }));
  } else {
    const existing = script.rules.find(
      ({ action }) =>
        action.type === 'use_skill' && action.param?.type === 'skill_id' && action.param.value === skill.id,
    );
    if (existing) {
      body.textContent = !existing.enabled
        ? `Приказ «${skill.name}» отключён. Включи его в редакторе, чтобы продолжить.`
        : healer
          ? 'Укажи в правиле лечения, при каком здоровье союзнику нужна помощь.'
          : `Добавь к приказу «${skill.name}» условие готовности приёма.`;
      return card;
    }
    body.textContent = healer
      ? 'Если здоровье союзника ниже 70%, Фрея применит лечение, как только оно будет готово.'
      : `Лира применит «${skill.name}», как только приём будет готов.`;
    button.textContent = `Добавить «${skill.name}»`;
    // Another edit may leave the lesson text unchanged. Always use the current script.
    button.onclick = () => apply(hero, addQuickRule(read(hero), skill.id, 0));
  }
  card.append(button);
  return card;
}
