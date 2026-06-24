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

  // Инвариант Sprint 43: automation открывается после ручной победы на первом L4-узле.
  // Следующий story-узел карты тоже использует levelId=4, поэтому первая авто-победа
  // проверяется по уровню unlock-а, а не по `AUTOMATION_UNLOCK_LEVEL_ID + 1`.
  // См. docs/architecture/decision-log.md "First-auto-win level gate superseded...".
  const firstAutoWinLevelId = AUTOMATION_UNLOCK_LEVEL_ID;
  return context.levelId === firstAutoWinLevelId;
}
