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
  return context.levelId > 1;
}
