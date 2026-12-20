import { describe, expect, it } from 'vitest';
import {
  ANALYTICS_ANON_ID_STORAGE_KEY,
  ANALYTICS_NO_TRACK_STORAGE_KEY,
  ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
  CLOCK_STORAGE_KEY,
  ENDLESS_RECORDS_STORAGE_KEY,
  PLAYER_SETTINGS_STORAGE_KEY,
  ROSTER_STORAGE_KEY,
  SCRIPT_LIBRARY_STORAGE_KEY,
  STORAGE_REGISTRY,
  TOOLTIP_SEEN_STORAGE_PATTERN,
  TOOLTIP_SEEN_STORAGE_PREFIX,
  WORLD_MAP_STORAGE_KEY,
  getStorageRegistryEntry,
  type StorageEntryKind,
  type StorageEntryScope,
  type StorageEntryVersion,
  type StorageRegistryEntry,
} from '../core/storageRegistry';

const expectedExactKeys = [
  ROSTER_STORAGE_KEY,
  WORLD_MAP_STORAGE_KEY,
  SCRIPT_LIBRARY_STORAGE_KEY,
  PLAYER_SETTINGS_STORAGE_KEY,
  ENDLESS_RECORDS_STORAGE_KEY,
  CLOCK_STORAGE_KEY,
  ANALYTICS_ANON_ID_STORAGE_KEY,
  ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
  ANALYTICS_NO_TRACK_STORAGE_KEY,
];

const expectedOwnersByKey = new Map([
  [ROSTER_STORAGE_KEY, 'Progression / Profile'],
  [WORLD_MAP_STORAGE_KEY, 'Content/World progression boundary'],
  [SCRIPT_LIBRARY_STORAGE_KEY, 'Automation'],
  [PLAYER_SETTINGS_STORAGE_KEY, 'Presentation settings'],
  [CLOCK_STORAGE_KEY, '3D world time'],
  [ENDLESS_RECORDS_STORAGE_KEY, 'Endless mode records'],
  [ANALYTICS_ANON_ID_STORAGE_KEY, 'Analytics'],
  [ANALYTICS_TRACK_BUFFER_STORAGE_KEY, 'Analytics'],
  [ANALYTICS_NO_TRACK_STORAGE_KEY, 'Analytics test mode'],
  [TOOLTIP_SEEN_STORAGE_PATTERN, 'Tutorial/Tooltip state'],
]);

function requireEntry(key: string): StorageRegistryEntry {
  const entry = getStorageRegistryEntry(key);
  expect(entry).not.toBeNull();
  return entry!;
}

describe('storageRegistry', () => {
  it('registers every production exact localStorage key once', () => {
    const exactEntries = STORAGE_REGISTRY.filter(entry => entry.kind === 'exact');
    const exactKeys = exactEntries.map(entry => entry.key);

    expect(exactKeys.sort()).toEqual([...expectedExactKeys].sort());
    expect(new Set(exactKeys).size).toBe(exactKeys.length);
  });

  it('registers tooltip seen-state as a prefix pattern', () => {
    const prefixEntries = STORAGE_REGISTRY.filter(entry => entry.kind === 'prefix');

    expect(prefixEntries).toHaveLength(1);
    expect(prefixEntries[0]).toMatchObject({
      key: TOOLTIP_SEEN_STORAGE_PATTERN,
      prefix: TOOLTIP_SEEN_STORAGE_PREFIX,
      ownerDomain: 'Tutorial/Tooltip state',
      version: 'prefix pattern',
      scope: 'tutorial',
    });
    expect(getStorageRegistryEntry('tip_seen_first_battle')?.key).toBe(TOOLTIP_SEEN_STORAGE_PATTERN);
  });

  it('stores owner/version/reset/migration/scope metadata for every entry', () => {
    for (const entry of STORAGE_REGISTRY) {
      const kind: StorageEntryKind = entry.kind;
      const version: StorageEntryVersion = entry.version;
      const scope: StorageEntryScope = entry.scope;

      expect(kind).toMatch(/^(exact|prefix)$/);
      expect(version.length).toBeGreaterThan(0);
      expect(scope.length).toBeGreaterThan(0);
      expect(entry.ownerDomain).toBe(expectedOwnersByKey.get(entry.key));
      expect(entry.resetPolicy.length).toBeGreaterThan(0);
      expect(entry.migrationPolicy.length).toBeGreaterThan(0);
    }
  });

  it('does not register stale pre-worldMap test literals as production keys', () => {
    const staleWorldKey = ['automate', 'rpg', 'world', 'v1'].join('_');
    expect(getStorageRegistryEntry(staleWorldKey)).toBeNull();
  });

  it('keeps analytics keys outside profile reset policy', () => {
    expect(requireEntry(ANALYTICS_ANON_ID_STORAGE_KEY).resetPolicy).toContain('New Game keeps');
    expect(requireEntry(ANALYTICS_TRACK_BUFFER_STORAGE_KEY).resetPolicy).toContain('New Game keeps');
    expect(requireEntry(ANALYTICS_NO_TRACK_STORAGE_KEY).resetPolicy).toContain('does not clear');
  });
});
