import { exposed, siegeScene, type SiegeScene } from './krom';
import { slots, type Material, type Blueprint, type Stock, parts } from './forging';
import type { Point } from './kingdom';

export const fronts = [
  {
    name: 'Янтарный бор',
    boss: 'Корнеплёт',
    seal: 'amber',
    resident: 'Лесничая Тая',
    thanks: 'Слышишь гул? Обе семьи живы. Весной пришлю в Кром первый мёд.',
    rescue: 'С корнями управлюсь сам. А ты забери повозку, пока дорога свободна.',
    request: 'Корни проломили крышу пасеки. Найди ульи у старой сосны, пока пчёлы не замёрзли.',
    cargo: 'Ульи',
    victim: 'Пчеловод',
    threat: 'Меня прижало повозкой. Разбей дозор у корней, пока они не растащили груз.',
    heart: 'tungsten',
    body: 'silk',
  },
  {
    name: 'Серные разломы',
    boss: 'Шлаковый великан',
    seal: 'coal',
    resident: 'Литейщик Дор',
    thanks: 'Клапан встал как родной. Теперь успеем откачать лаву до смены караула.',
    rescue: 'Все вышли из штольни. Мы успели выкатить и вагонетку с титаном. Забирай.',
    request: 'У нас заклинило насос. Принеси клапан из сгоревшей плавильни. Тогда можно будет откачать лаву.',
    cargo: 'Клапан насоса',
    victim: 'Смотритель шахты',
    threat: 'Шахтёры заперты в штольне. Разбей дозор у входа.',
    heart: 'titanium',
    body: 'plate',
  },
  {
    name: 'Белая пустыня',
    boss: 'Зеркальница',
    seal: 'ice',
    resident: 'Звездочёт Мей',
    thanks: 'Вот она, путеводная звезда! Теперь караван найдёт дорогу даже в метель.',
    rescue: 'В пурге я потерял караван. Спасибо, что вывел меня к дороге. Вот нефрит для твоего лекаря.',
    request: 'Метель засыпала караванный путь. Верни мне линзу из обсерватории. Я зажгу путеводную звезду.',
    cargo: 'Линза',
    victim: 'Проводник',
    threat: 'Стражи отрезали меня от каравана. Расчисти дорогу, я выведу людей из пурги.',
    heart: 'jade',
    body: 'ore',
  },
  {
    name: 'Острова гроз',
    boss: 'Глас бури',
    seal: 'pearl',
    resident: 'Сигнальщица Лин',
    thanks: 'Смотри на дальний берег. Нам ответили! Сейчас пришлют паром.',
    rescue: 'Теперь можно пустить паром с грузом. Первая партия титана пойдёт в Кром.',
    request: 'Шторм сорвал сигнальный флаг. Я видела его на скалах. Вернёшь флаг, и мы сможем вызвать паром.',
    cargo: 'Сигнальный флаг',
    victim: 'Паромщик',
    threat: 'Видишь тех, у причала? Они перерубят трос, если я попробую отчалить. Прогони их.',
    heart: 'titanium',
    body: 'ore',
  },
] as const;
export type Zone =
  | 'pursuit'
  | 'crypt'
  | 'castle'
  | 'engineer'
  | 'mage'
  | 'dragon'
  | 'front1'
  | 'front2'
  | 'front3'
  | 'front4';
