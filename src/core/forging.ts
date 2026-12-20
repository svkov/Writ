import type { CharacterDef } from './roster';

export const parts = {
  tungsten: ['Вольфрам', 'Огненная буря по группе врагов', '#ff884b'],
  titanium: ['Титан', 'Щит на 160 ед. в первые 14 с', '#7de2f6'],
  jade: ['Живой нефрит', 'Восстанавливает 12 здоровья в секунду 15 с', '#86ffac'],
  plate: ['Бронепластины', 'Тяжёлый корпус · +160 здоровья и +12 защиты', '#538fc1'],
  silk: ['Шёлковое волокно', 'Убийца · наносит удар каждые 0,68 с', '#834c9c'],
  ore: ['Чароруда', 'Проводник заклинаний · +15 к атаке', '#217f86'],
  amber: ['Янтарь', '+100 здоровья', '#ffce67'],
  coal: ['Жар-уголь', '+10 к атаке', '#ff7b51'],
  ice: ['Вечный лёд', '+9 к защите', '#98e5ff'],
  pearl: ['Штормовой жемчуг', 'Перезарядка умений короче на полторы секунды', '#c4b8ff'],
} as const;

export const choices = {
  heart: ['tungsten', 'titanium', 'jade'],
  body: ['plate', 'silk', 'ore'],
  seal: ['amber', 'coal', 'ice', 'pearl'],
} as const;
export type Material = keyof typeof parts;
export type Stock = Partial<Record<Material, number>>;
export type Blueprint = { [K in keyof typeof choices]: (typeof choices)[K][number] };
export const slots = ['heart', 'body', 'seal'] as const;
export const forgeLimit = 4;
export const forgePrice = 40;

export function validPlan(plan: unknown): plan is Blueprint {
  return (
    !!plan && slots.every((slot) => (choices[slot] as readonly string[]).includes((plan as Blueprint)[slot]))
  );
}

export function blueprint(plan: Blueprint, number: number) {
  const { heart, body, seal } = plan;
  const model =
    body === 'silk'
      ? 'kaios'
      : body === 'ore'
        ? heart === 'jade'
          ? 'healer'
          : 'zara'
        : heart === 'tungsten'
          ? 'zara'
          : 'paladin';
  const role =
    model === 'kaios'
      ? 'Клинок ночи'
      : model === 'healer'
        ? 'Хранитель'
        : model === 'paladin'
          ? 'Рыцарь'
          : heart === 'tungsten'
            ? 'Огненный маг'
            : 'Чародей';
  const name = ['Рун', 'Искра', 'Ферр', 'Вега'][number - 1];
  const def: CharacterDef = {
    id: 'crafted' + number,
    name,
    color: parseInt(parts[body][2].slice(1), 16),
    characterClass: model === 'healer' ? 'support' : model === 'zara' ? 'mage' : 'warrior',
    attackType: model === 'zara' || model === 'healer' ? 'ranged' : 'melee',
    baseHp: 288 + (body === 'plate' ? 160 : 0) + (seal === 'amber' ? 100 : 0),
    baseAtk: 27 + (body === 'ore' ? 15 : 0) + (seal === 'coal' ? 10 : 0),
    baseDef: 13 + (body === 'plate' ? 12 : 0) + (seal === 'ice' ? 9 : 0),
    baseCd: body === 'silk' ? 0.68 : body === 'ore' ? 1.26 : 1.55,
    hpPerLevel: 14,
    atkPerLevel: 1.5,
    defPerLevel: 1,
    unlockAfterLevel: -1,
    passiveName: role,
    passiveDesc: slots.map((s) => parts[plan[s]][1]).join(' · '),
    quote: 'Сердце запущено. Слушаю приказ.',
  };
  return { def, model, color: parts[body][2], glow: parts[heart][2], heart, seal };
}

const designs = new Map<string, ReturnType<typeof blueprint>>();
export function setDesigns(plans: Blueprint[]) {
  designs.clear();
  plans.forEach((plan, i) => designs.set('crafted' + (i + 1), blueprint(plan, i + 1)));
}
export function previewDesign(plan?: Blueprint) {
  if (plan) designs.set('craft-preview', blueprint(plan, 1));
  else designs.delete('craft-preview');
}
export function forgedLook(id: string) {
  return designs.get(id);
}
export function forgeCooldownDelta(id: string) {
  return forgedLook(id)?.seal === 'pearl' ? -1.5 : 0;
}
export function archetype(id: string) {
  return forgedLook(id)?.model ?? id;
}
