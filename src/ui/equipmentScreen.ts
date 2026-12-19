import { CHARACTER_DEFS, roster, type OwnedItemContext } from '../core/roster';
import {
  EquipmentSlot,
  getItemStatSummary,
} from '../core/equipment';
import { text, textf } from '../content/texts';
import { is3D } from '../editionMode';
import { gearPreview } from './gearPreview';
import { itemIcon } from './itemArt';

interface EquipmentPanelOptions {
  activeCharId: string;
  onActiveCharChange: (charId: string) => void;
  onEquipmentChanged: (filter: InventoryFilter) => void;
  filter?: InventoryFilter;
  actionableItemId?: string | null;
}

export type InventoryFilter = 'all' | 'weapon' | 'armor' | 'relic' | 'equippable';

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: text('equipment.slot.weapon'),
  armor: text('equipment.slot.armor'),
  relic: text('equipment.slot.relic'),
};

const SLOT_ORDER: EquipmentSlot[] = ['weapon', 'armor', 'relic'];
const FILTERS: Array<{ id: InventoryFilter; label: string }> = [
  { id: 'all', label: text('equipment.filter.all') },
  { id: 'weapon', label: text('equipment.filter.weapon') },
  { id: 'armor', label: text('equipment.filter.armor') },
  { id: 'relic', label: text('equipment.filter.relic') },
  { id: 'equippable', label: text('equipment.filter.equippable') },
];

const RARITY_COLORS = {
  common: '#9aa8ba',
  uncommon: '#78d69b',
  rare: '#75b8ff',
} as const;

const RARITY_LABELS = {
  common: text('equipment.rarity.common'),
  uncommon: text('equipment.rarity.uncommon'),
  rare: text('equipment.rarity.rare'),
} as const;

const OWNER_LABELS: Record<string, string> = {
  archer: text('equipment.owner.archer'),
  healer: text('equipment.owner.healer'),
  paladin: text('equipment.owner.paladin'),
  zara: text('equipment.owner.zara'),
  kaios: text('equipment.owner.kaios'),
  grim: text('equipment.owner.grim'),
};

function formatDelta(base: number, current: number, suffix = '') {
  const roundedBase = Math.round(base * 10) / 10;
  const roundedCurrent = Math.round(current * 10) / 10;
  const total = `${roundedCurrent}${suffix}`;
  return { total, comparison: roundedBase === roundedCurrent ? total : `${roundedBase}${suffix} → ${total}` };
}

function getOwnerBadge(context: OwnedItemContext): string {
  if (!context.ownerId) return text('equipment.owner.free');
  return textf('equipment.owner.assigned', {
    owner: OWNER_LABELS[context.ownerId] ?? roster.getDef(context.ownerId)?.name ?? context.ownerId,
  });
}

function getCardState(context: OwnedItemContext): 'equipped' | 'available' | 'occupied' | 'locked' {
  if (context.isEquippedByChar) return 'equipped';
  if (context.canEquip) return 'available';
  if (context.ownerId) return 'occupied';
  return 'locked';
}

function matchesFilter(context: OwnedItemContext, filter: InventoryFilter): boolean {
  switch (filter) {
    case 'weapon':
    case 'armor':
    case 'relic':
      return context.item.slot === filter;
    case 'equippable':
      return context.canEquip || context.isEquippedByChar;
    default:
      return true;
  }
}

function sortContexts(left: OwnedItemContext, right: OwnedItemContext): number {
  const statePriority = {
    equipped: 0,
    available: 1,
    occupied: 2,
    locked: 3,
  } as const;
  const leftState = statePriority[getCardState(left)];
  const rightState = statePriority[getCardState(right)];
  if (leftState !== rightState) return leftState - rightState;

  const slotPriority = SLOT_ORDER.indexOf(left.item.slot) - SLOT_ORDER.indexOf(right.item.slot);
  if (slotPriority !== 0) return slotPriority;

  const rarityPriority = { rare: 0, uncommon: 1, common: 2 } as const;
  const rarityDelta = rarityPriority[left.item.rarity] - rarityPriority[right.item.rarity];
  if (rarityDelta !== 0) return rarityDelta;

  return left.item.name.localeCompare(right.item.name, 'ru');
}

