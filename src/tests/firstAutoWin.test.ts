import { describe, expect, it } from 'vitest';
import { shouldCelebrateFirstAutoWin } from '../core/firstAutoWin';

const baseProfile = {
  automationUnlocked: true,
  firstAutoWinShown: false,
};

const baseContext = {
  runMode: 'story' as const,
  levelId: 4,
  wonWithoutInput: true,
  scriptRunning: true,
  skipped: false,
};

describe('shouldCelebrateFirstAutoWin', () => {
  it('празднует первую story auto/script победу без ручного ввода на L4 после unlock-а', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, baseContext)).toBe(true);
  });

  it('не празднует на L6, даже если !firstAutoWinShown (инвариант уровня)', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, levelId: 6 })).toBe(false);
  });

  it('не празднует на L3 manual-only уровне и L5+ поздних уровнях', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, levelId: 3 })).toBe(false);
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, levelId: 5 })).toBe(false);
  });

  it('не празднует ручную победу на L4-узле разблокировки', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, scriptRunning: false })).toBe(false);
  });

  it('не празднует до unlock автоматизации', () => {
    expect(shouldCelebrateFirstAutoWin({
      ...baseProfile,
      automationUnlocked: false,
    }, baseContext)).toBe(false);
  });

  it('не празднует повторно', () => {
    expect(shouldCelebrateFirstAutoWin({
      ...baseProfile,
      firstAutoWinShown: true,
    }, baseContext)).toBe(false);
  });

  it('не считает ручной бой, skip, sandbox и endless первой авто-победой', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, wonWithoutInput: false })).toBe(false);
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, scriptRunning: false })).toBe(false);
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, skipped: true })).toBe(false);
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, runMode: 'sandbox' })).toBe(false);
    expect(shouldCelebrateFirstAutoWin(baseProfile, { ...baseContext, runMode: 'endless' })).toBe(false);
  });

  it('не празднует L4 auto-run после ручного перехвата в этом же бою', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, {
      ...baseContext,
      wonWithoutInput: false,
      scriptRunning: true,
    })).toBe(false);
  });
});
