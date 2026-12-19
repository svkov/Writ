import { getEquipmentVisual, type EquipmentItem, type EquipmentLoadout } from '../core/equipment';
import type { OwnedItemContext } from '../core/roster';
import { text } from '../content/texts';
import { createCharacterPreview } from './characterPreview';
import { itemCaption, itemIcon } from './itemArt';
import './gearPreview.css';

function element(tag: string, name: string, label?: string) {
  const part = document.createElement(tag);
  part.className = name;
  if (label) part.textContent = label;
  return part;
}

export function gearPreview(charId: string, name: string, kit: EquipmentLoadout) {
  const hero = element('div', 'gear-hero');
  const stage = element('div', 'gear-stage');
  const badge = element('div', 'gear-badge');
  const label = element('div', 'gear-name', name);
  hero.append(label, stage, badge);
  const items = element('div', 'gear-items');
  const body = element('div', 'gear-layout');
  body.append(hero, items);

  function show(item?: EquipmentItem) {
    if (stage.dataset.previewItem === (item?.id ?? '')) return;
    stage.dataset.previewItem = item?.id ?? '';
    const equipmentVisual = getEquipmentVisual(item ? { ...kit, [item.slot]: item.id } : kit);
    const model = createCharacterPreview({ charId, width: 226, height: 226, equipmentVisual });
    stage.replaceChildren(model);
    badge.textContent = item ? 'Примерка · ' + item.name : text('equipment.loadout.title');
  }
  show();

  function card(
    button: HTMLButtonElement,
    context: OwnedItemContext,
    type: string,
    colour: string,
    owner: string,
  ) {
    const { item, isEquippedByChar, canEquip, reason } = context;
    button.className = 'gear-piece';
    button.type = 'button';
    button.disabled = !canEquip && !isEquippedByChar;
    button.title = [item.name, ...item.description, reason].filter(Boolean).join('\n');
    if (!button.disabled) button.setAttribute('aria-pressed', String(isEquippedByChar));
    const details = element('span', 'gear-info');
    const meta = element('span', 'gear-kind', type);
    meta.style.color = colour;
    const effect = element('span', 'gear-effect', itemCaption(item));
    details.append(meta, element('strong', '', item.name), effect);
    const status = element(
      'span',
      'gear-state',
      isEquippedByChar ? text('equipment.state.equipped') : (reason ?? text('equipment.action.equip')),
    );
    status.dataset.ownerBadge = item.id;
    if (!isEquippedByChar && context.ownerId) status.textContent = owner;
    details.append(status);
    button.append(itemIcon(item.id), details);
    if (!canEquip || isEquippedByChar) return;
    button.onpointermove = (event) => {
      if (event.pointerType === 'mouse') show(item);
    };
    button.onfocus = () => show(item);
    button.onblur = button.onpointerleave = () => show();
  }

  return { body, hero, items, card };
}