export function createEquipmentPanel(options: EquipmentPanelOptions): HTMLElement {
  const { activeCharId, onActiveCharChange, onEquipmentChanged, actionableItemId = null } = options;
  const section = document.createElement('section');
  section.dataset.workshopEquipment = 'true';
  section.style.cssText = 'display:flex;flex-direction:column;gap:14px;';

  let activeFilter: InventoryFilter = options.filter ?? 'all';

  function render() {
    section.innerHTML = '';

    const unlocked = roster.getUnlocked();
    const activeState = roster.getState(activeCharId);
    const activeDef = roster.getDef(activeCharId);
    const activeStats = roster.getEffectiveStats(activeCharId);
    if (!activeState || !activeDef || !activeStats) {
      return;
    }

    const ownedContexts = roster.getOwnedItemsForCharacter(activeCharId).sort(sortContexts);
    const visibleContexts = ownedContexts.filter(context => matchesFilter(context, activeFilter));
    const fitting = is3D ? gearPreview(activeCharId, activeDef.name, activeState.equipment) : null;

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:flex-end;flex-wrap:wrap;';

    const titleWrap = document.createElement('div');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:18px;font-weight:bold;color:#f3f7ff;';
    title.textContent = text('equipment.title');
    title.dataset.textId = 'equipment.title';
    const subtitle = document.createElement('div');
    subtitle.style.cssText = 'font-size:12px;color:#8da0ba;margin-top:3px;';
    subtitle.textContent = textf('equipment.subtitle', { name: activeDef.name });
    titleWrap.appendChild(title);
    if (!fitting) titleWrap.appendChild(subtitle);
    if (actionableItemId) {
      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:12px;color:#f0c36a;margin-top:6px;';
      hint.textContent = text('equipment.upgradeHint');
      hint.dataset.textId = 'equipment.upgradeHint';
      titleWrap.appendChild(hint);
    }
    header.appendChild(titleWrap);

    const counter = document.createElement('div');
    counter.style.cssText = 'padding:8px 12px;border-radius:999px;background:#152032;color:#8fd3ff;font-size:12px;font-weight:bold;';
    counter.textContent = textf('equipment.counter', { count: ownedContexts.length });
    header.appendChild(counter);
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
        'padding:7px 12px',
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

    const summaryGrid = document.createElement('div');
    summaryGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;';
    [
      { key: 'hp', label: text('stat.health.compact'), value: formatDelta(activeState.maxHp, activeStats.maxHp) },
      { key: 'atk', label: text('stat.damage.compact'), value: formatDelta(activeState.atk, activeStats.atk) },
      { key: 'def', label: text('stat.defense.compact'), value: formatDelta(activeState.def, activeStats.def) },
      { key: 'cd', label: text('stat.recovery.compact'), value: formatDelta(activeState.cd, activeStats.attackCooldown, text('term.seconds.short')) },
    ].forEach((stat) => {
      const tile = document.createElement('div');
      tile.dataset.equipmentStat = stat.key;
      tile.style.cssText = 'display:flex;flex-direction:column;gap:3px;padding:10px;border-radius:8px;background:#101724;border:1px solid #293145;';
      const label = document.createElement('div');
      label.style.cssText = 'font-size:10px;color:#7f8aa3;font-weight:bold;';
      label.textContent = stat.label;
      const value = document.createElement('div');
      value.style.cssText = 'font-size:13px;color:#f2f5fb;';
      value.textContent = fitting ? stat.value.total : stat.value.comparison;
      if (fitting) tile.title = stat.value.comparison;
      tile.append(label, value);
      summaryGrid.appendChild(tile);
    });
    section.appendChild(summaryGrid);

    const loadoutTitle = document.createElement('div');
    loadoutTitle.style.cssText = 'font-size:12px;font-weight:bold;color:#8fa4bf;letter-spacing:.05em;';
    loadoutTitle.textContent = text('equipment.loadout.title');
    loadoutTitle.dataset.textId = 'equipment.loadout.title';
    section.appendChild(loadoutTitle);

    const loadoutGrid = document.createElement('div');
    loadoutGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;';
    SLOT_ORDER.forEach(slot => {
      const currentItemId = activeState.equipment[slot];
      const context = ownedContexts.find(candidate => candidate.item.id === currentItemId) ?? null;

      const button = document.createElement('button');
      button.dataset.equippedSlot = slot;
      button.style.cssText = [
        'text-align:left',
        'padding:12px',
        'border-radius:10px',
        'border:1px solid #2d3549',
        'background:#131b28',
        'color:#eef4ff',
        `cursor:${context ? 'pointer' : 'default'}`,
        'display:flex',
        'flex-direction:column',
        'gap:6px',
      ].join(';');
      if (context) {
        button.addEventListener('click', () => {
          roster.setEquipment(activeCharId, slot, null);
          onEquipmentChanged(activeFilter);
        });
      } else {
        button.disabled = true;
      }

      if (fitting) {
        button.style.cssText = '';
        if (context) {
          button.appendChild(itemIcon(context.item.id));
          button.title = text('equipment.action.unequipHint');
          button.setAttribute('aria-label', text('equipment.action.unequip') + ' ' + context.item.name);
        }
        const label = document.createElement('span');
        label.className = 'gear-slot-info';
        const slotTitle = document.createElement('span');
        slotTitle.textContent = SLOT_LABELS[slot];
        label.append(slotTitle, context?.item.name ?? text('equipment.emptySlot'));
        button.appendChild(label);
        loadoutGrid.appendChild(button);
        return;
      }

      const slotLabel = document.createElement('div');
      slotLabel.style.cssText = 'font-size:10px;color:#7f96b2;font-weight:bold;letter-spacing:.05em;';
      slotLabel.textContent = SLOT_LABELS[slot];
      button.appendChild(slotLabel);

      const itemName = document.createElement('div');
      itemName.style.cssText = `font-size:14px;font-weight:bold;color:${context ? RARITY_COLORS[context.item.rarity] : '#d8e0ec'};`;
      itemName.textContent = context ? context.item.name : text('equipment.emptySlot');
      button.appendChild(itemName);

      const action = document.createElement('div');
      action.style.cssText = 'font-size:11px;color:#8fa4bf;';
      action.textContent = context ? text('equipment.action.unequipHint') : text('equipment.action.chooseCard');
      button.appendChild(action);

      loadoutGrid.appendChild(button);
    });
    section.appendChild(loadoutGrid);

    const filterRow = document.createElement('div');
    filterRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
    FILTERS.forEach(filter => {
      const button = document.createElement('button');
      button.dataset.inventoryFilter = filter.id;
      button.textContent = filter.label;
      button.style.cssText = [
        'border:none',
        'border-radius:999px',
        'padding:7px 12px',
        'font-size:12px',
        'font-weight:bold',
        'cursor:pointer',
        activeFilter === filter.id
          ? 'background:#f0c36a;color:#1b2230;'
          : 'background:#1a2030;color:#95a2b8;border:1px solid #2d3549;',
      ].join(';');
      button.addEventListener('click', () => {
        activeFilter = filter.id;
        render();
      });
      filterRow.appendChild(button);
    });
    section.appendChild(filterRow);

    const grid = document.createElement('div');
    grid.dataset.inventoryGrid = 'true';
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;';

    if (visibleContexts.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding:18px;border-radius:10px;border:1px dashed #334760;background:#121927;color:#8fa4bf;font-size:13px;';
      empty.textContent = activeFilter === 'equippable'
        ? text('equipment.empty.equippable')
        : text('equipment.empty.filtered');
      grid.appendChild(empty);
    }

    visibleContexts.forEach(context => {
      const state = getCardState(context);
      const isActionable = actionableItemId === context.item.id;
      const borderColor =
        isActionable ? '#f7d774' :
        state === 'equipped' ? '#f0c36a' :
        state === 'available' ? '#52657d' :
        state === 'occupied' ? '#56708d' : '#394a61';
      const background =
        isActionable ? 'linear-gradient(160deg,#2a2414,#171d28)' :
        state === 'equipped' ? 'linear-gradient(160deg,#1f2432,#171d28)' :
        state === 'available' ? 'linear-gradient(160deg,#151d2a,#111925)' :
        'linear-gradient(160deg,#121927,#101621)';

      const card = fitting ? document.createElement('button') : document.createElement('article');
      card.dataset.itemCard = context.item.id;
      card.dataset.itemState = state;
      if (state === 'equipped') {
        card.dataset.itemSelected = 'true';
      }
      if (isActionable) {
        card.dataset.workshopActionableItem = 'true';
      }
      card.title = context.reason ?? '';
      if (!fitting) card.style.cssText = [
        'border-radius:14px',
        `border:1px solid ${borderColor}`,
        `background:${background}`,
        'padding:14px',
        'display:flex',
        'flex-direction:column',
        'gap:10px',
        `cursor:${context.canEquip || context.isEquippedByChar ? 'pointer' : 'default'}`,
        `opacity:${state === 'locked' ? '0.7' : '1'}`,
        'min-height:220px',
        `box-shadow:${isActionable ? '0 0 0 1px rgba(247,215,116,0.28), 0 0 22px rgba(247,215,116,0.12)' : state === 'equipped' ? 'inset 0 0 0 2px rgba(240,195,106,0.24)' : 'none'}`,
      ].join(';');
      if (context.canEquip || context.isEquippedByChar) {
        card.addEventListener('click', () => {
          if (context.isEquippedByChar) {
            roster.setEquipment(activeCharId, context.item.slot, null);
          } else {
            roster.setEquipment(activeCharId, context.item.slot, context.item.id);
          }
          onEquipmentChanged(activeFilter);
        });
      }

      if (fitting && card instanceof HTMLButtonElement) {
        const item = context.item;
        const type = RARITY_LABELS[item.rarity] + ' · ' + SLOT_LABELS[item.slot];
        fitting.card(card, context, type, RARITY_COLORS[item.rarity], getOwnerBadge(context));
        grid.appendChild(card);
        return;
      }

      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:flex-start;';

      const icon = itemIcon(context.item.id);
      icon.style.width = icon.style.height = '42px';
      top.appendChild(icon);

      const head = document.createElement('div');
      head.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:4px;';

      const name = document.createElement('div');
      name.style.cssText = 'font-size:15px;font-weight:bold;color:#f6fbff;';
      name.textContent = context.item.name;
      head.appendChild(name);

      const metaRow = document.createElement('div');
      metaRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      [RARITY_LABELS[context.item.rarity], SLOT_LABELS[context.item.slot]].forEach((text, index) => {
        const chip = document.createElement('span');
        chip.style.cssText = [
          'display:inline-flex',
          'align-items:center',
          'padding:3px 8px',
          'border-radius:999px',
          `background:${index === 0 ? 'rgba(255,255,255,0.08)' : '#162132'}`,
          `color:${index === 0 ? RARITY_COLORS[context.item.rarity] : '#a8bad1'}`,
          'font-size:10px',
          'font-weight:bold',
        ].join(';');
        chip.textContent = text;
        metaRow.appendChild(chip);
      });
      head.appendChild(metaRow);
      top.appendChild(head);

      const owner = document.createElement('div');
      owner.dataset.ownerBadge = context.item.id;
      owner.style.cssText = [
        'padding:5px 8px',
        'border-radius:999px',
        `background:${context.ownerId ? '#24354d' : '#173120'}`,
        `color:${context.ownerId ? '#cde0ff' : '#8fe0a0'}`,
        'font-size:10px',
        'font-weight:bold',
        'white-space:nowrap',
      ].join(';');
      owner.textContent = getOwnerBadge(context);
      top.appendChild(owner);
      card.appendChild(top);

      const effects = document.createElement('div');
      effects.style.cssText = 'display:flex;flex-direction:column;gap:4px;flex:1;';
      getItemStatSummary(context.item).slice(0, 3).forEach(line => {
        const row = document.createElement('div');
        row.style.cssText = 'font-size:12px;color:#c7d1df;line-height:1.45;';
        row.textContent = line;
        effects.appendChild(row);
      });
      card.appendChild(effects);

      const footer = document.createElement('div');
      footer.style.cssText = 'display:flex;justify-content:space-between;gap:8px;align-items:flex-end;';

      const note = document.createElement('div');
      note.style.cssText = 'font-size:11px;color:#8fa4bf;line-height:1.4;';
      if (context.isEquippedByChar) {
        note.textContent = text('equipment.state.equipped');
      } else if (context.canEquip) {
        note.textContent = text('equipment.state.equipHint');
      } else {
        note.textContent = context.reason ?? text('equipment.action.unavailable');
      }
      footer.appendChild(note);

      const action = document.createElement('div');
      action.style.cssText = [
        'padding:6px 10px',
        'border-radius:999px',
        `background:${isActionable || state === 'equipped' ? '#f0c36a' : '#1b2536'}`,
        `color:${isActionable || state === 'equipped' ? '#1b2230' : context.canEquip ? '#9fcbff' : '#7c8da5'}`,
        `border:${context.canEquip && !isActionable && state !== 'equipped' ? '1px solid #52657d' : '1px solid transparent'}`,
        'font-size:11px',
        'font-weight:bold',
        'white-space:nowrap',
      ].join(';');
      action.textContent = context.isEquippedByChar
        ? text('equipment.action.unequip')
        : isActionable
          ? text('equipment.action.quickUpgrade')
          : context.canEquip
            ? text('equipment.action.equip')
            : text('equipment.action.unavailable');
      footer.appendChild(action);

      card.appendChild(footer);
      grid.appendChild(card);
    });
    if (fitting) {
      section.className = 'writ-gear';
      section.style.cssText = '';
      loadoutGrid.style.cssText = '';
      loadoutGrid.className = 'gear-slots';
      summaryGrid.className = 'gear-stats';
      fitting.hero.append(loadoutGrid, summaryGrid);
      fitting.items.append(header,filterRow,grid);
      section.replaceChildren(fitting.body);
    } else section.appendChild(grid);
  }

  render();
  return section;
}
