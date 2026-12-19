import type { EquipmentItem } from '../core/equipment';
import { getItemStatSummary } from '../core/equipment';
import { itemIcon, itemCaption } from './itemArt';
import { is3D } from '../editionMode';
import type { CharacterClass } from '../core/components';
import { text, textf } from '../content/texts';

function rarityColor(rarity: EquipmentItem['rarity']): string {
  switch (rarity) {
    case 'rare': return '#6fb4ff';
    case 'uncommon': return '#7ddc8b';
    default: return '#b8b8b8';
  }
}

const SLOT_LABELS: Record<EquipmentItem['slot'], string> = {
  weapon: text('equipment.slot.weapon'),
  armor: text('equipment.slot.armor'),
  relic: text('equipment.slot.relic'),
};

const RARITY_LABELS: Record<EquipmentItem['rarity'], string> = {
  common: text('equipment.rarity.common'),
  uncommon: text('equipment.rarity.uncommon'),
  rare: text('equipment.rarity.rare'),
};

const CLASS_LABELS: Record<CharacterClass, string> = {
  archer: text('workshop.class.archer'),
  support: text('workshop.class.support'),
  mage: text('workshop.class.mage'),
  warrior: text('workshop.class.warrior'),
};

function formatClassFit(item: EquipmentItem): string {
  return textf('result.loot.fit', {
    classes: item.allowedClasses.map(characterClass => CLASS_LABELS[characterClass]).join(' / '),
  });
}

function createLootCard(item: EquipmentItem, options: {
  selected?: boolean;
  button?: boolean;
  onSelect?: (itemId: string) => void;
}): HTMLElement {
  const selected = options.selected ?? false;
  const card = options.button ? document.createElement('button') : document.createElement('section');
  if (options.button) {
    (card as HTMLButtonElement).type = 'button';
    card.dataset.lootCard = item.id;
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => options.onSelect?.(item.id));
  } else {
    card.dataset.lootGrantedCard = item.id;
  }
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
  ].join(';');
  if (options.button) card.style.cursor = 'pointer';

  const name = document.createElement('div');
  name.style.cssText = `font-size:15px;font-weight:bold;color:${selected ? '#9fd0ff' : rarityColor(item.rarity)};`;
  name.textContent = item.name;
  const heading = document.createElement('div');
  heading.style.cssText = 'display:flex;align-items:center;gap:10px';
  heading.append(itemIcon(item.id), name);
  card.appendChild(heading);
  card.title = getItemStatSummary(item).join('\n');

  const meta = document.createElement('div');
  meta.style.cssText = 'font-size:11px;color:#7f8daa;text-transform:uppercase;letter-spacing:.08em;';
  meta.textContent = textf('result.loot.meta', {
    slot: SLOT_LABELS[item.slot],
    rarity: RARITY_LABELS[item.rarity],
  });
  card.appendChild(meta);

  const fit = document.createElement('div');
  fit.style.cssText = 'font-size:12px;color:#f0c36a;line-height:1.45;font-weight:700;';
  fit.textContent = formatClassFit(item);
  card.appendChild(fit);

  for (const line of is3D ? [itemCaption(item)] : getItemStatSummary(item)) {
    const text = document.createElement('div');
    text.style.cssText = 'font-size:12px;color:#d4dced;line-height:1.45;';
    text.textContent = line;
    card.appendChild(text);
  }

  return card;
}

export function renderGrantedLootItems(container: HTMLElement, items: EquipmentItem[]) {
  container.innerHTML = '';
  container.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;';

  for (const item of items) {
    container.appendChild(createLootCard(item, { button: false }));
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
    container.appendChild(createLootCard(item, { selected, button: true, onSelect }));
  }
}
