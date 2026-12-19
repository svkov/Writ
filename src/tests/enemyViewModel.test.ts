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

  it('отражает пороги смены стоек и уязвимости Маршала во второй главе', () => {
    const encounter = getLevelEncounterViewModel(10);

    expect(encounter.summary).toBe('Пламенный вестник + Щитовик + Шаман + Призыватель + Маршал бездны');
    expect(encounter.enemies).toEqual([
      {
        name: 'Маршал бездны',
        roleLabel: 'Фазовый босс',
        summary: 'Меняет стойку дважды. Сначала поджигает цель, затем призывает миньона и в конце отравляет героя.',
        focusHint: 'Лире поручай Шамана, бойцам ближнего боя — Призывателя. Способности Зары пригодятся в последней фазе.',
        count: 1,
        hp: 870,
        atk: 38,
        def: 17,
        characterClass: 'mage',
        attackType: 'magic',
        rank: 'boss',
        tactics: [
          'При 70% здоровья получает щит и призывает миньона',
          'При 40% здоровья переходит к яду',
        ],
        weaknesses: ['Сначала уязвим для стрел, с 70% здоровья — для ближнего боя', 'С 40% здоровья получает на 70% больше урона от магии'],
      },
    ]);
  });

  it('клонирует tactics и weaknesses для UI consumers', () => {
    const encounter = getLevelEncounterViewModel(10);
    encounter.enemies[0].tactics.push('изменение из UI');
    encounter.enemies[0].weaknesses?.push('изменение слабости');

    const freshBoss = getLevelEncounterViewModel(10).enemies[0];
    expect(freshBoss.tactics).toEqual([
      'При 70% здоровья получает щит и призывает миньона',
      'При 40% здоровья переходит к яду',
    ]);
    expect(freshBoss.weaknesses).toEqual(['Сначала уязвим для стрел, с 70% здоровья — для ближнего боя', 'С 40% здоровья получает на 70% больше урона от магии']);

    const fromLookup = encounter.getByDisplayName('Маршал бездны');
    expect(fromLookup?.tactics).toEqual([
      'При 70% здоровья получает щит и призывает миньона',
      'При 40% здоровья переходит к яду',
    ]);
    expect(fromLookup?.weaknesses).toEqual(['Сначала уязвим для стрел, с 70% здоровья — для ближнего боя', 'С 40% здоровья получает на 70% больше урона от магии']);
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
