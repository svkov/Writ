import { AUTOMATION_UNLOCK_LEVEL_ID } from './levelManager';

interface FirstAutoWinProfile {
  automationUnlocked: boolean;
  firstAutoWinShown: boolean;
}

interface FirstAutoWinContext {
  runMode: 'story' | 'sandbox' | 'endless';
  levelId: number;
  wonWithoutInput: boolean;
  scriptRunning: boolean;
  skipped: boolean;
}

export function shouldCelebrateFirstAutoWin(
  profile: FirstAutoWinProfile,
  context: FirstAutoWinContext,
): boolean {
  if (profile.firstAutoWinShown) return false;
  if (!profile.automationUnlocked) return false;
  if (context.runMode !== 'story') return false;
  if (context.skipped) return false;
  if (!context.scriptRunning) return false;
  if (!context.wonWithoutInput) return false;

  // Инвариант: плашка первого авто-berosus показывается только на уровне,
  // на котором возможна первая авто-победа — это уровень, следующий за разблокировкой
  // автоматизации (AUTOMATION_UNLOCK_LEVEL_ID + 1). На уровне разблокировки (L2)
  // ручного выигрыш еще не было; автоматизация становится доступной только после L2.
  // Если геймер не использовал авто на L3+ и впервые зашёл на L6 — плашка НЕ кажет.
  // См. docs/architecture/decision-log.md "first-auto-win level gate invariant".
  const firstAutoWinLevelId = AUTOMATION_UNLOCK_LEVEL_ID + 1;
  return context.levelId === firstAutoWinLevelId;
}
