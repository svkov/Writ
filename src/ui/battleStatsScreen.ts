import { EntityBattleStats } from '../core/combatStats';

interface BattleStatsArgs {
  elapsedSec: number;
  stats: EntityBattleStats[];
}

export function showBattleStatsScreen(args: BattleStatsArgs): Promise<void> {
  return new Promise(resolve => {
    const overlay = document.getElementById('battle-stats-overlay');
    const timeEl = document.getElementById('bstats-time');
    const tableEl = document.getElementById('bstats-table');
    const btnEl = document.getElementById('bstats-btn') as HTMLButtonElement | null;
    if (!overlay || !timeEl || !tableEl || !btnEl) { resolve(); return; }

    const mm = Math.floor(args.elapsedSec / 60);
    const ss = String(Math.floor(args.elapsedSec % 60)).padStart(2, '0');
    timeEl.textContent = `${mm}:${ss}`;

    tableEl.innerHTML = '';

    // Header
    const header = document.createElement('tr');
    header.innerHTML = `
      <th></th>
      <th>Нанесено урона</th>
      <th>Лечение</th>
      <th>Получено урона</th>
      <th>Скрипт</th>
    `;
    tableEl.appendChild(header);

    for (const s of args.stats) {
      const row = document.createElement('tr');
      const scriptInfo = s.scriptFirings > 0 || s.scriptSilences > 0
        ? `Сработал ${s.scriptFirings} · Пропусков ${s.scriptSilences}`
        : '—';
      row.innerHTML = `
        <td class="bstats-name">${s.displayName}</td>
        <td>${s.damageDealt > 0 ? s.damageDealt : '—'}</td>
        <td>${s.healingDone > 0 ? s.healingDone : '—'}</td>
        <td>${s.damageReceived > 0 ? s.damageReceived : '—'}</td>
        <td class="bstats-script">${scriptInfo}</td>
      `;
      tableEl.appendChild(row);
    }

    btnEl.onclick = () => {
      overlay.style.display = 'none';
      resolve();
    };

    overlay.style.display = 'flex';
  });
}
