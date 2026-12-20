import { text } from '../content/texts';
import { is3D } from '../editionMode';
import { HERO_TRIALS } from './heroTrials';

export type Chapter = 1 | 2 | 3 | 4;

export type NodeType = 'story' | 'side' | 'boss' | 'farm';
export type NodeState = 'locked' | 'available' | 'completed' | 'failed';
export type UnlockCondition =
  | { type: 'complete'; nodeId: string }
  | { type: 'always' };

export interface WorldRouteRewardLink {
  type: 'item' | 'char' | 'branch' | 'skill_tree_node' | 'text';
  id: string;
  label: string;
}

export interface WorldRouteMetadata {
  lessonTag: string;
  comebackTargetNodeIds: string[];
  rewardLink: WorldRouteRewardLink;
}

export interface WorldNode {
  id: string;
  type: NodeType;
  name: string;
  enemies: string;
  levelId: number;
  col: number;
  row: number;
  unlockCondition: UnlockCondition;
  repeatable: boolean;
  route?: WorldRouteMetadata;
  soloCharId?: 'archer' | 'paladin';
}

export const NODE_ICONS: Record<NodeType, string> = {
  story: '⚔️',
  side:  '📜',
  boss:  '💀',
  farm:  '🔄',
};

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  story: text('worldmap.nodeType.story'),
  side:  text('worldmap.nodeType.side'),
  boss:  text('worldmap.nodeType.boss'),
  farm:  text('worldmap.nodeType.farm'),
};

const STORM_NODES: WorldNode[] = [
  {
    id: 's13', type: 'story', name: text('worldmap.node.s13.name'),
    enemies: text('worldmap.node.s13.enemies'), levelId: 15,
    col: 0, row: 14,
    unlockCondition: { type: 'complete', nodeId: 's12' },
    repeatable: false,
  },
  {
    id: 's14', type: 'story', name: text('worldmap.node.s14.name'),
    enemies: text('worldmap.node.s14.enemies'), levelId: 16,
    col: 0, row: 15,
    unlockCondition: { type: 'complete', nodeId: 's13' },
    repeatable: false,
  },
  {
    id: 's15', type: 'story', name: text('worldmap.node.s15.name'),
    enemies: text('worldmap.node.s15.enemies'), levelId: 17,
    col: 0, row: 16,
    unlockCondition: { type: 'complete', nodeId: 's14' },
    repeatable: false,
  },
  {
    id: 's16', type: 'boss', name: text('worldmap.node.s16.name'),
    enemies: text('worldmap.node.s16.enemies'), levelId: 18,
    col: 0, row: 17,
    unlockCondition: { type: 'complete', nodeId: 's15' },
    repeatable: false,
  },
];

