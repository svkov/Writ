import { CharacterDef } from '../core/roster';

export function showUnlockScreen(def: CharacterDef): Promise<void> {
  return new Promise(resolve => {
    const overlay = document.getElementById('unlock-overlay')!;
    const nameEl = document.getElementById('unlock-char-name')!;
    const descEl = document.getElementById('unlock-char-desc')!;
    const btnEl = document.getElementById('unlock-btn')!;

    nameEl.textContent = `${def.name} присоединился!`;

    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    descEl.innerHTML = `<em>"${esc(def.quote)}"</em><br><br><strong>${esc(def.passiveName)}:</strong> ${esc(def.passiveDesc)}`;

    const handler = () => {
      overlay.style.display = 'none';
      btnEl.removeEventListener('click', handler);
      resolve();
    };
    btnEl.addEventListener('click', handler);

    overlay.style.display = 'flex';
  });
}
