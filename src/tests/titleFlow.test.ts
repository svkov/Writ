import { describe, expect, it } from 'vitest';
import { getTitleMenuActions, isProfileResetAction } from '../core/titleFlow';

describe('titleFlow', () => {
  it('показывает Continue только при наличии профиля', () => {
    expect(getTitleMenuActions(false).map(action => action.id)).toEqual(['new', 'sandbox']);
    expect(getTitleMenuActions(true).map(action => action.id)).toEqual(['continue', 'new', 'sandbox']);
  });

  it('делает primary-кнопкой Continue для существующего профиля и New Game для нового', () => {
    expect(getTitleMenuActions(true)[0]).toMatchObject({ id: 'continue', primary: true });
    expect(getTitleMenuActions(false)[0]).toMatchObject({ id: 'new', primary: true });
  });

  it('считает сбросом только New Game', () => {
    expect(isProfileResetAction('new')).toBe(true);
    expect(isProfileResetAction('continue')).toBe(false);
    expect(isProfileResetAction('sandbox')).toBe(false);
  });
});