export const WORLD_NODES: WorldNode[] = [
  {
    id: 's1', type: 'story', name: text('worldmap.node.s1.name'),
    enemies: text('worldmap.node.s1.enemies'), levelId: 1,
    col: 0, row: 0,
    unlockCondition: { type: 'always' },
    repeatable: false,
  },
  {
    id: 's2', type: 'story', name: text('worldmap.node.s2.name'),
    enemies: text('worldmap.node.s2.enemies'), levelId: 2,
    col: 0, row: 1,
    unlockCondition: { type: 'complete', nodeId: 's1' },
    repeatable: false,
  },
  {
    id: 'side1', type: 'side', name: text('worldmap.node.side1.name'),
    enemies: text('worldmap.node.side1.enemies'), levelId: 2,
    col: 1, row: 1,
    unlockCondition: { type: 'complete', nodeId: 's2' },
    repeatable: false,
  },
  {
    id: 's3', type: 'story', name: text('worldmap.node.s3.name'),
    enemies: text('worldmap.node.s3.enemies'), levelId: 3,
    col: 0, row: 2,
    unlockCondition: { type: 'complete', nodeId: 's2' },
    repeatable: false,
  },
  {
    id: 'farm1', type: 'farm', name: text('worldmap.node.farm1.name'),
    enemies: text('worldmap.node.farm1.enemies'), levelId: 3,
    col: 1, row: 2,
    unlockCondition: { type: 'complete', nodeId: 's3' },
    repeatable: true,
  },
  {
    id: 's4', type: 'story', name: text('worldmap.node.s4.name'),
    enemies: text('worldmap.node.s4.enemies'), levelId: 4,
    col: 0, row: 3,
    unlockCondition: { type: 'complete', nodeId: 's3' },
    repeatable: false,
  },
  {
    id: 's4b', type: 'story', name: text('worldmap.node.s4b.name'),
    enemies: text('worldmap.node.s4b.enemies'), levelId: 5,
    col: 0, row: 4,
    unlockCondition: { type: 'complete', nodeId: 's4' },
    repeatable: false,
  },
  {
    id: 'boss1', type: 'boss', name: text('worldmap.node.boss1.name'),
    enemies: text('worldmap.node.boss1.enemies'), levelId: 6,
    col: 0, row: 5,
    unlockCondition: { type: 'complete', nodeId: 's4b' },
    repeatable: false,
  },
  {
    id: 's5', type: 'story', name: text('worldmap.node.s5.name'),
    enemies: text('worldmap.node.s5.enemies'), levelId: 7,
    col: 0, row: 6,
    unlockCondition: { type: 'complete', nodeId: 'boss1' },
    repeatable: false,
  },
  {
    id: 'side2', type: 'side', name: text('worldmap.node.side2.name'),
    enemies: text('worldmap.node.side2.enemies'), levelId: 7,
    col: 1, row: 6,
    unlockCondition: { type: 'complete', nodeId: 's5' },
    repeatable: false,
    route: {
      lessonTag: 'focus-support-before-sustain',
      comebackTargetNodeIds: ['s6'],
      rewardLink: {
        type: 'item',
        id: 'hunter_bow',
        label: text('worldmap.rewardLink.hunterBow'),
      },
    },
  },
  {
    id: 's6', type: 'story', name: text('worldmap.node.s6.name'),
    enemies: text('worldmap.node.s6.enemies'), levelId: 8,
    col: 0, row: 7,
    unlockCondition: { type: 'complete', nodeId: 's5' },
    repeatable: false,
  },
  {
    id: 'side3', type: 'side', name: text('worldmap.node.side3.name'),
    enemies: text('worldmap.node.side3.enemies'), levelId: 9,
    col: 1, row: 7,
    unlockCondition: { type: 'complete', nodeId: 's6' },
    repeatable: false,
    route: {
      lessonTag: 'burst-through-shield-window',
      comebackTargetNodeIds: ['s7'],
      rewardLink: {
        type: 'item',
        id: 'pathfinder_bow',
        label: text('worldmap.rewardLink.pathfinderBow'),
      },
    },
  },
  {
    id: 's7', type: 'story', name: text('worldmap.node.s7.name'),
    enemies: text('worldmap.node.s7.enemies'), levelId: 9,
    col: 0, row: 8,
    unlockCondition: { type: 'complete', nodeId: 's6' },
    repeatable: false,
  },
  {
    id: 's8', type: 'boss', name: text('worldmap.node.s8.name'),
    enemies: text('worldmap.node.s8.enemies'), levelId: 10,
    col: 0, row: 9,
    unlockCondition: { type: 'complete', nodeId: 's7' },
    repeatable: false,
  },
  {
    id: 's9', type: 'story', name: text('worldmap.node.s9.name'),
    enemies: text('worldmap.node.s9.enemies'), levelId: 11,
    col: 0, row: 10,
    unlockCondition: { type: 'complete', nodeId: 's8' },
    repeatable: false,
  },
  {
    id: 's10', type: 'story', name: text('worldmap.node.s10.name'),
    enemies: text('worldmap.node.s10.enemies'), levelId: 12,
    col: 0, row: 11,
    unlockCondition: { type: 'complete', nodeId: 's9' },
    repeatable: false,
  },
  {
    id: 's11', type: 'story', name: text('worldmap.node.s11.name'),
    enemies: text('worldmap.node.s11.enemies'), levelId: 13,
    col: 0, row: 12,
    unlockCondition: { type: 'complete', nodeId: 's10' },
    repeatable: false,
  },
  {
    id: 's12', type: 'boss', name: text('worldmap.node.s12.name'),
    enemies: text('worldmap.node.s12.enemies'), levelId: 14,
    col: 0, row: 13,
    unlockCondition: { type: 'complete', nodeId: 's11' },
    repeatable: false,
  },
  ...(is3D ? HERO_TRIALS.map((trial): WorldNode => ({
    id: trial.id, type: 'side', name: trial.title, enemies: trial.enemies,
    levelId: trial.levelId, soloCharId: trial.soloCharId,
    col: 1, row: trial.row, repeatable: false,
    unlockCondition: { type: 'complete', nodeId: trial.after },
  })) : []),
  ...(is3D ? STORM_NODES : []),
];

export function chapterOf(node: WorldNode): Chapter {
  if (node.row >= 14) return 4;
  if (node.row >= 10) return 3;
  return node.row >= 6 ? 2 : 1;
}

export function getWorldNodeById(id: string): WorldNode | undefined {
  return WORLD_NODES.find(node => node.id === id);
}

export function getComebackRoutesForTarget(nodeId: string): WorldNode[] {
  return WORLD_NODES.filter(node => node.route?.comebackTargetNodeIds.includes(nodeId));
}

export function isMainPathNode(node: WorldNode): boolean {
  return node.col === 0 && (node.type === 'story' || node.type === 'boss');
}
