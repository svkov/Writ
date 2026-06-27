import { describe, expect, it } from 'vitest';
import { TEXTS, setText, setTextf, text, textf } from '../content/texts';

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
});
