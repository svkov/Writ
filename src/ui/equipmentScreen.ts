import { CHARACTER_DEFS, roster } from '../core/roster';
import {
  EquipmentItem,
  EquipmentSlot,
  getItemStatSummary,
  listCompatibleItems,
} from '../core/equipment';

interface EquipmentPanelOptions {
  activeCharId: string;
  onActiveCharChange: (charId: string) => void;
  onEquipmentChanged: () => void;
}

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  relic: 'Реликвия',
};

const SLOT_ORDER: EquipmentSlot[] = ['weapon', 'armor', 'relic'];

function itemTone(item: EquipmentItem): string {
  switch (item.rarity) {
    case 'rare': return '#6fb4ff';
    case 'uncommon': return '#7ddc8b';
    default: return '#b8b8b8';
  }
}

function formatDelta(base: number, current: number, suffix = ''): string {
  const roundedBase = Math.round(base * 10) / 10;
  const roundedCurrent = Math.round(current * 10) / 10;
  if (roundedBase === roundedCurrent) return `${roundedCurrent}${suffix}`;
  return `${roundedBase}${suffix} → ${roundedCurrent}${suffix}`;
}

function createSlotRow(
  slot: EquipmentSlot,
  charId: string,
  ownedItemIds: string[],
  onEquipmentChanged: () => void,
): HTMLElement {
  const state = roster.getState(charId);
  const def = roster.getDef(charId);
  if (!state || !def) return document.createElement('div');

  const currentItemId = state.equipment[slot];
  const loadoutStates = roster.getUnlocked().map(unlocked => ({
    id: unlocked.id,
    equipment: unlocked.equipment,
  }));
  const compatibleItems = listCompatibleItems(
    slot,
    def.characterClass,
    ownedItemIds,
    loadoutStates,
    charId,
  );

  const row = document.createElement('label');
  row.style.cssText = 'display:grid;grid-template-columns:92px 1fr;gap:10px;align-items:center;';
  row.dataset.equipmentSlot = slot;

  const title = document.createElement('div');
  title.style.cssText = 'font-size:12px;color:#8c96aa;font-weight:bold;';
  title.textContent = SLOT_LABELS[slot];
  row.appendChild(title);

  const select = document.createElement('select');
  select.style.cssText = [
    'background:#1a2030',
    'color:#f5f7fb',
    'border:1px solid #384158',
    'border-radius:6px',
    'padding:7px 9px',
    'font-size:13px',
  ].join(';');
  select.dataset.slotSelect = slot;

  const emptyOption = document.createElement('option');
  emptyOption.value = '';
  emptyOption.textContent = '— пусто —';
  emptyOption.selected = !currentItemId;
  select.appendChild(emptyOption);

  for (const item of compatibleItems) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    option.selected = item.id === currentItemId;
    select.appendChild(option);
  }

  select.addEventListener('change', () => {
    const nextItemId = select.value || null;
    roster.setEquipment(charId, slot, nextItemId);
    onEquipmentChanged();
  });
  row.appendChild(select);

  return row;
}

function createItemSummary(item: EquipmentItem): HTMLElement {
  const box = document.createElement('div');
  box.style.cssText = [
    'border:1px solid #2d3549',
    'background:#111723',
    'border-radius:7px',
    'padding:9px 10px',
  ].join(';');

  const title = document.createElement('div');
  title.style.cssText = `font-size:12px;font-weight:bold;color:${itemTone(item)};margin-bottom:4px;`;
  title.textContent = item.name;
  box.appendChild(title);

  for (const line of getItemStatSummary(item)) {
    const text = document.createElement('div');
    text.style.cssText = 'font-size:11px;color:#b8c1d4;line-height:1.4;';
    text.textContent = line;
    box.appendChild(text);
  }

  return box;
}

