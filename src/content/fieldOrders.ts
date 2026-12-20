import { forgedLook } from '../core/forging';
import type { FieldOrder } from '../core/tacticalField';

export const FIELD_ORDERS = {
  evade: { name: 'Уйти из круга', hint: 'Когда грозит удар' },
  interrupt: { name: 'Прервать замах', hint: 'Общий приём отряда' },
  distance: { name: 'Держать дистанцию', hint: 'Если враг подошёл' },
  retreat: { name: 'Отступить', hint: 'Здоровье ниже 35%' },
  guard: { name: 'Прикрыть союзника', hint: 'В круге на 35% меньше урона' },
  flank: { name: 'Зайти за спину', hint: 'Для усиленного удара' },
} satisfies Record<FieldOrder, { name: string; hint: string }>;

const guardNames: Record<string, string> = {
  archer: 'Лиру',
  healer: 'Фрею',
  zara: 'Зару',
  kaios: 'Кайоса',
  grim: 'Грима',
};

export function isFieldOrder(key: string): key is FieldOrder {
  return Object.prototype.hasOwnProperty.call(FIELD_ORDERS, key);
}

export function fieldOrderLabel(key: FieldOrder, allyCharId?: string) {
  if (key === 'guard' && allyCharId) {
    if (guardNames[allyCharId]) return 'Прикрыть ' + guardNames[allyCharId];
    const target = forgedLook(allyCharId);
    if (target) return 'Прикрыть · ' + target.def.name;
  }
  return FIELD_ORDERS[key]?.name ?? 'Манёвр';
}

export const fieldPredicates = {
  in_danger: 'Герой в опасном круге',
  enemy_near: 'Враг рядом',
  winding_up: 'Враг готовит удар',
};
