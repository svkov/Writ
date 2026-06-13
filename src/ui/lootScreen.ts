import type { EquipmentItem } from '../core/equipment';
import { getItemStatSummary } from '../core/equipment';

function rarityColor(rarity: EquipmentItem['rarity']): string {
  switch (rarity) {
    case 'rare': return '#6fb4ff';
    case 'uncommon': return '#7ddc8b';
    default: return '#b8b8b8';
  }
}

export function showLootScreen(items: EquipmentItem[]): Promise<string | null> {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'background:rgba(6,9,14,0.82)',
      'z-index:650',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'font-family:system-ui,-apple-system,sans-serif',
    ].join(';');
    overlay.dataset.lootOverlay = 'true';

    const panel = document.createElement('div');
    panel.style.cssText = [
      'width:min(860px,92vw)',
      'padding:24px',
      'border-radius:16px',
      'background:linear-gradient(180deg,#171d29,#0f141d)',
      'border:1px solid #30405a',
      'box-shadow:0 24px 64px rgba(0,0,0,0.45)',
      'color:#f4f7fb',
    ].join(';');

    const title = document.createElement('div');
    title.style.cssText = 'font-size:26px;font-weight:bold;color:#f1c40f;margin-bottom:6px;';
    title.textContent = 'Трофей победы';
    panel.appendChild(title);

    const subtitle = document.createElement('div');
    subtitle.style.cssText = 'font-size:13px;color:#96a3bb;margin-bottom:18px;';
    subtitle.textContent = 'Выбери один предмет или пропусти награду.';
    panel.appendChild(subtitle);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;';
    for (const item of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.dataset.lootCard = item.id;
      card.style.cssText = [
        'display:flex',
        'flex-direction:column',
        'gap:8px',
        'text-align:left',
        'padding:14px',
        'border-radius:12px',
        `border:1px solid ${rarityColor(item.rarity)}`,
        'background:#121926',
        'color:#f4f7fb',
        'cursor:pointer',
      ].join(';');
      card.addEventListener('click', () => {
        overlay.remove();
        resolve(item.id);
      });

      const name = document.createElement('div');
      name.style.cssText = `font-size:15px;font-weight:bold;color:${rarityColor(item.rarity)};`;
      name.textContent = item.name;
      card.appendChild(name);

      const meta = document.createElement('div');
      meta.style.cssText = 'font-size:11px;color:#7f8daa;text-transform:uppercase;letter-spacing:.08em;';
      meta.textContent = `${item.slot} · ${item.rarity}`;
      card.appendChild(meta);

      for (const line of getItemStatSummary(item)) {
        const text = document.createElement('div');
        text.style.cssText = 'font-size:12px;color:#d4dced;line-height:1.45;';
        text.textContent = line;
        card.appendChild(text);
      }

      grid.appendChild(card);
    }
    panel.appendChild(grid);

    const skipRow = document.createElement('div');
    skipRow.style.cssText = 'display:flex;justify-content:center;margin-top:18px;';
    const skipButton = document.createElement('button');
    skipButton.type = 'button';
    skipButton.dataset.lootSkip = 'true';
    skipButton.textContent = 'Пропустить';
    skipButton.style.cssText = [
      'border:1px solid #3b465d',
      'background:#161c28',
      'color:#c9d3e8',
      'border-radius:999px',
      'padding:10px 22px',
      'font-size:13px',
      'font-weight:bold',
      'cursor:pointer',
    ].join(';');
    skipButton.addEventListener('click', () => {
      overlay.remove();
      resolve(null);
    });
    skipRow.appendChild(skipButton);
    panel.appendChild(skipRow);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
  });
}
