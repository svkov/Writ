import type { TransformComponent } from './components';
import { ecs, type Entity } from './ecs';

// Only picking and overlays follow a moving 3D model. Tactical rows retain their formation.
export function presentedTransform(entity: Entity) {
  return (
    ecs.getComponent<TransformComponent>(entity, 'presentedTransform') ??
    ecs.getComponent<TransformComponent>(entity, 'transform')
  );
}
