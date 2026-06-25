import { WORLD_MAP_STORAGE_KEY } from './storageRegistry';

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
  side:  'Необязательный квест',
  boss:  'Босс',
  farm:  'Тренировка',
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
    enemies: 'Лекарь + Громила ×2', levelId: 3,
    col: 0, row: 2,
    unlockCondition: { type: 'complete', nodeId: 's2' },
    repeatable: false,
  },
  {
    id: 'farm1', type: 'farm', name: 'Арена',
    enemies: 'Лекарь + Громила ×2', levelId: 3,
    col: 1, row: 2,
    unlockCondition: { type: 'complete', nodeId: 's3' },
    repeatable: true,
  },
  {
    id: 's4', type: 'story', name: 'Два лекаря',
    enemies: 'Лекарь ×2 + Громила ×2', levelId: 4,
    col: 0, row: 3,
    unlockCondition: { type: 'complete', nodeId: 's3' },
    repeatable: false,
  },
  {
    id: 's4b', type: 'story', name: 'Страж у ворот',
    enemies: 'Громила + Страж + Лекарь', levelId: 5,
    col: 0, row: 4,
    unlockCondition: { type: 'complete', nodeId: 's4' },
    repeatable: false,
  },
  {
    id: 'boss1', type: 'boss', name: 'Командир крепости',
    enemies: 'Громила ×2 + Колдун + Лекарь ×2', levelId: 6,
    col: 0, row: 5,
    unlockCondition: { type: 'complete', nodeId: 's4b' },
    repeatable: false,
  },
  {
    id: 's5', type: 'story', name: 'Трясины шамана',
    enemies: '2 Болотника + Шаман', levelId: 7,
    col: 0, row: 6,
    unlockCondition: { type: 'complete', nodeId: 'boss1' },
    repeatable: false,
  },
  {
    id: 'side2', type: 'side', name: 'Затонувший алтарь',
    enemies: '2 Болотника + Шаман', levelId: 7,
    col: 1, row: 6,
    unlockCondition: { type: 'complete', nodeId: 's5' },
    repeatable: false,
  },
  {
    id: 's6', type: 'story', name: 'Пещера эха',
    enemies: 'Камнеспин + Призыватель', levelId: 8,
    col: 0, row: 7,
    unlockCondition: { type: 'complete', nodeId: 's5' },
    repeatable: false,
  },
  {
    id: 's7', type: 'story', name: 'Вулканический пролом',
    enemies: 'Бронебойщик + Щитовик', levelId: 9,
    col: 0, row: 8,
    unlockCondition: { type: 'complete', nodeId: 's6' },
    repeatable: false,
  },
  {
    id: 's8', type: 'boss', name: 'Маршал бездны',
    enemies: 'Пламенный вестник + Маршал бездны', levelId: 10,
    col: 0, row: 9,
    unlockCondition: { type: 'complete', nodeId: 's7' },
    repeatable: false,
  },
  {
    id: 'endless1', type: 'farm', name: 'Натиск',
    enemies: 'Бесконечные волны знакомых врагов', levelId: 999,
    col: 1, row: 9,
    unlockCondition: { type: 'complete', nodeId: 's8' },
    repeatable: true,
  },
];

interface WorldMapSaveData {
  nodes: Record<string, NodeState>;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const WORLDMAP_STORAGE_KEY = WORLD_MAP_STORAGE_KEY;

export class WorldMapManager {
  private nodeStates = new Map<string, NodeState>();

  constructor(private storage?: StorageLike) {
    this.reset(true);
    this.load();
  }

  get currentChapter(): 1 | 2 {
    const chapter2Unlocked = ['s5', 'side2', 's6', 's7', 's8', 'endless1'].some(nodeId => {
      const state = this.nodeStates.get(nodeId);
      return state === 'available' || state === 'completed' || state === 'failed';
    });
    return chapter2Unlocked ? 2 : 1;
  }

  reset(skipSave = false) {
    this.nodeStates.clear();
    for (const node of WORLD_NODES) {
      this.nodeStates.set(
        node.id,
        node.unlockCondition.type === 'always' ? 'available' : 'locked',
      );
    }
    if (!skipSave) this.save();
  }

  clearStorage() {
    this.storage?.removeItem(WORLDMAP_STORAGE_KEY);
  }

  getNodes(): WorldNode[] { return WORLD_NODES; }

  getNodeById(id: string): WorldNode | undefined {
    return WORLD_NODES.find(n => n.id === id);
  }

  getSuggestedMainPathNode(completedNodeId?: string): WorldNode | null {
    return WORLD_NODES.find((node) =>
      node.col === 0 &&
      (node.type === 'story' || node.type === 'boss') &&
      this.getProjectedState(node, completedNodeId) === 'available'
    ) ?? null;
  }

  getState(nodeId: string): NodeState {
    return this.nodeStates.get(nodeId) ?? 'locked';
  }

  markCompleted(nodeId: string) {
    const node = this.getNodeById(nodeId);
    this.nodeStates.set(nodeId, node?.repeatable ? 'available' : 'completed');
    this._unlockChildren(nodeId);
    this.save();
  }

  markFailed(nodeId: string) {
    const node = this.getNodeById(nodeId);
    const state = this.nodeStates.get(nodeId);
    if (state === 'completed') return;
    if (node?.repeatable && state === 'available') return;
    this.nodeStates.set(nodeId, 'failed');
    this.save();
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

  private getProjectedState(node: WorldNode, completedNodeId?: string): NodeState {
    const current = this.getState(node.id);
    if (!completedNodeId) return current;
    if (node.id === completedNodeId) return node.repeatable ? 'available' : 'completed';
    if (
      current === 'locked' &&
      node.unlockCondition.type === 'complete' &&
      node.unlockCondition.nodeId === completedNodeId
    ) {
      return 'available';
    }
    return current;
  }

  private load() {
    const raw = this.storage?.getItem(WORLDMAP_STORAGE_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as Partial<WorldMapSaveData>;
      if (!parsed.nodes || typeof parsed.nodes !== 'object') return;

      const validStates = new Set<NodeState>(['locked', 'available', 'completed', 'failed']);
      for (const node of WORLD_NODES) {
        const savedState = parsed.nodes[node.id];
        if (savedState && validStates.has(savedState)) {
          this.nodeStates.set(node.id, savedState);
        }
      }
      for (const [nodeId, state] of this.nodeStates.entries()) {
        if (state === 'completed') this._unlockChildren(nodeId);
      }
    } catch {
      // Битая запись — сбрасываем хранилище, чтобы следующий reload не попал в ту же ловушку
      this.clearStorage();
      this.reset(true);
    }
  }

  private save() {
    const nodes: Record<string, NodeState> = {};
    for (const [nodeId, state] of this.nodeStates.entries()) {
      nodes[nodeId] = state;
    }
    this.storage?.setItem(WORLDMAP_STORAGE_KEY, JSON.stringify({ nodes } satisfies WorldMapSaveData));
  }
}

export const worldMap = new WorldMapManager(
  typeof localStorage === 'undefined' ? undefined : localStorage,
);
