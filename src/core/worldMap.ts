import { newNorth, northFightId, resumeNorth, victory, type North } from './north';
import { WORLD_MAP_STORAGE_KEY } from './storageRegistry';
import type { Journey } from './journey';
import {
  NODE_ICONS as CATALOG_NODE_ICONS,
  NODE_TYPE_LABELS as CATALOG_NODE_TYPE_LABELS,
  WORLD_NODES,
  chapterOf,
  getComebackRoutesForTarget,
  getWorldNodeById,
  isMainPathNode,
  type Chapter,
  type NodeState,
  type NodeType,
  type UnlockCondition,
  type WorldNode,
  type WorldRouteMetadata,
  type WorldRouteRewardLink,
} from './worldMapCatalog';

export { WORLD_NODES };
export type { NodeState, NodeType, UnlockCondition, WorldNode, WorldRouteMetadata, WorldRouteRewardLink };
export const NODE_ICONS = CATALOG_NODE_ICONS;
export const NODE_TYPE_LABELS = CATALOG_NODE_TYPE_LABELS;

interface WorldMapSaveData {
  nodes: Record<string, NodeState>;
  journey?: Journey;
  north?: North;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const WORLDMAP_STORAGE_KEY = WORLD_MAP_STORAGE_KEY;

export class WorldMapManager {
  private nodeStates = new Map<string, NodeState>();
  private journey?: Journey;
  north = newNorth();

  saveNorth() { this.save(); }

  getJourney() { return this.journey; }

  saveJourney(journey: Journey) {
    this.journey = journey;
    this.save();
  }

  constructor(private storage?: StorageLike) {
    this.reset(true);
    this.load();
  }

  get currentChapter(): Chapter {
    let chapter: Chapter = 1;
    for (const node of WORLD_NODES) {
      if (this.getState(node.id) !== 'locked' && chapterOf(node) > chapter) chapter = chapterOf(node);
    }
    return chapter;
  }

  reset(skipSave = false) {
    this.journey = undefined;
    this.north = newNorth();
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
    return getWorldNodeById(id);
  }

  getSuggestedMainPathNode(completedNodeId?: string): WorldNode | null {
    // Partial saves can omit an earlier chapter while retaining a later boss victory.
    for (let i = WORLD_NODES.length - 1; i >= 0; i--) {
      const node = WORLD_NODES[i];
      if (isMainPathNode(node) && this.getProjectedState(node, completedNodeId) === 'available') return node;
    }
    return null;
  }

  getComebackCandidatesFor(targetNodeId: string): WorldNode[] {
    return getComebackRoutesForTarget(targetNodeId)
      .filter(node => this.getState(node.id) === 'available');
  }

  getComebackTargetFor(routeNodeId: string): WorldNode | null {
    const route = this.getNodeById(routeNodeId)?.route;
    if (!route) return null;
    const targets = route.comebackTargetNodeIds
      .map(targetId => this.getNodeById(targetId))
      .filter((node): node is WorldNode => Boolean(node));
    return targets.find(node => this.getState(node.id) !== 'locked') ?? null;
  }

  hasComebackMarker(nodeId: string): boolean {
    const node = this.getNodeById(nodeId);
    if (!node?.route) return false;
    return node.route.comebackTargetNodeIds.some((targetId) => {
      const targetState = this.getState(targetId);
      return targetState === 'failed' || targetState === 'available';
    });
  }

  getState(nodeId: string): NodeState {
    return this.nodeStates.get(nodeId) ?? 'locked';
  }

  markCompleted(nodeId: string) {
    if (northFightId(nodeId)) {
      if (victory(this.north, nodeId)) this.save();
      return;
    }
    const node = this.getNodeById(nodeId);
    this.nodeStates.set(nodeId, node?.repeatable ? 'available' : 'completed');
    this._unlockChildren(nodeId);
    this.save();
  }

  markFailed(nodeId: string) {
    if (northFightId(nodeId)) return;
    const node = this.getNodeById(nodeId);
    const state = this.nodeStates.get(nodeId);
    if (state === 'completed') return;
    if (node?.repeatable && state === 'available') return;
    this.nodeStates.set(nodeId, 'failed');
    this.save();
  }

  isLastNode(nodeId: string): boolean {
    const node = this.getNodeById(nodeId);
    return !!node && isMainPathNode(node) && !WORLD_NODES.some(next =>
      isMainPathNode(next) &&
      next.unlockCondition.type === 'complete' &&
      next.unlockCondition.nodeId === nodeId
    );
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
      this.journey = parsed.journey;
      this.north = resumeNorth(parsed.north);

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
    this.storage?.setItem(WORLDMAP_STORAGE_KEY, JSON.stringify({ nodes, journey: this.journey, ...(this.north.flags.length || this.north.active ? { north:this.north } : {}) } satisfies WorldMapSaveData));
  }
}

export const worldMap = new WorldMapManager(
  typeof localStorage === 'undefined' ? undefined : localStorage,
);
