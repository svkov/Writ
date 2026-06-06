import { CharacterDef } from '../core/roster';

const DESCRIPTIONS: Record<string, string> = {
  healer: 'Лечит союзников с наименьшим HP. Автоматически поддерживает команду.',
  paladin: 'Принимает урон за союзников. Провокация переключает всех врагов на него.',
};

export function showUnlockScreen(def: CharacterDef): Promise<void> {
  return new Promise(resolve => {
    const overlay = document.getElementById('unlock-overlay')!;
    const nameEl = document.getElementById('unlock-char-name')!;
    const descEl = document.getElementById('unlock-char-desc')!;
    const btnEl = document.getElementById('unlock-btn')!;

    nameEl.textContent = `${def.name} присоединился!`;
    descEl.textContent = DESCRIPTIONS[def.id] ?? '';

    const handler = () => {
      overlay.style.display = 'none';
      btnEl.removeEventListener('click', handler);
      resolve();
    };
    btnEl.addEventListener('click', handler);

    overlay.style.display = 'flex';
  });
}
