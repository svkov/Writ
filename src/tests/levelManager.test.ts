import { beforeEach, describe, expect, it } from 'vitest';
import { ecs } from '../core/ecs';
import { ActiveSkillsComponent, CharIdComponent, EquipmentVisualComponent, FactionComponent, SkillComponent, StatsComponent, HealthComponent } from '../core/components';
import { getLevelEnemyCards, levelManager } from '../core/levelManager';
import { roster } from '../core/roster';

beforeEach(() => {
  ecs.reset();
  roster.reset();
  levelManager.init({
    onBeforeLoad: () => {},
    onHeroCreated: () => {},
  });
});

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

describe('levelManager sprint 19 materialization', () => {
  it('добавляет древесные activeSkills при создании героев', () => {
    roster.unlock('healer');
    roster.unlock('paladin');

    const archer = roster.getState('archer')!;
    archer.skillPoints = 4;
    roster.unlockSkillNode('archer', 'archer_shadow_1');
    roster.unlockSkillNode('archer', 'archer_shadow_2');
    roster.unlockSkillNode('archer', 'archer_volley_1');
    roster.unlockSkillNode('archer', 'archer_volley_2');

    const healer = roster.getState('healer')!;
    healer.skillPoints = 2;
    roster.unlockSkillNode('healer', 'healer_light_1');
    roster.unlockSkillNode('healer', 'healer_light_2');

    const paladin = roster.getState('paladin')!;
    paladin.skillPoints = 1;
    roster.unlockSkillNode('paladin', 'paladin_guard_1');

    levelManager.loadLevel(3, ['archer', 'healer', 'paladin'], 'Тест', 'test-node');

    const heroes = ecs.getEntities().filter(entity =>
      ecs.getComponent<CharIdComponent>(entity, 'charId') &&
      ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'player',
    );

    const archerEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'archer');
    const healerEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'healer');
    const paladinEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'paladin');

    const archerSkillIds = ecs.getComponent<ActiveSkillsComponent>(archerEntity!, 'activeSkills')?.skills.map(skill => skill.id);
    expect(archerSkillIds?.slice(0, 2)).toEqual(['precise_shot', 'volley']);
    expect(archerSkillIds?.slice(2)).toEqual(expect.arrayContaining(['shrapnel', 'mark']));
    expect(ecs.getComponent<ActiveSkillsComponent>(healerEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(['faith_shield']);
    expect(ecs.getComponent<ActiveSkillsComponent>(paladinEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(['cover_ally']);

    expect(ecs.getComponent<SkillComponent>(healerEntity!, 'skill')?.id).toBe('ally_heal');
    expect(ecs.getComponent<SkillComponent>(paladinEntity!, 'skill')?.id).toBe('taunt');
  });

  it('применяет статы и визуал экипировки при создании героя', () => {
    expect(roster.addItem('hunter_bow')).toBe(true);
    expect(roster.addItem('leather_jerkin')).toBe(true);
    expect(roster.setEquipment('archer', 'weapon', 'hunter_bow')).toBe(true);
    expect(roster.setEquipment('archer', 'armor', 'leather_jerkin')).toBe(true);

    levelManager.loadLevel(1, ['archer'], 'Тест', 'test-node');

    const archerEntity = ecs.getEntities().find(entity =>
      ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'archer',
    );

    expect(ecs.getComponent<StatsComponent>(archerEntity!, 'stats')?.atk).toBe(16);
    expect(ecs.getComponent<StatsComponent>(archerEntity!, 'stats')?.def).toBe(10);
    expect(ecs.getComponent<StatsComponent>(archerEntity!, 'stats')?.attackCooldown).toBeCloseTo(1.1, 5);
    expect(ecs.getComponent<HealthComponent>(archerEntity!, 'health')).toMatchObject({
      current: 215,
      max: 215,
    });
    expect(ecs.getComponent<EquipmentVisualComponent>(archerEntity!, 'equipmentVisual')).toMatchObject({
      weaponStyle: 'bow',
      armorWeight: 'light',
    });
  });
});
