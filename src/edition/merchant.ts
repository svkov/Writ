import {
  marketPrice,
  merchantStock,
  canEquipItem,
  getEquipmentVisual,
  type EquipmentItem,
} from '../core/equipment';
import { currentFame, discountNote } from './reputation';
import { roster, CHARACTER_DEFS } from '../core/roster';
import { itemIcon, itemCaption } from '../ui/itemArt';
import { createCharacterPreview } from '../ui/characterPreview';
import { el, button, sign } from './forgeParts';

type Trade = 'buy' | 'sell';

export function merchant(
  hero: string,
  refresh: () => void,
  showEquipment: (charId: string) => void,
  tikhon = false,
) {
  const fame = currentFame();
  const priceFor = (item: EquipmentItem, trade: Trade) => marketPrice(item, trade, fame, tikhon)!;
  const panel = el('div', 'fg-market');
  const catalogue = el('div', 'fg-catalogue');
  const toggles = el('div', 'fg-modes');
  const goods = el('div', 'fg-goods');
  const hint = el('p', 'fg-mute');
  const detail = el('aside', 'fg-deal');
  detail.setAttribute('aria-live', 'polite');
  catalogue.append(toggles, hint, goods);
  panel.append(catalogue, detail);
  let mode: Trade = 'buy';
  let selected: string | null = null;
  let receipt = '';

  for (const [type, label] of [
    ['buy', 'Купить'],
    ['sell', 'Продать'],
  ] as const) {
    const tab = button('fg-mode', label, () => {
      mode = type;
      selected = null;
      receipt = '';
      draw();
    });
    tab.dataset.merchantMode = type;
    toggles.append(tab);
  }

  function showItem(item: EquipmentItem) {
    const selling = mode === 'sell';
    const value = priceFor(item, mode);
    const after = roster.getEssence() + (selling ? value : -value);
    const candidates = CHARACTER_DEFS.filter((def) => canEquipItem(item, def.characterClass, def.id));
    const wearer =
      candidates.find((def) => def.id === hero) ??
      candidates.find((def) => roster.getState(def.id)?.unlocked);
    const heading = el('div', 'fg-deal-heading');
    const info = el('div');
    info.append(
      el(
        'small',
        'fg-label',
        item.origin === 'merchant'
          ? 'Только у торговца'
          : selling
            ? 'Из рюкзака'
            : tikhon
              ? 'У Тихона'
              : 'У Мирона',
      ),
      el('h3', '', item.name),
    );
    heading.append(itemIcon(item.id), info);
    detail.replaceChildren(heading);
    if (wearer) {
      const equipmentVisual = getEquipmentVisual({
        ...roster.getState(wearer.id)!.equipment,
        [item.slot]: item.id,
      });
      const fitting = el('div', 'fg-fitting');
      fitting.append(createCharacterPreview({ charId: wearer.id, width: 196, height: 196, equipmentVisual }));
      fitting.append(el('small', '', 'Примерка · ' + wearer.name));
      detail.append(fitting);
    }
    const names =
      candidates.length === CHARACTER_DEFS.length ? 'Любой герой' : candidates.map((d) => d.name).join(', ');
    detail.append(el('strong', 'fg-bonus', itemCaption(item)), el('p', 'fg-mute', names));
    if (selling && marketPrice(item, 'buy') === null) {
      detail.append(el('p', 'fg-mute', 'Выкупить обратно нельзя. Вещь можно снова найти в бою.'));
    }
    const total = el('div', 'fg-total');
    total.append(
      sign('gem'),
      after < 0 ? 'Не хватает ' + -after + ' эсс.' : 'Баланс после сделки · ' + after,
    );
    const trade = button('fg-primary', (selling ? 'Продать за ' : 'Купить за ') + value + ' эсс.', () => {
      if (!roster.tradeItem(item.id, mode, fame, tikhon)) return;
      selected = null;
      receipt = (selling ? 'Продано' : 'В рюкзаке') + ' · ' + item.name;
      refresh();
      draw();
      if (!selling && wearer) {
        const see = button('fg-primary', 'К снаряжению · ' + wearer.name, () => showEquipment(wearer.id));
        see.dataset.merchantEquipment = wearer.id;
        detail.append(see);
      }
    });
    trade.dataset.merchantTrade = mode;
    trade.disabled = after < 0;
    detail.append(total, trade);
  }

  function draw() {
    const selling = mode === 'sell';
    const items = selling
      ? roster
          .getOwnedItems()
          .filter((item) => !roster.getItemOwner(item.id) && marketPrice(item, 'sell') !== null)
      : merchantStock().filter((item) => !roster.hasItem(item.id));
    for (const tab of toggles.querySelectorAll<HTMLButtonElement>('[data-merchant-mode]')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.merchantMode === mode));
    }
    hint.textContent = selling
      ? 'Можно продать обычные вещи из рюкзака. Надетые и уникальные предметы останутся у тебя.'
      : discountNote(fame, tikhon);
    goods.replaceChildren();
    if (!items.length)
      goods.append(
        el('p', 'fg-empty', selling ? 'Нет свободных вещей для продажи.' : 'Все товары уже у отряда.'),
      );
    if (!receipt && !selected) selected = items[0]?.id ?? null;
    for (const item of items) {
      const option = button('fg-good', '', () => {
        receipt = '';
        selected = item.id;
        for (const entry of goods.querySelectorAll<HTMLButtonElement>('[data-merchant-item]')) {
          entry.setAttribute('aria-pressed', String(entry === option));
        }
        showItem(item);
        if (matchMedia('(max-width:740px)').matches) detail.scrollIntoView({ block: 'nearest' });
      });
      option.dataset.merchantItem = item.id;
      if (item.origin === 'merchant') option.dataset.exclusive = '';
      option.setAttribute('aria-pressed', String(selected === item.id));
      const info = el('span', 'fg-good-info');
      info.append(el('strong', '', item.name), el('small', '', itemCaption(item)));
      const price = el('b', 'fg-price', String(priceFor(item, mode)));
      price.prepend(sign('gem'));
      option.append(itemIcon(item.id), info, price);
      goods.append(option);
    }
    const selection = items.find((item) => item.id === selected);
    if (selection) showItem(selection);
    else {
      detail.replaceChildren(
        sign(receipt ? 'star' : 'merchant'),
        el('h3', '', receipt || (tikhon ? 'Лавка Тихона' : 'Лавка Мирона')),
      );
      if (receipt) detail.append(el('p', 'fg-mute', 'Осталось ' + roster.getEssence() + ' эсс.'));
    }
  }

  draw();
  return panel;
}
