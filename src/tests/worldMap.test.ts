import { describe, expect, it } from 'vitest';
import { WorldMapManager, WORLDMAP_STORAGE_KEY } from '../core/worldMap';
import { WORLD_NODES } from '../core/worldMapCatalog';

// Создаём fresh экземпляр с фейковым хранилищем для каждого теста
function makeStorage(): Map<string, string> {
  return new Map();
}

function makeMap(store?: Map<string, string>) {
  const storage = store ?? makeStorage();
  return new WorldMapManager({
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value); },
    removeItem: (key) => { storage.delete(key); },
  });
}

describe('worldMap chapter 2 progression', () => {
  it('catalog keeps stable graph facts valid', () => {
    const ids = WORLD_NODES.map(node => node.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const node of WORLD_NODES) {
      if (node.unlockCondition.type === 'complete') {
        expect(ids).toContain(node.unlockCondition.nodeId);
      }
      for (const comebackTargetId of node.route?.comebackTargetNodeIds ?? []) {
        expect(ids).toContain(comebackTargetId);
      }
    }

    expect(WORLD_NODES.find(node => node.id === 'side2')?.route).toMatchObject({
      lessonTag: 'focus-support-before-sustain',
      comebackTargetNodeIds: ['s6'],
      rewardLink: { type: 'item', id: 'hunter_bow' },
    });
  });

  it('ведёт Chapter 1 main path через новые L3/L4/L5/L6 без обязательной арены', () => {
    const wm = makeMap();
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s1');

    wm.markCompleted('s1');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s2');

    wm.markCompleted('s2');
    expect(wm.getState('side1')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s3');

    wm.markCompleted('s3');
    expect(wm.getState('farm1')).toBe('available');
    expect(wm.getState('s4')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s4');

    wm.markCompleted('s4');
    expect(wm.getState('s4b')).toBe('available');
    expect(wm.getState('farm1')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s4b');

    wm.markCompleted('s4b');
    expect(wm.getState('boss1')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('boss1');
  });

  it('проецирует следующий main-path узел для post-battle CTA до сохранения результата', () => {
    const wm = makeMap();
    wm.markCompleted('s1');
    wm.markCompleted('s2');
    wm.markCompleted('s3');

    expect(wm.getSuggestedMainPathNode('s4')?.id).toBe('s4b');
    wm.markCompleted('s4');
    expect(wm.getSuggestedMainPathNode('s4b')?.id).toBe('boss1');
  });

  it('открывает узлы главы 2 цепочкой после boss1', () => {
    const wm = makeMap();
    expect(wm.getState('s5')).toBe('locked');

    wm.markCompleted('boss1');
    expect(wm.getState('s5')).toBe('available');

    wm.markCompleted('s5');
    expect(wm.getState('s6')).toBe('available');
    expect(wm.getState('side2')).toBe('available');

    wm.markCompleted('s6');
    expect(wm.getState('s7')).toBe('available');

    wm.markCompleted('s7');
    expect(wm.getState('s8')).toBe('available');
    expect(wm.currentChapter).toBe(2);
  });

  it('ведёт story spine Главы 2 без завершения side2 или повторного farm', () => {
    const wm = makeMap();
    for (const nodeId of ['s1', 's2', 's3', 's4', 's4b', 'boss1', 's5', 's6', 's7']) {
      expect(wm.getSuggestedMainPathNode()?.id).toBe(nodeId);
      wm.markCompleted(nodeId);
    }

    expect(wm.getState('side1')).toBe('available');
    expect(wm.getState('farm1')).toBe('available');
    expect(wm.getState('side2')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s8');
  });

  it('показывает comeback candidate для проваленного main wall и target после side victory', () => {
    const wm = makeMap();
    ['s1', 's2', 's3', 's4', 's4b', 'boss1', 's5'].forEach(nodeId => wm.markCompleted(nodeId));
    wm.markFailed('s6');

    expect(wm.getComebackCandidatesFor('s6').map(node => node.id)).toEqual(['side2']);
    expect(wm.hasComebackMarker('side2')).toBe(true);

    wm.markCompleted('side2');
    expect(wm.getComebackTargetFor('side2')?.id).toBe('s6');
  });

  it('открывает Натиск только после финального узла истории', () => {
    const wm = makeMap();
    expect(wm.getState('endless1')).toBe('locked');

    wm.markCompleted('s8');

    expect(wm.getState('endless1')).toBe('available');
  });
});

describe('worldMap persistence', () => {
  it('сохраняет и восстанавливает состояние узла после reload', () => {
    const store = makeStorage();
    const wm1 = makeMap(store);
    wm1.markCompleted('s1');
    expect(wm1.getState('s1')).toBe('completed');
    expect(wm1.getState('s2')).toBe('available');

    // Симулируем reload — создаём новый экземпляр на том же хранилище
    const wm2 = makeMap(store);
    expect(wm2.getState('s1')).toBe('completed');
    expect(wm2.getState('s2')).toBe('available');
  });

  it('мигрирует старый сейв: completed s4 открывает новый промежуточный s4b', () => {
    const store = makeStorage();
    store.set(WORLDMAP_STORAGE_KEY, JSON.stringify({
      nodes: {
        s1: 'completed',
        s2: 'completed',
        s3: 'completed',
        s4: 'completed',
        boss1: 'locked',
      },
    }));

    const wm = makeMap(store);

    expect(wm.getState('s4b')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s4b');
  });

  it('сохраняет совместимость старого сейва без side2 metadata/state', () => {
    const store = makeStorage();
    store.set(WORLDMAP_STORAGE_KEY, JSON.stringify({
      nodes: {
        s1: 'completed',
        s2: 'completed',
        s3: 'completed',
        s4: 'completed',
        s4b: 'completed',
        boss1: 'completed',
        s5: 'completed',
      },
    }));

    const wm = makeMap(store);

    expect(wm.getState('side2')).toBe('available');
    expect(wm.getState('s6')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s6');
  });

  it('reset() сбрасывает состояние в памяти и персистит дефолт', () => {
    const store = makeStorage();
    const wm = makeMap(store);
    wm.markCompleted('s1');
    wm.reset();

    expect(wm.getState('s1')).toBe('available'); // дефолт для always-узла
    expect(wm.getState('s2')).toBe('locked');

    // После reload дефолт тоже должен быть на месте
    const wm2 = makeMap(store);
    expect(wm2.getState('s1')).toBe('available');
    expect(wm2.getState('s2')).toBe('locked');
  });

  it('clearStorage() заставляет следующий init стартовать с дефолтной картой', () => {
    const store = makeStorage();
    const wm = makeMap(store);
    wm.markCompleted('s1');
    wm.clearStorage();

    const wm2 = makeMap(store);
    expect(wm2.getState('s1')).toBe('available');
    expect(wm2.getState('s2')).toBe('locked');
  });

  it('битая запись в localStorage → дефолтная карта без падения', () => {
    const store = makeStorage();
    store.set(WORLDMAP_STORAGE_KEY, 'not valid json {{{');
    const wm = makeMap(store);
    expect(wm.getState('s1')).toBe('available');
    expect(wm.getState('s2')).toBe('locked');
  });

  it('repeatable-узел (farm) после прохождения остаётся available и переживает reload', () => {
    const store = makeStorage();
    const wm = makeMap(store);
    wm.markCompleted('s1');
    wm.markCompleted('s2');
    wm.markCompleted('s3');
    wm.markCompleted('farm1'); // farm1 repeatable=true

    expect(wm.getState('farm1')).toBe('available');

    const wm2 = makeMap(store);
    expect(wm2.getState('farm1')).toBe('available');
  });

  it('отсутствующая запись (новый профиль) → дефолтная карта', () => {
    const wm = makeMap(); // пустое хранилище
    expect(wm.getState('s1')).toBe('available');
    expect(wm.getState('s2')).toBe('locked');
  });
});
