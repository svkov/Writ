import { expect, it } from 'vitest';
import { createEmptyLoadout, getEquipmentItem, getEquipmentVisual } from '../core/equipment';
import { buildReplayState } from '../core/replayPlayer';
import { itemCaption } from '../ui/itemArt';

it('keeps the equipped relic even when both armour and weapon slots are empty', () => {
  const loadout = createEmptyLoadout();
  expect(getEquipmentVisual(loadout)).toBeUndefined();
  loadout.relic = 'bloodstone';
  expect(getEquipmentVisual(loadout)?.loadout).toEqual(loadout);
});

it('preserves exact item identity and legacy styles independently from subsequent changes to the roster', () => {
  const loadout = { weapon: 'hunter_bow', armor: 'scale_mail', relic: 'hunter_sigil' };
  const equipmentVisual = getEquipmentVisual(loadout);
  loadout.weapon = 'demon_hunter_bow';
  expect(equipmentVisual?.weaponStyle).toEqual(getEquipmentVisual(loadout)?.weaponStyle);
  const frame = buildReplayState(
    {
      mode: 'story',
      battleLabel: '',
      resultLabel: '',
      startedAt: 1,
      durationMs: 1000,
      events: [],
      scriptsByCharId: {},
      partyOrder: ['archer'],
      participants: [
        { entityId: 'hero', name: 'Лира', side: 'player', maxHp: 100, charId: 'archer', equipmentVisual },
      ],
    },
    200,
  );
  expect(frame.participants[0].equipmentVisual).toEqual({
    weaponStyle: 'bow',
    armorWeight: 'medium',
    loadout: { ...loadout, weapon: 'hunter_bow' },
  });
});

it('keeps every item effect concise and reads amounts from the same data as combat', () => {
  const bow = getEquipmentItem('demon_hunter_bow')!;
  expect(itemCaption({ ...bow, stats: { atk: 17 } })).toBe('+17 урона · Метка на 4 с');
  expect(itemCaption(getEquipmentItem('hunter_sigil')!)).toContain('+10%');
  expect(itemCaption(getEquipmentItem('scale_mail')!)).toContain('15 урона');
  expect(itemCaption(getEquipmentItem('bloodstone')!)).toContain('10 здоровья');
});
