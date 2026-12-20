import { fameDiscount, purchasePrice } from '../core/commerce';
import { expect, it, vi } from 'vitest';
import { Roster, CHARACTER_DEFS, roster as party } from '../core/roster';
import { buildHeroActionViewModel } from '../core/heroActionViewModel';
import { previewSkillPath } from '../edition/skillGraphEffects';
import { getEquipmentItem, listCompatibleItems, merchantStock, rollLootItems } from '../core/equipment';
import { getTree } from '../core/skillTree';
import { masteryEffect } from '../core/artifacts';
import { itemCaption } from '../ui/itemArt';

vi.mock('../editionMode', () => ({ is3D: true }));

function profile() {
  let data: string | null = null;
  const store = {
    getItem: () => data,
    setItem: (_: string, s: string) => {
      data = s;
    },
  };
  return { roster: new Roster(store), restore: () => new Roster(store) };
}

it('сверяет баланс и владельца при каждой сделке, сохраняет рюкзак и выручку вместе', () => {
  const { roster, restore } = profile();
  roster.addEssence(35);
  expect(roster.tradeItem('missing', 'buy')).toBe(false);
  expect(roster.tradeItem('hunter_bow', 'buy')).toBe(false);
  roster.addEssence(1);
  expect(roster.tradeItem('hunter_bow', 'buy')).toBe(true);
  expect(restore().getEssence()).toBe(0);
  expect(restore().getOwnedItemIds()).toEqual(['hunter_bow']);
  roster.addEssence(180);
  expect(roster.tradeItem('hunter_bow', 'buy')).toBe(false);
  expect(roster.setEquipment('archer', 'weapon', 'hunter_bow')).toBe(true);
  expect(roster.tradeItem('hunter_bow', 'sell')).toBe(false);
  expect(roster.setEquipment('archer', 'weapon', null)).toBe(true);
  expect(roster.tradeItem('hunter_bow', 'sell')).toBe(true);
  expect(roster.tradeItem('hunter_bow', 'sell')).toBe(false);
  expect(restore().hasItem('hunter_bow')).toBe(false);
  expect(restore().getEssence()).toBe(198);
  expect(roster.tradeItem('sun_dial', 'buy')).toBe(true);
  expect(roster.tradeItem('sun_dial', 'sell')).toBe(false);
  expect(restore().getEssence()).toBe(18);
});

it('личная добыча привязана к герою, недоступна на рынке и в обычной награде', () => {
  const { roster } = profile();
  roster.addEssence(999);
  roster.unlock('paladin');
  roster.unlock('kaios');
  for (const id of ['trial_aegis', 'trial_bow', 'master_archer']) {
    expect(roster.tradeItem(id, 'buy')).toBe(false);
    expect(roster.addItem(id)).toBe(true);
    expect(roster.addItem(id)).toBe(false);
    expect(roster.tradeItem(id, 'sell')).toBe(false);
  }
  expect(roster.setEquipment('kaios', 'weapon', 'trial_aegis')).toBe(false);
  expect(
    listCompatibleItems('weapon', 'warrior', roster.getOwnedItemIds(), roster.getUnlocked(), 'kaios'),
  ).toEqual([]);
  expect(roster.getOwnedItemsForCharacter('kaios').find((c) => c.item.id === 'trial_aegis')?.canEquip).toBe(
    false,
  );
  expect(roster.setEquipment('paladin', 'weapon', 'trial_aegis')).toBe(true);
  expect(roster.setEquipment('archer', 'weapon', 'trial_bow')).toBe(true);
  const ordinary = merchantStock()
    .filter((i) => !i.origin)
    .map((i) => i.id);
  expect(roster.tradeItem('wasteland_shield', 'buy')).toBe(false);
  expect(roster.tradeItem('scale_mail', 'buy')).toBe(false);
  expect(
    rollLootItems({
      levelId: 5,
      nodeType: 'boss',
      ownedItemIds: ordinary,
      rosterClasses: ['warrior', 'archer', 'mage', 'support'],
    })
      .map((i) => i.id)
      .sort(),
  ).toEqual(['scale_mail', 'wasteland_shield']);
});

