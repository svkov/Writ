import { describe, expect, it } from 'vitest';
import { getLevelEncounterViewModel, getLevelEnemyNames, getLevelObjectives } from '../core/levelManager';
import { planOpening } from '../edition/tactics';

function plan(level: number) {
  return planOpening(getLevelEncounterViewModel(level), getLevelEnemyNames(level), getLevelObjectives(level));
}

describe('Подсказки на карте кампании', () => {
  it('показывает условия дополнительной награды даже при наличии поддержки', () => {
    for (const id of [2, 3, 5, 7, 8, 9]) {
      const first = getLevelObjectives(id).find(o => o.criterion.type === 'first_enemy_kill')!;
      expect(plan(id)?.name).toBe(first.criterion.type === 'first_enemy_kill' && first.criterion.enemyName);
    }
  });

  it('подсказывает пробить поддержку в отсутствие условий', () => {
    expect(plan(4)?.name).toBe('Лекарь');
    expect(plan(10)?.name).toBe('Шаман');
  });

  it('сохраняет точное имя при сгруппированных целях', () => {
    const encounter = getLevelEncounterViewModel(4);
    expect(encounter.getByDisplayName('Лекарь 2')?.name).toBe('Лекарь ×2');
    const order = planOpening(encounter, ['Громила', 'Лекарь 2', 'Лекарь'], []);
    expect(order?.name).toBe('Лекарь 2');
  });

  it('подсказывает сменить первый приоритет с поддержки на Ловчего или Стража', () => {
    expect([11, 12, 13, 14].map(id => plan(id)?.name)).toEqual(['Ловчий', 'Оракул', 'Страж льда', 'Страж льда']);
  });

  it('не придумывает противника для удалённого уровня', () => {
    expect(plan(999)).toBeNull();
  });
});
