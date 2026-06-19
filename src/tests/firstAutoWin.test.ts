import { describe, expect, it } from 'vitest';
import { shouldCelebrateFirstAutoWin } from '../core/firstAutoWin';

const baseProfile = {
  automationUnlocked: true,
  firstAutoWinShown: false,
};

const baseContext = {
  runMode: 'story' as const,
  wonWithoutInput: true,
  scriptRunning: true,
  skipped: false,
};

describe('shouldCelebrateFirstAutoWin', () => {
  it('празднует первую story auto/script победу без ручного ввода', () => {
    expect(shouldCelebrateFirstAutoWin(baseProfile, baseContext)).toBe(true);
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
});