it('учитывает «Часы полудня» в карточке героя и в ещё не изученной ветке', () => {
  party.reset();
  party.addItem('sun_dial');
  expect(party.setEquipment('archer', 'relic', 'sun_dial')).toBe(true);
  expect(buildHeroActionViewModel('archer').actions.find((a) => a.id === 'precise_shot')?.cooldown).toBe(7);
  const tree = getTree('archer')!;
  const path = tree.branches.find((b) => b.id === 'accuracy')!.nodes.slice(0, 3);
  const result = previewSkillPath(party.getState('archer')!, path);
  expect(result.skill?.cooldown).toBe(path[2].grantsSkill!.cooldown - 1);
  party.reset();
});

it('возвышает каждую ветку и один раз выдаёт реликвию с эффектом для своего героя', () => {
  for (const def of CHARACTER_DEFS) {
    const { roster, restore } = profile();
    roster.unlock(def.id);
    roster.addEssence(2000);
    const hero = roster.getState(def.id)!;
    const tree = getTree(def.id)!;
    const personal = 'master_' + def.id;
    for (const branch of tree.branches) {
      expect(masteryEffect(branch.id)).toBeTruthy();
      hero.unlockedNodes.push(...branch.nodes.map((n) => n.id));
      for (let rank = 1; rank <= 3; rank++) {
        const old = roster.getEffectiveStats(def.id);
        expect(roster.ascendBranch(def.id, branch.id), branch.id).toBe(true);
        expect(roster.getEffectiveStats(def.id)).not.toEqual(old);
        expect(restore().getEffectiveStats(def.id)).toEqual(roster.getEffectiveStats(def.id));
      }
      expect(restore().getOwnedItemIds()).toEqual([personal]);
    }
    expect(itemCaption(getEquipmentItem(personal)!)).toBeTruthy();
    expect(roster.setEquipment(def.id, 'relic', personal)).toBe(true);
  }
});

it('восстанавливает личную награду за старые ступени и не записывает бонус в базовый урон', () => {
  const save = {
    states: [
      {
        id: 'archer',
        atk: 12,
        unlocked: true,
        unlockedNodes: ['archer_accuracy_5'],
        branchAscension: { accuracy: 3 },
      },
    ],
    inventory: [],
    essence: 45,
  };
  const old = new Roster({ getItem: () => JSON.stringify(save), setItem: () => {} });
  expect(old.getOwnedItemIds()).toEqual(['master_archer']);
  expect(old.getEssence()).toBe(45);
  expect(old.getState('archer')!.atk).toBe(12);
  expect(old.getEffectiveStats('archer')!.atk).toBe(18);
});

it('сдаёт маслёнку ровно один раз, сохраняет награду и право торговать', () => {
  const { roster, restore } = profile();
  roster.addEssence(100);
  expect(roster.tradeItem('hunter_bow', 'buy', 0, true)).toBe(false);
  expect(roster.deliverOil(false)).toBe(false);
  expect(roster.deliverOil(true)).toBe(true);
  expect(roster.deliverOil(true)).toBe(false);
  const loaded = restore();
  expect(loaded.deliverOil(true)).toBe(false);
  expect(loaded.hasDeliveredOil()).toBe(true);
  expect(loaded.getEssence()).toBe(130);
  expect(loaded.tradeItem('hunter_bow', 'buy', 100, true)).toBe(true);
  expect(loaded.getEssence()).toBe(101);
  expect(loaded.tradeItem('hunter_bow', 'sell', 100, true)).toBe(true);
  expect(loaded.getEssence()).toBe(119);
  loaded.reset();
  expect(restore().hasDeliveredOil()).toBe(false);
});

it('каждые 50 славы снижают цены до 20%, включая наём', () => {
  expect([0, 49, 50, 100, 150, 200, 500].map(fameDiscount)).toEqual([0, 0, 5, 10, 15, 20, 20]);
  expect(purchasePrice(100, 1000, true)).toBe(70);
  const { roster, restore } = profile();
  roster.addEssence(76);
  expect(roster.recruit('zara', 49)).toBe(false);
  expect(roster.recruit('zara', 50)).toBe(true);
  expect(restore().getEssence()).toBe(0);
  expect(restore().getState('zara')?.unlocked).toBe(true);
});
