import type { EnemyViewModel } from '../core/enemyViewModel';
import { text, textf } from '../content/texts';

/**
 * Единственный builder карточки угрозы для аренa-prep и sandbox-prep.
 *
 * `mode: 'scene'` — canvas-hover карточка (фиксируется по клику на врага).
 * `mode: 'compact'` — chip в правой панели «Угрозы и цели».
 *
 * Источник данных — один и тот же `EnemyViewModel` (per-entity при scene,
 * агрегат по имени при compact), так что текст не расходится между двумя
 * способами отрисовки одной и той же угрозы.
 */
export function createThreatCard(
  enemy: EnemyViewModel,
  mode: 'compact' | 'scene',
  options: { displayName?: string } = {},
): HTMLElement {
  const { displayName } = options;
  const heading = mode === 'scene' ? text('prep.threat.sceneTitle') : enemy.name;
  const name = displayName ?? enemy.name;

  if (mode === 'scene') {
    const card = document.createElement('div');
    card.dataset.prepThreatMode = 'scene';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">
        <div>
          <div style="font-size:11px;letter-spacing:.08em;color:#7bbcff;font-weight:bold;">${heading}</div>
          <div style="font-size:20px;font-weight:bold;margin-top:4px;">${name}</div>
        </div>
        <div style="font-size:11px;font-weight:bold;color:#f0c36a;text-transform:uppercase;letter-spacing:.06em;">${enemy.roleLabel}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px;">
        <div style="padding:8px;border-radius:10px;background:#131c29;border:1px solid #243244;"><div data-text-id="stat.health.compact" style="font-size:10px;color:#7a8ea9;">${text('stat.health.compact')}</div><div style="font-size:15px;font-weight:bold;">${enemy.hp}</div></div>
        <div style="padding:8px;border-radius:10px;background:#131c29;border:1px solid #243244;"><div data-text-id="stat.damage.compact" style="font-size:10px;color:#7a8ea9;">${text('stat.damage.compact')}</div><div style="font-size:15px;font-weight:bold;">${enemy.atk}</div></div>
        <div style="padding:8px;border-radius:10px;background:#131c29;border:1px solid #243244;"><div data-text-id="stat.defense.compact" style="font-size:10px;color:#7a8ea9;">${text('stat.defense.compact')}</div><div style="font-size:15px;font-weight:bold;">${enemy.def}</div></div>
      </div>
      <div style="font-size:13px;line-height:1.55;color:#d7e5f5;margin-top:12px;">${enemy.summary}</div>
      ${enemy.focusHint ? `<div style="font-size:12px;font-weight:bold;color:#8fd3ff;margin-top:10px;">${enemy.focusHint}</div>` : ''}
      <div style="margin-top:12px;font-size:11px;color:#92a8c2;line-height:1.55;">
        ${(enemy.tactics.length > 0 ? textf('prep.threat.tactics', { tactics: enemy.tactics.join(' · ') }) : '')}
      </div>
    `;
    return card;
  }

  const chip = document.createElement('div');
  chip.dataset.enemyAiCard = enemy.name;
  chip.dataset.prepThreatMode = 'compact';
  chip.style.cssText = 'padding:10px 12px;border-radius:12px;background:#121924;border:1px solid #243244;';
  chip.innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
      <div style="font-size:13px;font-weight:bold;">${enemy.name}</div>
      <div style="font-size:10px;font-weight:bold;color:#f0c36a;letter-spacing:.06em;text-transform:uppercase;">${enemy.roleLabel}</div>
    </div>
    <div style="font-size:12px;color:#d7e5f5;line-height:1.55;margin-top:6px;">${enemy.summary}</div>
    ${enemy.focusHint ? `<div style="font-size:11px;font-weight:bold;color:#8fd3ff;margin-top:6px;">${enemy.focusHint}</div>` : ''}
  `;
  return chip;
}
