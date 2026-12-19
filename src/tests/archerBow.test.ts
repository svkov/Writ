import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { getEquipmentVisual } from '../core/equipment';
import { Actor, RELEASE } from '../edition/actors';
import { dispose } from '../edition/geometry';

it('Лук следопыта виден в полный рост в покое и выпускает стрелу после натяжения', () => {
  const visual = getEquipmentVisual({ weapon: 'pathfinder_bow', armor: null, relic: null });
  const actor = new Actor('archer', false, visual);
  const bow = actor.muzzle.parent!;
  try {
    actor.root.updateMatrixWorld(true);
    const size = new Box3().setFromObject(bow, true).getSize(new Vector3());
    expect(size.y).toBeGreaterThan(65);
    expect(size.y).toBeGreaterThan(size.x);
    actor.animate(1, 'attack', 0.39, false);
    const drawn = actor.muzzle.position.z;
    expect(actor.muzzle.children[0].visible).toBe(true);
    actor.animate(1.05, 'attack', RELEASE, false);
    expect(actor.muzzle.children[0].visible).toBe(false);
    expect(actor.muzzle.position.z - drawn).toBeGreaterThan(20);
    const origin = actor.muzzle.getWorldPosition(new Vector3());
    expect(origin.z).toBeGreaterThan(60);
  } finally {
    dispose(actor.root);
  }
});
