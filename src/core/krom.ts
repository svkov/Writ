import type { North } from './north';

export const batteries = [
  { x: 82, name: 'Запад', target: 'Западная стена', guard: 'gate1', period: 4.8, limit: 1.04 },
  { x: 100, name: 'Ворота', target: 'Главные ворота', guard: 'gate3', period: 4.1, limit: 0.9 },
  { x: 118, name: 'Восток', target: 'Восточная стена', guard: 'gate2', period: 3.6, limit: 0.84 },
] as const;
export type SiegeScene = 'siege' | 'passage' | 'victory';

export function siegeScene(n: North): SiegeScene | undefined {
  if (
    n.pendingScene === 'siege' &&
    n.zone === 'pursuit' &&
    n.group.length &&
    !n.breaches.length &&
    !n.wins.includes('crypt')
  )
    return 'siege';
  if (
    n.pendingScene === 'passage' &&
    n.zone === 'crypt' &&
    n.wins.includes('gate3') &&
    !n.flags.includes('vision')
  )
    return 'passage';
  if (n.pendingScene === 'victory' && n.zone === 'castle' && n.wins.includes('veir')) return 'victory';
}

export function exposed(n: North, id: string) {
  const flank = batteries.findIndex((b) => b.guard === id);
  if (flank < 0 || !n.breaches.includes(flank)) return false;
  return id !== 'gate3' || (n.breaches.length === 3 && n.wins.includes('gate1') && n.wins.includes('gate2'));
}

// Sample the last displayed position on input, so a dropped frame doesn't punish the player.
export function sight(index: number, time: number) {
  const phase = (Math.max(0, time) * 2 * Math.PI) / batteries[index].period;
  return 2.45 * Math.cos(phase) * (index === 2 ? -1 : 1);
}
export function accurate(index: number, offset: number) {
  return Math.abs(offset) <= batteries[index].limit;
}

export function breach(n: North, index: number, offset: number) {
  if (
    !n.active ||
    n.zone !== 'pursuit' ||
    !n.group.length ||
    !n.wins.includes('chase3') ||
    n.wins.includes('gate3') ||
    !Number.isInteger(index) ||
    !batteries[index] ||
    n.breaches.includes(index) ||
    !Number.isFinite(offset) ||
    Math.abs(offset) > 2.45
  )
    return false;
  n.breaches.push(index);
  const trophy = 'bullseye-' + index;
  if (accurate(index, offset) && !n.flags.includes(trophy)) n.flags.push(trophy);
  return true;
}
