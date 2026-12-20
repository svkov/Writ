import { describe, expect, it } from 'vitest';
import { YanReaction } from '../edition/yanReaction';

describe('Ян на краю арены', () => {
  it('подпрыгивает при гибели противника и возвращается к наблюдению', () => {
    const pose = new YanReaction();
    pose.witness('enemy');
    expect(pose.step(0.25, false)).toEqual({ cheer: 1, mourn: 0, hop: 1 });
    expect(pose.step(1, false)).toEqual({ cheer: 0, mourn: 0, hop: 0 });
  });
  it.each([true, false])('сначала замечает потерю союзника даже в общем залпе, порядок %s', (enemyFirst) => {
    const pose = new YanReaction();
    for (const enemy of [enemyFirst, !enemyFirst]) pose.witness(enemy ? 'enemy' : 'ally');
    const grief = pose.step(0.25, false);
    expect(grief).toEqual({ cheer: 0, mourn: 1, hop: 0 });
    expect(pose.step(0, false)).toEqual(grief);
    pose.reset();
    expect(pose.step(0.25, false)).toEqual({ cheer: 0, mourn: 0, hop: 0 });
  });
  it('учитывает уменьшение движения', () => {
    const pose = new YanReaction();
    pose.witness('enemy');
    expect(pose.step(0.25, true)).toEqual({ cheer: 0.55, mourn: 0, hop: 0 });
  });
});
