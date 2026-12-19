import { expect, it } from 'vitest';
import { arrivalStory } from '../content/arrivals';
import { roster } from '../core/roster';

it('показывает встречу для каждого сюжетного спутника и наёмника', () => {
  const heroes = [...roster.getToUnlock(1), ...roster.getToUnlock(3), ...roster.getRecruitable()];
  expect(heroes).toHaveLength(5);
  for (const hero of heroes) {
    const memory = arrivalStory(hero.id);
    expect(memory?.line.length).toBeGreaterThan(10);
    expect(memory?.opening.length).toBeGreaterThan(10);
  }
  expect(arrivalStory('archer')).toBeUndefined();
  expect(arrivalStory('constructor')).toBeUndefined();
});
