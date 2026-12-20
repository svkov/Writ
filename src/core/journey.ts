import { distance, places, roads, walkable, type Point } from './kingdom';
import type { WorldNode } from './worldMapCatalog';

export type Journey = {
  position: Point;
  scenes: string[];
  quests: string[];
  track?: string;
  contact?: string;
};
type Won = (id: string) => boolean;
const chapters = [
  's1',
  's2',
  's3',
  's4',
  's4b',
  'boss1',
  'king',
  's5',
  's6',
  's7',
  's8',
  's9',
  's10',
  's11',
  's12',
  's13',
  's14',
  's15',
  's16',
];
const gates = ['boss1', 's8', 's12', 's16'];
export const jobs = ['side1', 'side2', 'side3', 'trial_lyra', 'trial_eitan'];
export const led = new Set([
  's2',
  's4',
  's4b',
  'boss1',
  's7',
  's8',
  's10',
  's12',
  's13',
  's14',
  's15',
  's16',
  'trial_lyra',
  'trial_eitan',
]);
export function campaignGoal(won: Won, met: boolean) {
  if (won('s16')) return undefined;
  if (won('boss1') && !met) return 'king';
  const skipTo = won('s12') ? 's13' : won('s8') ? 's9' : won('boss1') ? 's5' : 's1';
  return chapters.slice(chapters.indexOf(skipTo)).find((id) => id !== 'king' && !won(id));
}

export function resumeJourney(saved: Journey | undefined, won: Won): Journey {
  const keys = Object.keys(places).filter((id) => id !== 'start');
  const old = keys.some(won);
  const seen = old ? ['intro', ...gates.filter(won)] : [];
  if (won('boss1') && chapters.slice(chapters.indexOf('s5')).some(won)) seen.splice(2, 0, 'king');
  const scenes = Array.isArray(saved?.scenes)
    ? saved.scenes.filter((id) => ['intro', 'king', ...gates].includes(id))
    : seen;
  const next = campaignGoal(won, scenes.includes('king'));
  const anchor = places[next ?? 's16'];
  const road = roads[0];
  const entry = road[road.indexOf(anchor) - 1] ?? places.start;
  const offset = Math.min(1, 11.5 / distance(entry, anchor));
  const approach = {
    x: anchor.x + (entry.x - anchor.x) * offset,
    z: anchor.z + (entry.z - anchor.z) * offset,
  };
  const fallback = old && walkable(approach) ? approach : places.start;
  const p = saved?.position;
  return {
    position:
      p && Number.isFinite(p.x) && Number.isFinite(p.z) && walkable(p) ? { x: p.x, z: p.z } : { ...fallback },
    scenes,
    quests: Array.isArray(saved?.quests) ? jobs.filter((id) => saved.quests.includes(id) && !won(id)) : [],
    track:
      saved?.track &&
      keys.includes(saved.track) &&
      !won(saved.track.replace(/^npc_/, '')) &&
      !(saved.track === 'king' && (!won('boss1') || scenes.includes('king')))
        ? saved.track
        : undefined,
    contact: saved?.contact && keys.includes(saved.contact) ? saved.contact : undefined,
  };
}

export const glory = (n: WorldNode) =>
  n.type === 'boss' ? 50 : n.soloCharId ? 30 : n.type === 'side' ? 20 : n.repeatable ? 0 : 10;

export function renown(nodes: WorldNode[], won: Won) {
  return nodes.reduce((sum, n) => (won(n.id) ? sum + glory(n) : sum), 0);
}

export function barrier(id: string, won: Won, met: boolean, hasEitan: boolean) {
  if (id === 'king') return won('boss1') ? '' : 'Освободи крепость на Зелёном тракте.';
  if (id === 's1') return '';
  if (!won('s1')) return 'Помоги Лире на Дороге разбойников.';
  if (id === 's2') return '';
  if (!won('s2')) return 'Освободи гонца в лагере с лекарем.';
  if (id === 'farm1' && !won('s3')) return 'Освободи Эйтана в Логове громил.';
  if (id === 's8' && !met) return 'Найди короля за крепостью на Зелёном тракте.';
  if (id === 's12' && !won('s8')) return 'Победи Маршала бездны в Пепельных топях.';
  if (id === 's16' && !won('s12')) return 'Свергни королеву на Троне метели.';
  if (id === 'trial_eitan' && !hasEitan) return 'Эйтан ждёт в Логове громил на Зелёном тракте.';
  const quest: Record<string, string> = { side2: 's5', side3: 's6', trial_lyra: 's6', trial_eitan: 's10' };
  const needed = quest[id];
  if (needed && !won(needed))
    return needed === 's5'
      ? 'Пройди Трясины шамана.'
      : needed === 's6'
        ? 'Пройди Пещеру эха.'
        : 'Пройди Поющий ледник.';
  return '';
}

export function nearby(position: Point, ids: string[]) {
  return ids
    .filter((id) => distance(position, places[id]) < 3.6)
    .sort((a, b) => distance(position, places[a]) - distance(position, places[b]))[0];
}
