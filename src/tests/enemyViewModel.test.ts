import { describe, expect, it } from 'vitest';
import { buildEncounterViewModel } from '../core/enemyViewModel';
import { getLevelEncounterViewModel } from '../core/levelManager';

describe('EnemyViewModel / EncounterViewModel contract', () => {
  it('фиксирует L2 healer preview без изменения enemy facts', () => {
    const encounter = getLevelEncounterViewModel(2);

    expect(encounter.summary).toBe('Громила + Лекарь');
    expect(encounter.enemies).toEqual([
      {
        name: 'Лекарь',
        roleLabel: 'Лечит',
        summary: 'Возвращает здоровье союзникам. Если оставить его в живых, бой затянется.',
        focusHint: 'Сначала выбери его целью.',
        count: 1,
        hp: 90,
        atk: 6,
        def: 4,
        characterClass: 'support',
        attackType: 'magic',
        rank: undefined,
        tactics: ['Возвращает здоровье союзникам. Если оставить его в живых, бой затянется.'],
        weaknesses: undefined,
      },
    ]);
  });

  it('фиксирует L4 duplicate enemies: aggregate preview и per-entity lookup', () => {
    const encounter = getLevelEncounterViewModel(4);

    expect(encounter.summary).toBe('Громила ×2 + Лекарь ×2');
    expect(encounter.enemies).toEqual([
      {
        name: 'Лекарь ×2',
        roleLabel: 'Лечит',
        summary: 'Возвращает здоровье всей передней линии, пока стоит в живых.',
        focusHint: 'Двух лекарей выгодно снимать как можно раньше.',
        count: 2,
        hp: 88,
        atk: 6,
        def: 4,
        characterClass: 'support',
        attackType: 'magic',
        rank: undefined,
        tactics: ['Возвращает здоровье всей передней линии, пока стоит в живых.'],
        weaknesses: undefined,
      },
    ]);
    expect(encounter.getByDisplayName('Лекарь 2')).toMatchObject({
      name: 'Лекарь ×2',
      count: 2,
      hp: 88,
      roleLabel: 'Лечит',
    });
    expect(encounter.getByDisplayName('Громила 2')).toMatchObject({
      name: 'Громила',
      count: 1,
      hp: 150,
      atk: 17,
      def: 8,
      roleLabel: 'Крепкий фронт',
    });
  });

  it('фиксирует Chapter 2 boss card без изменения boss facts', () => {
    const encounter = getLevelEncounterViewModel(10);

    expect(encounter.summary).toBe('Пламенный вестник + Щитовик + Шаман + Призыватель + Маршал бездны');
    expect(encounter.enemies).toEqual([
      {
        name: 'Маршал бездны',
        roleLabel: 'Фазовый босс',
        summary: 'Меняет стойку по здоровью: сначала жжёт, потом уходит в призыв и щит, а в финале травит.',
        focusHint: 'Смотри на текущую фазу и меняй тип ответа по уязвимости босса.',
        count: 1,
        hp: 720,
        atk: 32,
        def: 17,
        characterClass: 'mage',
        attackType: 'magic',
        rank: 'boss',
        tactics: [
          'Меняет стойку по здоровью: горение → призыв и щит → яд',
          'В каждой фазе уязвим к своему типу контр-атаки',
        ],
        weaknesses: ['Подстраивать фокус по фазе', 'Срывать щит до бурста'],
      },
    ]);
  });

  it('клонирует tactics и weaknesses для UI consumers', () => {
    const encounter = getLevelEncounterViewModel(10);
    encounter.enemies[0].tactics.push('изменение из UI');
    encounter.enemies[0].weaknesses?.push('изменение слабости');

    const freshBoss = getLevelEncounterViewModel(10).enemies[0];
    expect(freshBoss.tactics).toEqual([
      'Меняет стойку по здоровью: горение → призыв и щит → яд',
      'В каждой фазе уязвим к своему типу контр-атаки',
    ]);
    expect(freshBoss.weaknesses).toEqual(['Подстраивать фокус по фазе', 'Срывать щит до бурста']);

    const fromLookup = encounter.getByDisplayName('Маршал бездны');
    expect(fromLookup?.tactics).toEqual([
      'Меняет стойку по здоровью: горение → призыв и щит → яд',
      'В каждой фазе уязвим к своему типу контр-атаки',
    ]);
    expect(fromLookup?.weaknesses).toEqual(['Подстраивать фокус по фазе', 'Срывать щит до бурста']);
  });

  it('builder держит fallback role/summary в одном Content contract', () => {
    const encounter = buildEncounterViewModel([
      {
        name: 'Тестовый враг 2',
        hp: 11,
        atk: 3,
        def: 2,
        characterClass: 'warrior',
        attackType: 'melee',
      },
    ]);

    expect(encounter.summary).toBe('Тестовый враг');
    expect(encounter.enemies).toEqual([]);
    expect(encounter.getByDisplayName('Тестовый враг 2')).toMatchObject({
      name: 'Тестовый враг',
      roleLabel: 'Крепкий фронт',
      summary: 'Тестовый враг давит фронт.',
      tactics: ['Тестовый враг давит фронт.'],
    });
  });
});
