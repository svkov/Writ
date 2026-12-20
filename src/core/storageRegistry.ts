import { is3D } from '../editionMode';

export type StorageEntryKind = 'exact' | 'prefix';
export type StorageEntryVersion = 'v1' | 'unversioned' | 'prefix pattern';
export type StorageEntryScope = 'profile' | 'presentation' | 'analytics' | 'test-dev' | 'tutorial';

export interface StorageRegistryEntry {
  kind: StorageEntryKind;
  key: string;
  ownerDomain: string;
  version: StorageEntryVersion;
  resetPolicy: string;
  migrationPolicy: string;
  scope: StorageEntryScope;
  prefix?: string;
}

const profilePrefix = is3D ? 'writ3d:' : '';
export const ROSTER_STORAGE_KEY = profilePrefix + 'automate_rpg_roster_v1';
export const WORLD_MAP_STORAGE_KEY = profilePrefix + 'automate_rpg_worldmap_v1';
export const SCRIPT_LIBRARY_STORAGE_KEY = profilePrefix + 'automate_rpg_script_library_v1';
export const PLAYER_SETTINGS_STORAGE_KEY = profilePrefix + 'automate_rpg_player_settings_v1';
export const CLOCK_STORAGE_KEY = 'writ3d:clock_v1';
export const ENDLESS_RECORDS_STORAGE_KEY = profilePrefix + 'automate_rpg_endless_records_v1';
export const ANALYTICS_ANON_ID_STORAGE_KEY = 'automate_rpg_anon_id_v1';
export const ANALYTICS_TRACK_BUFFER_STORAGE_KEY = 'automate_rpg_track_buffer_v1';
export const ANALYTICS_NO_TRACK_STORAGE_KEY = '__noTrack';
export const TOOLTIP_SEEN_STORAGE_PREFIX = profilePrefix + 'tip_seen_';
export const TOOLTIP_SEEN_STORAGE_PATTERN = profilePrefix + 'tip_seen_<id>';

export const STORAGE_REGISTRY = [
  {
    kind: 'exact',
    key: ROSTER_STORAGE_KEY,
    ownerDomain: 'Progression / Profile',
    version: 'v1',
    resetPolicy: 'Profile reset clears by persisting default roster state.',
    migrationPolicy: 'Owner module migrates legacy fields and corrupt-falls back.',
    scope: 'profile',
  },
  {
    kind: 'exact',
    key: WORLD_MAP_STORAGE_KEY,
    ownerDomain: 'Content/World progression boundary',
    version: 'v1',
    resetPolicy: 'Profile reset returns default map and persists current default state.',
    migrationPolicy: 'Owner module migrates known node additions and corrupt-falls back.',
    scope: 'profile',
  },
  {
    kind: 'exact',
    key: SCRIPT_LIBRARY_STORAGE_KEY,
    ownerDomain: 'Automation',
    version: 'v1',
    resetPolicy: 'Profile reset clears saved script library presets.',
    migrationPolicy: 'v1/v2/v3 compatibility stays inside Automation owner module.',
    scope: 'profile',
  },
  {
    kind: 'exact',
    key: PLAYER_SETTINGS_STORAGE_KEY,
    ownerDomain: 'Presentation settings',
    version: 'v1',
    resetPolicy: 'New Game currently resets settings; preserve current behavior.',
    migrationPolicy: 'Owner module validates fields and falls back.',
    scope: 'presentation',
  },
  {
    kind: 'exact',
    key: CLOCK_STORAGE_KEY,
    ownerDomain: '3D world time',
    version: 'v1',
    resetPolicy: 'New Game starts at 09:00.',
    migrationPolicy: 'Missing or invalid times start in the morning.',
    scope: 'profile',
  },
  {
    kind: 'exact',
    key: ENDLESS_RECORDS_STORAGE_KEY,
    ownerDomain: 'Endless mode records',
    version: 'v1',
    resetPolicy: 'Profile reset clears endless records.',
    migrationPolicy: 'Owner module validates fields and falls back.',
    scope: 'profile',
  },
  {
    kind: 'exact',
    key: ANALYTICS_ANON_ID_STORAGE_KEY,
    ownerDomain: 'Analytics',
    version: 'v1',
    resetPolicy: 'Not profile-scoped; New Game keeps this key.',
    migrationPolicy: 'No migration in this slice.',
    scope: 'analytics',
  },
  {
    kind: 'exact',
    key: ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
    ownerDomain: 'Analytics',
    version: 'v1',
    resetPolicy: 'Not profile-scoped; New Game keeps this key.',
    migrationPolicy: 'No migration in this slice.',
    scope: 'analytics',
  },
  {
    kind: 'exact',
    key: ANALYTICS_NO_TRACK_STORAGE_KEY,
    ownerDomain: 'Analytics test mode',
    version: 'unversioned',
    resetPolicy: 'Test/dev flag; production New Game flow does not clear it.',
    migrationPolicy: 'No migration.',
    scope: 'test-dev',
  },
  {
    kind: 'prefix',
    key: TOOLTIP_SEEN_STORAGE_PATTERN,
    prefix: TOOLTIP_SEEN_STORAGE_PREFIX,
    ownerDomain: 'Tutorial/Tooltip state',
    version: 'prefix pattern',
    resetPolicy: 'Current New Game resets seen tips via tooltipSystem.resetSeen().',
    migrationPolicy: 'Prefix cleanup only.',
    scope: 'tutorial',
  },
] as const satisfies readonly StorageRegistryEntry[];

export function getStorageRegistryEntry(key: string): StorageRegistryEntry | null {
  return STORAGE_REGISTRY.find((entry) => {
    if (entry.kind === 'exact') return entry.key === key;
    return typeof entry.prefix === 'string' && key.startsWith(entry.prefix);
  }) ?? null;
}
