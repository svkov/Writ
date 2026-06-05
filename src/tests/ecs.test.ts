import { describe, it, expect, beforeEach } from 'vitest';
import { ecs } from '../core/ecs';
import { HealthComponent, StatsComponent, FactionComponent } from '../core/components';

beforeEach(() => {
  ecs.reset();
});

describe('ECS — сущности', () => {
  it('создаёт сущность с уникальным id', () => {
    const e1 = ecs.createEntity();
    const e2 = ecs.createEntity();
    expect(e1.id).toBe('entity_1');
    expect(e2.id).toBe('entity_2');
    expect(e1.id).not.toBe(e2.id);
  });

  it('возвращает все сущности', () => {
    ecs.createEntity();
    ecs.createEntity();
    expect(ecs.getEntities()).toHaveLength(2);
  });

  it('находит сущность по id', () => {
    const e = ecs.createEntity();
    expect(ecs.getEntity(e.id)).toBe(e);
  });

  it('возвращает undefined для несуществующего id', () => {
    expect(ecs.getEntity('entity_99')).toBeUndefined();
  });

  it('удаляет сущность', () => {
    const e = ecs.createEntity();
    ecs.removeEntity(e.id);
    expect(ecs.getEntity(e.id)).toBeUndefined();
    expect(ecs.getEntities()).toHaveLength(0);
  });
});

describe('ECS — компоненты', () => {
  it('добавляет и читает компонент', () => {
    const e = ecs.createEntity();
    ecs.addComponent<HealthComponent>(e, 'health', { current: 80, max: 100 });
    const h = ecs.getComponent<HealthComponent>(e, 'health');
    expect(h?.current).toBe(80);
    expect(h?.max).toBe(100);
  });

  it('перезаписывает компонент при повторном добавлении', () => {
    const e = ecs.createEntity();
    ecs.addComponent<HealthComponent>(e, 'health', { current: 50, max: 100 });
    ecs.addComponent<HealthComponent>(e, 'health', { current: 100, max: 100 });
    expect(ecs.getComponent<HealthComponent>(e, 'health')?.current).toBe(100);
  });

  it('возвращает undefined для отсутствующего компонента', () => {
    const e = ecs.createEntity();
    expect(ecs.getComponent<HealthComponent>(e, 'health')).toBeUndefined();
  });

  it('hasComponent работает корректно', () => {
    const e = ecs.createEntity();
    expect(ecs.hasComponent(e, 'health')).toBe(false);
    ecs.addComponent<HealthComponent>(e, 'health', { current: 10, max: 10 });
    expect(ecs.hasComponent(e, 'health')).toBe(true);
  });

  it('компоненты разных сущностей не пересекаются', () => {
    const e1 = ecs.createEntity();
    const e2 = ecs.createEntity();
    ecs.addComponent<HealthComponent>(e1, 'health', { current: 10, max: 10 });
    ecs.addComponent<HealthComponent>(e2, 'health', { current: 99, max: 99 });
    expect(ecs.getComponent<HealthComponent>(e1, 'health')?.current).toBe(10);
    expect(ecs.getComponent<HealthComponent>(e2, 'health')?.current).toBe(99);
  });

  it('несколько компонентов на одной сущности не конфликтуют', () => {
    const e = ecs.createEntity();
    ecs.addComponent<HealthComponent>(e, 'health', { current: 50, max: 100 });
    ecs.addComponent<StatsComponent>(e, 'stats', { atk: 15, def: 5, attackCooldown: 0.5 });
    expect(ecs.getComponent<HealthComponent>(e, 'health')?.current).toBe(50);
    expect(ecs.getComponent<StatsComponent>(e, 'stats')?.atk).toBe(15);
  });
});

describe('ECS — reset', () => {
  it('очищает все сущности и сбрасывает счётчик id', () => {
    ecs.createEntity();
    ecs.createEntity();
    ecs.reset();
    expect(ecs.getEntities()).toHaveLength(0);
    const e = ecs.createEntity();
    expect(e.id).toBe('entity_1');
  });
});
