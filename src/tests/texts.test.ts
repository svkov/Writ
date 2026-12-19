import { describe, expect, it } from 'vitest';
import { TEXTS, getCharacterDisplayName, setText, setTextf, text, textf } from '../content/texts';

function assertTextIdTypeSafety() {
  // @ts-expect-error unknown text ids must fail during `tsc`.
  text('missing.copy.id');
}
void assertTextIdTypeSafety;

describe('Text/Copy registry', () => {
  it('returns registered static copy by typed id', () => {
    expect(text('title.logo')).toBe('WRIT');
    expect(text('worldmap.action.start')).toBe(TEXTS['worldmap.action.start']);
  });

  it('formats parameterized copy without local UI string assembly', () => {
    expect(textf('worldmap.locked.complete', { missionName: 'Дорога разбойников' }))
      .toBe('Для разблокировки пройди «Дорога разбойников»');
    expect(textf('stat.bonus.damage', { amount: 2 })).toBe('+2 к урону');
  });

  it('writes stable data-text-id hooks for migrated UI copy', () => {
    const staticEl = { dataset: {}, textContent: '' } as unknown as HTMLElement;
    setText(staticEl, 'worldmap.subtitle');
    expect(staticEl.textContent).toBe('Выбери миссию');
    expect(staticEl.dataset.textId).toBe('worldmap.subtitle');

    const formattedEl = { dataset: {}, textContent: '' } as unknown as HTMLElement;
    setTextf(formattedEl, 'worldmap.locked.complete', { missionName: 'Лагерь с лекарем' });
    expect(formattedEl.textContent).toBe('Для разблокировки пройди «Лагерь с лекарем»');
    expect(formattedEl.dataset.textId).toBe('worldmap.locked.complete');
  });

  it('contains Sprint 55 terminology and migrated content ids', () => {
    [
      'term.skill.combat',
      'term.skill.tree',
      'term.health',
      'term.damage',
      'term.defense',
      'term.recovery',
      'stat.health.compact',
      'status.marked.label',
      'status.poison.label',
      'status.shield.label',
      'equipment.demon_hunter_bow.name',
      'hero.zara.passive.desc',
      'skill.precise_shot.desc',
      'worldmap.node.s8.name',
      'ruleTemplate.skill_rotation.desc',
      'sandbox.action.start',
      'feedback.status.delivered',
      'shell.tab.skills',
    ].forEach((id) => {
      expect(TEXTS[id as keyof typeof TEXTS]).toBeTruthy();
    });
  });

  it('does not keep raw technical terms in player-facing registry values', () => {
    const values = Object.values(TEXTS);
    const violations = values.filter((value) =>
      /\b(?:ATK|DEF|HP|CD)\b/.test(value) ||
      /\b(?:marked|poison|shield)\b/i.test(value) ||
      /скилл/i.test(value),
    );

    expect(violations).toEqual([]);
  });

  it('maps character ids to display names without leaking unknown ids', () => {
    expect(getCharacterDisplayName('archer')).toBe('Лира');
    expect(getCharacterDisplayName('healer')).toBe('Фрея');
    expect(getCharacterDisplayName('unknown_runtime_id')).toBe('Герой');
  });

  it('объясняет запасную цель, приказы и пропуск боя без слов из отладчика', () => {
    const fallback = textf('editor.flow.priorityFallbackTarget', { target: 'Лекарь' });
    expect(fallback).toContain('Лекарь');
    const messages = [fallback, ...Object.values(TEXTS)];
    expect(messages.filter(line => /\b(?:fallback|anonId|skip)\b|за тик|исполнимо[гме]|в цикл|пресет|апгрейд/i.test(line))).toEqual([]);
  });
});
