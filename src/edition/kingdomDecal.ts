import type { Mesh } from 'three';
import { groundHeight } from './kingdomHeight';

// The rings and shadows are XY discs laid on their backs. Their local Z points
// up, even when a parent turns or scales the figure from model to world units.
export function drape(mesh: Mesh) {
  mesh.updateWorldMatrix(true, false);
  const m = mesh.matrixWorld.elements;
  const vertices = mesh.geometry.getAttribute('position');
  const center = groundHeight(m[12], m[14]);
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i),
      v = vertices.getY(i);
    const x = m[12] + m[0] * u + m[4] * v;
    const z = m[14] + m[2] * u + m[6] * v;
    vertices.setZ(i, (groundHeight(x, z) - center) / m[9]);
  }
  vertices.needsUpdate = true;
}
