import { describe, expect, it } from 'vitest';
import { getTree } from '../core/skillTree';
import { createEmptyLoadout } from '../core/equipment';
import { previewSkillPath } from '../edition/skillGraphEffects';
import { graphSize, graphView, neighbor, origin, pathToNode, skillLayout } from '../edition/skillGraphLayout';

describe('skill graph', () => {
  it('previews only unlearned steps, the capped recovery and the actual capstone cooldown without spending points', () => {
    const path = getTree('archer')!.branches[0].nodes;
    const state = {
      id: 'archer',
      level: 6,
      xp: 0,
      maxHp: 200,
      atk: 12,
      def: 8,
      cd: 0.5,
      unlocked: true,
      skillPoints: 4,
      unlockedNodes: [path[0].id],
      branchAscension: {},
      equipment: createEmptyLoadout(),
    };
    const plan = previewSkillPath(state, path);
    expect(plan.price).toBe(4);
    expect(plan.changes).toContainEqual(expect.objectContaining({ before: 0.5, after: 0.4 }));
    expect(plan.changes).toContainEqual(expect.objectContaining({ before: 12, after: 14 }));
    expect(state.unlockedNodes).toEqual([path[0].id]);
    expect(state.atk).toBe(12);
    const trained = { ...state, unlockedNodes: path.slice(0, 4).map((n) => n.id) };
    expect(previewSkillPath(trained, path).changes).toContainEqual(
      expect.objectContaining({ before: 8, after: 6 }),
    );
    const complete = { ...state, unlockedNodes: path.map((n) => n.id) };
    expect(previewSkillPath(complete, path.slice(0, 3)).skill?.cooldown).toBe(6);
  });
  it.each(['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim'])(
    'lays out every %s skill without overlapping another node or the portrait',
    (hero) => {
      const tree = getTree(hero)!;
      const branches = skillLayout(tree);
      const entries = branches.flatMap(({ nodes }) => nodes);
      expect(entries.map((entry) => entry.node.id)).toEqual(
        tree.branches.flatMap((b) => b.nodes.map((n) => n.id)),
      );
      for (const entry of entries) {
        expect(
          Math.min(entry.x, entry.y, graphSize.width - entry.x, graphSize.height - entry.y),
        ).toBeGreaterThan(entry.size / 2);
        expect(Math.hypot(entry.x - origin.x, entry.y - origin.y)).toBeGreaterThan(entry.size / 2 + 57);
        for (const other of entries) {
          if (other !== entry)
            expect(Math.hypot(entry.x - other.x, entry.y - other.y)).toBeGreaterThan(
              (entry.size + other.size) / 2 + 8,
            );
        }
        const path = pathToNode(entries, entry);
        expect(path[path.length - 1]).toBe(entry);
        expect(path[0].node.prerequisiteId).toBeUndefined();
        for (let i = 1; i < path.length; i++) expect(path[i].node.prerequisiteId).toBe(path[i - 1].node.id);
      }
      for (const branch of branches) expect(branch.nodes.filter((entry) => entry.last)).toHaveLength(1);
    },
  );

  it('uses the prerequisite even when the previous item is not required', () => {
    const entries = skillLayout(getTree('archer')!)[0].nodes;
    const target = { ...entries[2], node: { ...entries[2].node, prerequisiteId: entries[0].node.id } };
    expect(pathToNode(entries, target)).toEqual([entries[0], target]);
  });

  it('moves to the nearest aligned node and stops at the edge', () => {
    const entries = skillLayout(getTree('archer')!).flatMap(({ nodes }) => nodes);
    expect(neighbor(entries, entries[2], { x: -1, y: 0 })).toBe(entries[1]);
    expect(neighbor(entries, entries[1], { x: 1, y: 0 })).toBe(entries[2]);
    expect(neighbor(entries, entries[4], { x: 1, y: 0 })).toBeUndefined();
  });

  it('keeps the cursor over the same point during zoom and bounds a drag', () => {
    const home = { x: 0, y: 0, zoom: 1 };
    const anchor = { x: 120, y: -60 };
    const enlarged = graphView(home, 2, 680, 500, anchor);
    expect(enlarged).toEqual({ x: -120, y: 60, zoom: 2 });
    const edge = graphView({ ...enlarged, x: 999, y: -999 }, 2, 680, 500);
    expect(edge).toEqual({ x: 340, y: -250, zoom: 2 });
    expect(graphView(edge, 0.5, 680, 500)).toEqual(home);
  });
});