export type North = {
  active: boolean;
  zone: Zone;
  position: Point;
  returnPoints?: Partial<Record<Zone, Point>>;
  tracking?: Partial<Record<Zone, 'cargo' | 'captive' | 'main'>>;
  wins: string[];
  flags: string[];
  group: string[];
  rear: string[];
  breaches: number[];
  pendingScene?: SiegeScene;
  supplies: number;
  stock: Stock;
  upgrades: number;
  raids: number;
  notice?: string;
};
export function regionNumber(z: Zone) {
  return z.startsWith('front') ? Number(z.slice(5)) : 0;
}
export function bounds(z: Zone) {
  return regionNumber(z)
    ? { width: 400, depth: 240 }
    : z === 'pursuit'
      ? { width: 200, depth: 160 }
      : { width: 200, depth: 110 };
}
export function landing(zone: Zone): Point {
  if (regionNumber(zone)) return { x: 23, z: 210 };
  if (zone === 'pursuit') return { x: 26, z: 144 };
  if (zone === 'castle') return { x: 100, z: 40 };
  return { x: 100, z: 91 };
}
export function newNorth(): North {
  return {
    active: false,
    zone: 'pursuit',
    position: landing('pursuit'),
    group: [],
    rear: [],
    breaches: [],
    flags: [],
    wins: [],
    stock: {},
    supplies: 0,
    upgrades: 0,
    raids: 0,
  };
}
function savedPoint(zone: Zone, p?: Point) {
  const { width, depth } = bounds(zone);
  if (
    p &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.z) &&
    p.x >= 2 &&
    p.x <= width - 2 &&
    p.z >= 2 &&
    p.z <= depth - 2
  )
    return { x: p.x, z: p.z };
}
export function resumeNorth(value?: Partial<North>): North {
  const state = newNorth();
  if (
    !value ||
    ![
      'pursuit',
      'castle',
      'crypt',
      'engineer',
      'mage',
      'dragon',
      'front1',
      'front2',
      'front3',
      'front4',
    ].includes(value.zone ?? '')
  )
    return state;
  state.zone = value.zone!;
  state.active = value.active === true;
  for (const zone of ['front1', 'front2', 'front3', 'front4'] as const) {
    const t = value.tracking?.[zone];
    if (t === 'cargo' || t === 'captive' || t === 'main') (state.tracking ??= {})[zone] = t;
    const saved = savedPoint(zone, value.returnPoints?.[zone]);
    if (saved) (state.returnPoints ??= {})[zone] = saved;
  }
  state.position = savedPoint(state.zone, value.position) ?? landing(state.zone);
  for (const key of ['wins', 'flags', 'group', 'rear'] as const) {
    const a = value[key];
    if (Array.isArray(a)) state[key] = [...new Set(a.filter((v) => typeof v === 'string'))];
  }
  state.rear = state.rear.filter((id) => !state.group.includes(id));
  state.breaches = [0, 1, 2].filter((i) => Array.isArray(value.breaches) && value.breaches.includes(i));
  for (const k of ['supplies', 'raids', 'upgrades'] as const)
    if (Number.isSafeInteger(value[k]) && value[k]! > 0) state[k] = value[k]!;
  for (const k of Object.keys(parts) as Material[]) {
    const qty = value.stock?.[k];
    if (typeof qty === 'number' && Number.isSafeInteger(qty) && qty > 0) state.stock[k] = qty;
  }
  if (value.pendingScene) {
    state.pendingScene = value.pendingScene;
    if (!siegeScene(state)) delete state.pendingScene;
  }
  return state;
}
export function flag(n: North, id: string) {
  if (n.flags.includes(id)) return false;
  n.flags.push(id);
  return true;
}
export function moveZone(n: North, zone: Zone) {
  if (regionNumber(n.zone)) (n.returnPoints ??= {})[n.zone] = { ...n.position };
  n.zone = zone;
  n.position = regionNumber(zone) && n.returnPoints?.[zone] ? { ...n.returnPoints[zone]! } : landing(zone);
}
export const wonNorth = (n: North, id: string) => n.wins.includes(id);
export const conquered = (n: North) => wonNorth(n, 'veir');
export const readyForge = (n: North) => wonNorth(n, 'engineer') && wonNorth(n, 'mage');
export const seals = (n: North) => fronts.filter((_, i) => wonNorth(n, 'front' + (i + 1) + '_5')).length;
export function divide(n: North, all: string[], front: string[]) {
  const group = [...new Set(all.filter((id) => front.includes(id)))];
  const rear = all.filter((id) => !group.includes(id));
  if (!group.length || !rear.length || !wonNorth(n, 'chase3') || conquered(n)) return false;
  if (!n.group.length && !n.breaches.length) n.pendingScene = 'siege';
  n.group = group;
  n.rear = rear;
  return true;
}
export function battleParty(n: North, id: string) {
  if (id.startsWith('gate')) return n.group;
  if (id === 'crypt' || id === 'veir') return n.rear;
  return undefined;
}
export function northFightId(id: string) {
  return /^(chase[1-3]|gate[1-3]|crypt|veir|engineer|mage|front[1-4]_[1-5]|dragon)$/.test(id);
}
export function allowedFight(n: North, id: string) {
  if (!northFightId(id) || !n.active) return false;
  if (id === 'mage' || id === 'engineer') return conquered(n) && n.zone === id;
  if (wonNorth(n, id)) return false;
  if (id.startsWith('chase'))
    return n.zone === 'pursuit' && (id === 'chase1' || wonNorth(n, 'chase' + (Number(id[5]) - 1)));
  if (id.startsWith('gate')) return n.zone === 'pursuit' && n.group.length > 0 && exposed(n, id);
  if (id === 'crypt') return n.zone === 'crypt' && wonNorth(n, 'gate3') && n.flags.includes('vision');
  if (id === 'veir') return n.zone === 'pursuit' && wonNorth(n, 'crypt');
  if (id === 'dragon') return n.zone === 'dragon' && seals(n) === 4;
  return (
    conquered(n) &&
    id.startsWith(n.zone + '_') &&
    (!id.endsWith('_5') || [1, 2, 3, 4].every((i) => wonNorth(n, n.zone + '_' + i)))
  );
}
export function addStock(n: North, id: Material, amount = 1) {
  n.stock[id] = (n.stock[id] ?? 0) + amount;
}
export function hasParts(n: North, plan: Blueprint) {
  return slots.every((k) => (n.stock[plan[k]] ?? 0) > 0);
}
export function craft(n: North, plan: Blueprint, assemble: () => boolean) {
  if (!readyForge(n) || !hasParts(n, plan) || !assemble()) return false;
  for (const k of slots) n.stock[plan[k]]!--;
  return true;
}
export const shipment = { cost: 5, essence: 20 };
export function shipSupplies(n: North) {
  if (n.zone !== 'castle' || !conquered(n) || !n.upgrades || n.supplies < shipment.cost) return 0;
  n.supplies -= shipment.cost;
  return shipment.essence;
}
export function upgrade(n: North) {
  const cost = 4 + n.upgrades * 4;
  if (!conquered(n) || n.upgrades >= 3 || n.supplies < cost) return false;
  n.supplies -= cost;
  n.upgrades++;
  return true;
}
export const raidMaterials: Record<'engineer' | 'mage', Material[]> = {
  engineer: ['plate', 'silk', 'ore', 'titanium', 'amber'],
  mage: ['tungsten', 'jade', 'coal', 'ice', 'pearl'],
};
export function victory(n: North, id: string) {
  if (!allowedFight(n, id)) return false;
  const first = !wonNorth(n, id);
  if (first) n.wins.push(id);
  if (id === 'gate3') {
    n.pendingScene = 'passage';
    moveZone(n, 'crypt');
    n.notice = 'Ворота открыты. Ян со вторым отрядом спускается в усыпальницу.';
  } else if (id === 'gate1' || id === 'gate2') {
    const side = id === 'gate1' ? 'Западный' : 'Восточный';
    n.notice =
      side +
      ' караул разбит. ' +
      (exposed(n, 'gate3')
        ? 'Захвати надвратную башню.'
        : n.breaches.length < 3
          ? 'Продолжай обстрел.'
          : 'Остался второй караул.');
  } else if (id === 'crypt') {
    moveZone(n, 'pursuit');
    n.position = { x: 100, z: 44 };
    n.notice = 'Тайный ход вывел во двор. Вейр у донжона.';
  } else if (id === 'veir') {
    n.pendingScene = 'victory';
    moveZone(n, 'castle');
    n.supplies += 4;
    n.notice = 'Вейр пал. Радан доверил тебе Кром. На четырёх рубежах проснулось зло.';
  } else if (id === 'engineer' || id === 'mage') {
    const engineer = id === 'engineer';
    const batch = raidMaterials[id];
    batch.forEach((k) => addStock(n, k));
    n.raids++;
    n.supplies += 3 + n.upgrades * 2;
    n.notice =
      (first ? (engineer ? 'Инженер Руна присоединилась к тебе. ' : 'Маг Ивар присоединился к тебе. ') : '') +
      'Припасы +' +
      (3 + n.upgrades * 2) +
      ' · Материалы +5';
    moveZone(n, 'castle');
  } else if (id === 'dragon') {
    n.notice = 'Аркат повержен. Гонец вернулся домой.';
    moveZone(n, 'castle');
  } else if (id.startsWith('front')) {
    const front = fronts[regionNumber(n.zone) - 1];
    const part = [front.heart, front.body, front.seal, front.heart, front.seal][Number(id.slice(-1)) - 1];
    addStock(n, part);
    n.supplies += 1 + n.upgrades;
    n.notice =
      (id.endsWith('_5') ? 'Печать восстановлена. ' + seals(n) + ' из 4. ' : '') +
      parts[part][0] +
      ' и припасы ×' +
      (1 + n.upgrades);
  }
  return true;
}
