// Базовый менеджер ECS

export type EntityId = string;

export interface Entity {
  id: EntityId;
  components: Map<string, any>;
}

export class ECS {
  private entities: Map<EntityId, Entity> = new Map();
  private nextId: number = 1;

  createEntity(_name: string = 'Entity'): Entity {
    const id = `entity_${this.nextId++}`;
    const entity: Entity = {
      id,
      components: new Map(),
    };
    this.entities.set(id, entity);
    return entity;
  }

  removeEntity(id: EntityId) {
    this.entities.delete(id);
  }

  getEntities(): Entity[] {
    return Array.from(this.entities.values());
  }

  getEntity(id: EntityId): Entity | undefined {
    return this.entities.get(id);
  }

  addComponent<T>(entity: Entity, componentName: string, component: T) {
    entity.components.set(componentName, component);
  }

  getComponent<T>(entity: Entity, componentName: string): T | undefined {
    return entity.components.get(componentName) as T | undefined;
  }

  hasComponent(entity: Entity, componentName: string): boolean {
    return entity.components.has(componentName);
  }

  removeComponent(entity: Entity, componentName: string) {
    entity.components.delete(componentName);
  }

  reset() {
    this.entities.clear();
    this.nextId = 1;
  }
}

export const ecs = new ECS();
