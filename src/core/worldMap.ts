export type NodeType = 'story' | 'side' | 'boss' | 'farm';
export type NodeState = 'locked' | 'available' | 'completed' | 'failed';
export type UnlockCondition =
  | { type: 'complete'; nodeId: string }
  | { type: 'always' };

export interface WorldNode {
  id: string;
  type: NodeType;
  name: string;
  enemies: string;
  levelId: number;
  col: number;   // 0 = главный путь, 1 = ветка
  row: number;   // ряд в графе
  unlockCondition: UnlockCondition;
  repeatable: boolean;
}

export const NODE_ICONS: Record<NodeType, string> = {
  story: '⚔️',
  side:  '📜',
  boss:  '💀',
  farm:  '🔄',
};

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  story: 'Сюжет',
  side:  'Квест',
  boss:  'Босс',
  farm:  'Ферма',
};

const WORLD_NODES: WorldNode[] = [
  {
    id: 's1', type: 'story', name: 'Дорога разбойников',
    enemies: '1 Громила', levelId: 1,
    col: 0, row: 0,
    unlockCondition: { type: 'always' },
    repeatable: false,
  },
  {
    id: 's2', type: 'story', name: 'Лагерь с лекарем',
    enemies: 'Громила + Лекарь', levelId: 2,
    col: 0, row: 1,
    unlockCondition: { type: 'complete', nodeId: 's1' },
    repeatable: false,
  },
  {
    id: 'side1', type: 'side', name: 'Тайник в лесу',
    enemies: 'Громила + Лекарь', levelId: 2,
    col: 1, row: 1,
    unlockCondition: { type: 'complete', nodeId: 's2' },
    repeatable: false,
  },
  {
    id: 's3', type: 'story', name: 'Логово громил',
    enemies: '2 Громилы + Лекарь', levelId: 3,
    col: 0, row: 2,
    unlockCondition: { type: 'complete', nodeId: 's2' },
    repeatable: false,
  },
  {
    id: 'farm1', type: 'farm', name: 'Арена',
    enemies: '2 Громилы + Лекарь', levelId: 3,
    col: 1, row: 2,
    unlockCondition: { type: 'complete', nodeId: 's3' },
    repeatable: true,
  },
  {
    id: 's4', type: 'story', name: 'Крепость',
    enemies: '3 Громилы + 2 Лекаря', levelId: 4,
    col: 0, row: 3,
    unlockCondition: { type: 'complete', nodeId: 's3' },
    repeatable: false,
  },
  {
    id: 'boss1', type: 'boss', name: 'Командир крепости',
    enemies: '3 Громилы + 2 Лекаря', levelId: 4,
    col: 0, row: 4,
    unlockCondition: { type: 'complete', nodeId: 's4' },
    repeatable: false,
  },
  {
    id: 's5', type: 'story', name: 'Трясины шамана',
    enemies: '2 Болотника + Шаман', levelId: 5,
    col: 0, row: 5,
    unlockCondition: { type: 'complete', nodeId: 'boss1' },
    repeatable: false,
  },
  {
    id: 'side2', type: 'side', name: 'Затонувший алтарь',
    enemies: '2 Болотника + Шаман', levelId: 5,
    col: 1, row: 5,
    unlockCondition: { type: 'complete', nodeId: 's5' },
    repeatable: false,
  },
  {
    id: 's6', type: 'story', name: 'Пещера эха',
    enemies: 'Камнеспин + Призыватель', levelId: 6,
    col: 0, row: 6,
    unlockCondition: { type: 'complete', nodeId: 's5' },
    repeatable: false,
  },
  {
    id: 's7', type: 'story', name: 'Вулканический пролом',
    enemies: 'Бронебойщик + Щитовик', levelId: 7,
    col: 0, row: 7,
    unlockCondition: { type: 'complete', nodeId: 's6' },
    repeatable: false,
  },
  {
    id: 's8', type: 'boss', name: 'Маршал бездны',
    enemies: 'Пламенный вестник + Маршал бездны', levelId: 8,
    col: 0, row: 8,
    unlockCondition: { type: 'complete', nodeId: 's7' },
    repeatable: false,
  },
  {
    id: 'endless1', type: 'farm', name: 'Натиск',
    enemies: 'Бесконечные волны знакомых врагов', levelId: 999,
    col: 1, row: 8,
    unlockCondition: { type: 'complete', nodeId: 's8' },
    repeatable: true,
  },
];

class WorldMapManager {
  private nodeStates = new Map<string, NodeState>();

  constructor() {
    this.reset();
  }

  get currentChapter(): 1 | 2 {
    const chapter2Unlocked = ['s5', 'side2', 's6', 's7', 's8', 'endless1'].some(nodeId => {
      const state = this.nodeStates.get(nodeId);
      return state === 'available' || state === 'completed' || state === 'failed';
    });
    return chapter2Unlocked ? 2 : 1;
  }

  reset() {
    this.nodeStates.clear();
    for (const node of WORLD_NODES) {
      this.nodeStates.set(
        node.id,
        node.unlockCondition.type === 'always' ? 'available' : 'locked',
      );
    }
  }

  getNodes(): WorldNode[] { return WORLD_NODES; }

  getNodeById(id: string): WorldNode | undefined {
    return WORLD_NODES.find(n => n.id === id);
  }

  getState(nodeId: string): NodeState {
    return this.nodeStates.get(nodeId) ?? 'locked';
  }

  markCompleted(nodeId: string) {
    const node = this.getNodeById(nodeId);
    this.nodeStates.set(nodeId, node?.repeatable ? 'available' : 'completed');
    this._unlockChildren(nodeId);
  }

  markFailed(nodeId: string) {
    const node = this.getNodeById(nodeId);
    const state = this.nodeStates.get(nodeId);
    if (state === 'completed') return;
    if (node?.repeatable && state === 'available') return;
    this.nodeStates.set(nodeId, 'failed');
  }

  isLastNode(nodeId: string): boolean {
    return nodeId === 's8';
  }

  private _unlockChildren(completedNodeId: string) {
    for (const node of WORLD_NODES) {
      if (
        node.unlockCondition.type === 'complete' &&
        node.unlockCondition.nodeId === completedNodeId &&
        this.nodeStates.get(node.id) === 'locked'
      ) {
        this.nodeStates.set(node.id, 'available');
      }
    }
  }
}

export const worldMap = new WorldMapManager();
