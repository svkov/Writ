interface LevelUpArgs {
  characterName: string;
  newLevel: number;
  hpGain: number;
  atkGain: number;
  defGain: number;
}

export function showLevelUpScreen(args: LevelUpArgs): Promise<void> {
  return new Promise(resolve => {
    const overlay = document.getElementById('levelup-overlay');
    const charNameEl = document.getElementById('levelup-char-name');
    const levelEl = document.getElementById('levelup-level');
    const statsEl = document.getElementById('levelup-stats');
    const skillpointEl = document.getElementById('levelup-skillpoint');
    const okBtn = document.getElementById('levelup-ok-btn') as HTMLButtonElement | null;
    if (!overlay || !charNameEl || !levelEl || !statsEl || !skillpointEl || !okBtn) {
      resolve();
      return;
    }

    charNameEl.textContent = args.characterName;
    levelEl.textContent = `Уровень ${args.newLevel}!`;
    statsEl.textContent =
      `+${args.hpGain} HP,  +${args.atkGain} ATK,  +${args.defGain} DEF`;
    skillpointEl.textContent = '✦ +1 очко скиллов — трать в Мастерской';

    okBtn.onclick = () => {
      overlay.style.display = 'none';
      resolve();
    };

    overlay.style.display = 'flex';
  });
}
