import { LevelUpBonus } from '../core/roster';

interface LevelUpArgs {
  characterName: string;
  newLevel: number;
  hpGain: number;
  atkGain: number;
  defGain: number;
  bonuses: LevelUpBonus[];
}

export function showLevelUpScreen(args: LevelUpArgs): Promise<LevelUpBonus> {
  return new Promise(resolve => {
    const overlay = document.getElementById('levelup-overlay')!;
    const charNameEl = document.getElementById('levelup-char-name')!;
    const levelEl = document.getElementById('levelup-level')!;
    const statsEl = document.getElementById('levelup-stats')!;
    const bonusesEl = document.getElementById('levelup-bonuses')!;

    charNameEl.textContent = args.characterName;
    levelEl.textContent = `Уровень ${args.newLevel}!`;
    statsEl.textContent = `+${args.hpGain} HP, +${args.atkGain} ATK, +${args.defGain} DEF`;

    bonusesEl.innerHTML = '';
    for (const bonus of args.bonuses) {
      const btn = document.createElement('button');
      btn.className = 'levelup-bonus-btn';
      btn.textContent = bonus.label;
      btn.addEventListener('click', () => {
        overlay.style.display = 'none';
        resolve(bonus);
      });
      bonusesEl.appendChild(btn);
    }

    overlay.style.display = 'flex';
  });
}