export function createEquipmentPanel(options: EquipmentPanelOptions): HTMLElement {
  const { activeCharId, onActiveCharChange, onEquipmentChanged } = options;
  const unlocked = roster.getUnlocked();
  const activeState = roster.getState(activeCharId);
  const activeDef = roster.getDef(activeCharId);
  const activeStats = roster.getEffectiveStats(activeCharId);
  const ownedItemIds = roster.getOwnedItemIds();

  const section = document.createElement('section');
  section.style.cssText = [
    'margin-top:18px',
    'border-top:1px solid #242c3d',
    'padding-top:18px',
    'display:flex',
    'flex-direction:column',
    'gap:12px',
  ].join(';');
  section.dataset.prepEquipmentSection = 'true';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;';
  const title = document.createElement('div');
  title.style.cssText = 'font-size:12px;font-weight:bold;color:#8ab4d8;letter-spacing:.06em;';
  title.textContent = 'СНАРЯЖЕНИЕ';
  header.appendChild(title);

  const inventoryInfo = document.createElement('div');
  inventoryInfo.style.cssText = 'font-size:11px;color:#71809b;';
  inventoryInfo.textContent = `Найдено предметов: ${ownedItemIds.length}`;
  header.appendChild(inventoryInfo);
  section.appendChild(header);

  const tabs = document.createElement('div');
  tabs.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
  for (const state of unlocked) {
    const def = CHARACTER_DEFS.find(candidate => candidate.id === state.id);
    const button = document.createElement('button');
    button.textContent = def?.name ?? state.id;
    button.dataset.equipmentChar = state.id;
    button.style.cssText = [
      'border:none',
      'border-radius:999px',
      'padding:6px 12px',
      'font-size:12px',
      'font-weight:bold',
      'cursor:pointer',
      state.id === activeCharId
        ? 'background:#35537a;color:#f5f7fb;'
        : 'background:#1a2030;color:#95a2b8;border:1px solid #2d3549;',
    ].join(';');
    button.addEventListener('click', () => onActiveCharChange(state.id));
    tabs.appendChild(button);
  }
  section.appendChild(tabs);

  if (!activeState || !activeDef || !activeStats) {
    return section;
  }

  const statsCard = document.createElement('div');
  statsCard.style.cssText = [
    'display:grid',
    'grid-template-columns:repeat(4,minmax(0,1fr))',
    'gap:8px',
    'padding:10px',
    'border-radius:8px',
    'background:#101724',
    'border:1px solid #293145',
  ].join(';');

  const stats = [
    { key: 'hp', label: 'HP', value: formatDelta(activeState.maxHp, activeStats.maxHp) },
    { key: 'atk', label: 'ATK', value: formatDelta(activeState.atk, activeStats.atk) },
    { key: 'def', label: 'DEF', value: formatDelta(activeState.def, activeStats.def) },
    { key: 'cd', label: 'КД', value: formatDelta(activeState.cd, activeStats.attackCooldown, 'с') },
  ];
  for (const stat of stats) {
    const tile = document.createElement('div');
    tile.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
    tile.dataset.equipmentStat = stat.key;
    const label = document.createElement('div');
    label.style.cssText = 'font-size:10px;color:#7f8aa3;font-weight:bold;';
    label.textContent = stat.label;
    const value = document.createElement('div');
    value.style.cssText = 'font-size:13px;color:#f2f5fb;';
    value.textContent = stat.value;
    tile.append(label, value);
    statsCard.appendChild(tile);
  }
  section.appendChild(statsCard);

  const slots = document.createElement('div');
  slots.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
  for (const slot of SLOT_ORDER) {
    slots.appendChild(createSlotRow(slot, activeCharId, ownedItemIds, onEquipmentChanged));
  }
  section.appendChild(slots);

  const equippedItems = [
    activeState.equipment.weapon,
    activeState.equipment.armor,
    activeState.equipment.relic,
  ]
    .map(itemId => roster.getOwnedItems().find(item => item.id === itemId))
    .filter((item): item is EquipmentItem => !!item);

  if (equippedItems.length > 0) {
    const equippedTitle = document.createElement('div');
    equippedTitle.style.cssText = 'font-size:11px;color:#8c96aa;font-weight:bold;';
    equippedTitle.textContent = 'Текущие бонусы';
    section.appendChild(equippedTitle);

    const equippedGrid = document.createElement('div');
    equippedGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;';
    equippedItems.forEach(item => equippedGrid.appendChild(createItemSummary(item)));
    section.appendChild(equippedGrid);
  }

  const compatibleList = document.createElement('div');
  compatibleList.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
  const compatibleTitle = document.createElement('div');
  compatibleTitle.style.cssText = 'font-size:11px;color:#8c96aa;font-weight:bold;';
  compatibleTitle.textContent = 'Доступные предметы';
  compatibleList.appendChild(compatibleTitle);

  const availableItems = SLOT_ORDER.flatMap(slot =>
    listCompatibleItems(
      slot,
      activeDef.characterClass,
      ownedItemIds,
      unlocked.map(state => ({ id: state.id, equipment: state.equipment })),
      activeCharId,
    ).filter(item => {
      const owner = roster.getItemOwner(item.id);
      return !owner || owner === activeCharId;
    }),
  ).filter((item, index, items) => items.findIndex(candidate => candidate.id === item.id) === index);

  if (availableItems.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:12px;color:#617089;';
    empty.textContent = 'Пока ничего подходящего не найдено.';
    compatibleList.appendChild(empty);
  } else {
    const text = document.createElement('div');
    text.style.cssText = 'font-size:12px;color:#d7deed;line-height:1.5;';
    text.textContent = availableItems.map(item => item.name).join(' • ');
    compatibleList.appendChild(text);
  }
  section.appendChild(compatibleList);

  return section;
}
