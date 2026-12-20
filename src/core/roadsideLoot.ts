import { distance, type Point } from './kingdom';

export type Stash = Point & {
  id: string;
  kind: 'purse' | 'chest' | 'tent';
  name: string;
  item?: string;
  essence: number;
};

// Equipment is unique. Its owner finds the listed essence instead, even if the
// item is equipped or was first obtained in a different part of the campaign.
export const stashes: Stash[] = [
  { id: 'miller', kind: 'purse', x: 12, z: 117, name: 'Кошель мельника', essence: 7 },
  {
    id: 'ranger',
    kind: 'chest',
    x: 43,
    z: 134,
    name: 'Сундук следопыта',
    item: 'leather_jerkin',
    essence: 10,
  },
  { id: 'courier', kind: 'tent', x: 77, z: 100, name: 'Привал гонца', essence: 9 },
  { id: 'reed', kind: 'purse', x: 124, z: 127, name: 'Мешочек в камышах', essence: 8 },
  {
    id: 'herbalist',
    kind: 'chest',
    x: 141,
    z: 109,
    name: 'Сундук травницы',
    item: 'sage_cloak',
    essence: 12,
  },
  { id: 'survey', kind: 'tent', x: 151, z: 91, name: 'Палатка рудознатца', essence: 10 },
  { id: 'bell', kind: 'purse', x: 179, z: 43, name: 'Кошель звонаря', essence: 9 },
  { id: 'steps', kind: 'chest', x: 139, z: 36, name: 'Ларец скорохода', item: 'speed_rune', essence: 13 },
  { id: 'pass', kind: 'tent', x: 118, z: 50, name: 'Привал проводника', essence: 12 },
  { id: 'sailor', kind: 'purse', x: 45, z: 71, name: 'Кисет матроса', essence: 10 },
  { id: 'tide', kind: 'chest', x: 24, z: 37, name: 'Сундук капитана', item: 'bloodstone', essence: 15 },
  { id: 'lookout', kind: 'tent', x: 63, z: 28, name: 'Палатка сигнальщика', essence: 13 },
];

type Inventory = {
  addItem(id: string): boolean;
  addEssence(amount: number): number;
};

export function gatherLoot(pos: Point, opened: string[], inventory: Inventory) {
  const stash = stashes.find(
    (s) => distance(s, pos) <= (s.kind === 'tent' ? 2.45 : 1.8) && !opened.includes(s.id),
  );
  if (!stash) return;
  const item = stash.item && inventory.addItem(stash.item) ? stash.item : undefined;
  if (!item) inventory.addEssence(stash.essence);
  opened.push(stash.id);
  return { stash, item, essence: item ? 0 : stash.essence };
}
