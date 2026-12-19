import type { CharacterSkillTree, SkillNode } from '../core/skillTree';

export type Point = { x: number; y: number };
export type GraphNode = Point & {
  node: SkillNode;
  color: string;
  size: number;
  last: boolean;
};

export const graphSize = { width: 680, height: 500 };
export const origin = { x: graphSize.width / 2, y: graphSize.height / 2 };

// Coordinates describe the constellation, while edges come only from the actual prerequisites.
const spiral = [
  [
    [318, 150],
    [393, 105],
    [512, 110],
    [550, 188],
    [620, 257],
  ],
  [
    [468, 286],
    [485, 356],
    [419, 429],
    [308, 415],
    [191, 424],
  ],
  [
    [233, 314],
    [142, 289],
    [89, 211],
    [161, 147],
    [208, 68],
  ],
];
const quadrant = [
  [81, 61],
  [121, 139],
  [207, 98],
  [281, 141],
  [215, 203],
];
const colors = ['#7fe4cf', '#ffb561', '#c4a0ff', '#7ec7ff'];

export function skillLayout(tree: CharacterSkillTree) {
  return tree.branches.map((branch, i) => {
    const four = tree.branches.length === 4;
    const sx = i === 0 || i === 3 ? -1 : 1;
    const sy = i < 2 ? -1 : 1;
    const [x, y] = four
      ? [origin.x + sx * 85, origin.y + sy * 206]
      : [
          [516, 45],
          [285, 473],
          [96, 68],
        ][i];
    const color = colors[i];
    const nodes = branch.nodes.map((node, slot): GraphNode => {
      const [u, v] = four ? quadrant[slot] : spiral[i][slot];
      const last = slot === branch.nodes.length - 1;
      return {
        node,
        color,
        last,
        size: last ? 68 : node.grantsSkill ? 60 : 50,
        x: four ? origin.x + sx * u : u,
        y: four ? origin.y + sy * v : v,
      };
    });
    return { branch, color, nodes, x, y };
  });
}

export function pathToNode(nodes: GraphNode[], target: GraphNode) {
  const path = [target];
  let step = target;
  while (step.node.prerequisiteId) {
    const parent = nodes.find((other) => other.node.id === step.node.prerequisiteId);
    if (!parent || path.includes(parent)) break;
    path.unshift(parent);
    step = parent;
  }
  return path;
}

export function neighbor(nodes: GraphNode[], current: GraphNode, direction: Point) {
  let nearest: GraphNode | undefined;
  let score = Infinity;
  for (const other of nodes) {
    const dx = other.x - current.x,
      dy = other.y - current.y;
    const along = dx * direction.x + dy * direction.y;
    if (along <= 0) continue;
    const across = Math.abs(dx * direction.y - dy * direction.x);
    const distance = Math.hypot(dx, dy) + across;
    if (distance < score) {
      nearest = other;
      score = distance;
    }
  }
  return nearest;
}

type GraphView = Point & { zoom: number };

export function graphView(
  view: GraphView,
  nextZoom: number,
  width: number,
  height: number,
  anchor: Point = { x: 0, y: 0 },
): GraphView {
  const zoom = Math.max(1, Math.min(3, nextZoom));
  if (zoom === 1) return { x: 0, y: 0, zoom };
  function offset(size: number, position: number, reference: number) {
    const limit = (size * (zoom - 1)) / 2;
    const adjusted = reference + (position - reference) * (zoom / view.zoom);
    return Math.min(limit, Math.max(-limit, adjusted));
  }
  return { x: offset(width, view.x, anchor.x), y: offset(height, view.y, anchor.y), zoom };
}
