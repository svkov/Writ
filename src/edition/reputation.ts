import { fameDiscount } from '../core/commerce';
import { renown } from '../core/journey';
import { worldMap } from '../core/worldMap';

export function currentFame() {
  return renown(worldMap.getNodes(), (id) => worldMap.getState(id) === 'completed');
}

export function discountNote(fame: number, tikhon = false) {
  const bonus = fameDiscount(fame);
  if (!bonus && !tikhon) return 'Слава ' + fame + ' · Набери 50 славы и получи скидку 5% на товары и наём.';
  const total = bonus + (tikhon ? 10 : 0);
  const next =
    bonus < 20 ? ' При ' + (bonus + 5) * 10 + ' славы скидка вырастет до ' + (total + 5) + '%.' : '';
  const gift = tikhon ? ' У Тихона ещё 10% за маслёнку. Итого ' + total + '%.' : '';
  return 'Слава ' + fame + ' · Скидка на товары и наём ' + bonus + '%.' + gift + next;
}
