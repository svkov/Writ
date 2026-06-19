interface FirstAutoWinProfile {
  automationUnlocked: boolean;
  firstAutoWinShown: boolean;
}

interface FirstAutoWinContext {
  runMode: 'story' | 'sandbox' | 'endless';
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
  return context.wonWithoutInput;
}
