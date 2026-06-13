import { beforeEach, describe, expect, it } from 'vitest';
import { worldMap } from '../core/worldMap';

beforeEach(() => {
  worldMap.reset();
});

describe('worldMap chapter 2 progression', () => {
  it('открывает узлы главы 2 цепочкой после boss1', () => {
    expect(worldMap.getState('s5')).toBe('locked');

    worldMap.markCompleted('boss1');
    expect(worldMap.getState('s5')).toBe('available');

    worldMap.markCompleted('s5');
    expect(worldMap.getState('s6')).toBe('available');
    expect(worldMap.getState('side2')).toBe('available');

    worldMap.markCompleted('s6');
    expect(worldMap.getState('s7')).toBe('available');

    worldMap.markCompleted('s7');
    expect(worldMap.getState('s8')).toBe('available');
    expect(worldMap.currentChapter).toBe(2);
  });

  it('открывает Натиск только после финального узла истории', () => {
    expect(worldMap.getState('endless1')).toBe('locked');

    worldMap.markCompleted('s8');

    expect(worldMap.getState('endless1')).toBe('available');
  });
});
