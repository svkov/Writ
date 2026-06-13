import type { EquipmentItem } from '../core/equipment';
import { getItemStatSummary } from '../core/equipment';

function rarityColor(rarity: EquipmentItem['rarity']): string {
  switch (rarity) {
    case 'rare': return '#6fb4ff';
    case 'uncommon': return '#7ddc8b';
    default: return '#b8b8b8';
  }
}

export function renderLootChoices(
  container: HTMLElement,
  items: EquipmentItem[],
  selectedItemId: string | null,
  onSelect: (itemId: string) => void,
) {
  container.innerHTML = '';
  container.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;';

  for (const item of items) {
    const selected = item.id === selectedItemId;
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
      `border:2px solid ${selected ? '#2f8cff' : rarityColor(item.rarity)}`,
      `background:${selected ? '#16233a' : '#121926'}`,
      'color:#f4f7fb',
      'cursor:pointer',
    ].join(';');
    card.addEventListener('click', () => onSelect(item.id));

    const name = document.createElement('div');
    name.style.cssText = `font-size:15px;font-weight:bold;color:${selected ? '#9fd0ff' : rarityColor(item.rarity)};`;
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

    container.appendChild(card);
  }
}
