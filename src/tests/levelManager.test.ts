import { describe, expect, it } from 'vitest';
import { getLevelEnemyCards } from '../core/levelManager';

describe('getLevelEnemyCards', () => {
  it('не раскрывает тактику обычных врагов', () => {
    expect(getLevelEnemyCards(1)).toEqual([]);
  });

  it('возвращает карточку элитного врага с независимыми массивами', () => {
    const cards = getLevelEnemyCards(3);

    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ name: 'Страж', rank: 'elite', hp: 130, atk: 12, def: 8 });
    cards[0].tactics.push('изменение из UI');
    expect(getLevelEnemyCards(3)[0].tactics).not.toContain('изменение из UI');
  });

  it('возвращает полную карточку босса', () => {
    expect(getLevelEnemyCards(4)[0]).toMatchObject({
      name: 'Колдун',
      rank: 'boss',
      characterClass: 'mage',
      attackType: 'magic',
    });
  });
});
