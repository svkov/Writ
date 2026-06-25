import type { BiomeId } from '../render/battleBackground';
import { ENDLESS_RECORDS_STORAGE_KEY } from './storageRegistry';

export type EndlessArchetypeId =
  | 'thug'
  | 'enemy_healer'
  | 'guard'
  | 'swamp_shaman'
  | 'cave_summoner'
  | 'shield_bearer'
  | 'armor_breaker'
  | 'chapter2_boss';

interface EndlessWavePlan {
  wave: number;
  biome: BiomeId;
  archetypes: EndlessArchetypeId[];
  difficultyMultiplier: number;
  pauseSec: number;
}

interface EndlessPartyRecord {
  key: string;
  label: string;
  bestWave: number;
}

interface EndlessRecords {
  personalBestWave: number;
  byParty: EndlessPartyRecord[];
}

interface EndlessRunRecordResult {
  personalBestWave: number;
  partyBestWave: number;
  isNewPersonalBest: boolean;
  isNewPartyBest: boolean;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const STORAGE_KEY = ENDLESS_RECORDS_STORAGE_KEY;
const BIOME_SEQUENCE: BiomeId[] = ['meadow', 'dark_forest', 'ruins', 'fortress', 'swamp', 'cave', 'volcano'];

function sortPartyIds(charIds: string[]): string[] {
  return [...charIds].sort((left, right) => left.localeCompare(right));
}

export function buildPartyRecordKey(charIds: string[]): string {
  return sortPartyIds(charIds).join('+');
}

export class EndlessModeManager {
  constructor(private storage?: StorageLike) {}

  getWavePlan(wave: number): EndlessWavePlan {
    const safeWave = Math.max(1, Math.floor(wave));
    const milestone = Math.floor((safeWave - 1) / 5);
    const difficultyMultiplier = Number((1 + milestone * 0.1 + (safeWave - 1) * 0.035).toFixed(3));
    const archetypes = this.getArchetypesForWave(safeWave);
    const biome = BIOME_SEQUENCE[(safeWave - 1) % BIOME_SEQUENCE.length];

    return {
      wave: safeWave,
      biome,
      archetypes,
      difficultyMultiplier,
      pauseSec: 5,
    };
  }

  getRecords(): EndlessRecords {
    return this.load();
  }

  getPersonalBestWave(): number {
    return this.load().personalBestWave;
  }

  getPartyBestWave(charIds: string[]): number {
    const key = buildPartyRecordKey(charIds);
    const record = this.load().byParty.find(candidate => candidate.key === key);
    return record?.bestWave ?? 0;
  }

  reset() {
    if (typeof this.storage?.removeItem === 'function') {
      this.storage.removeItem(STORAGE_KEY);
      return;
    }
    this.save({ personalBestWave: 0, byParty: [] });
  }

  recordRun(charIds: string[], partyLabel: string, clearedWaves: number): EndlessRunRecordResult {
    const normalizedWave = Math.max(0, Math.floor(clearedWaves));
    const records = this.load();
    const key = buildPartyRecordKey(charIds);
    const existing = records.byParty.find(candidate => candidate.key === key);
    const previousPersonalBest = records.personalBestWave;
    const previousPartyBest = existing?.bestWave ?? 0;

    if (normalizedWave > previousPersonalBest) {
      records.personalBestWave = normalizedWave;
    }

    if (existing) {
      existing.bestWave = Math.max(existing.bestWave, normalizedWave);
      existing.label = partyLabel;
    } else {
      records.byParty.push({
        key,
        label: partyLabel,
        bestWave: normalizedWave,
      });
    }

    records.byParty.sort((left, right) => {
      if (right.bestWave !== left.bestWave) return right.bestWave - left.bestWave;
      return left.label.localeCompare(right.label);
    });

    this.save(records);

    const updatedPartyBest = records.byParty.find(candidate => candidate.key === key)?.bestWave ?? normalizedWave;
    return {
      personalBestWave: records.personalBestWave,
      partyBestWave: updatedPartyBest,
      isNewPersonalBest: records.personalBestWave > previousPersonalBest,
      isNewPartyBest: updatedPartyBest > previousPartyBest,
    };
  }

  private getArchetypesForWave(wave: number): EndlessArchetypeId[] {
    if (wave % 15 === 0) return ['chapter2_boss', 'guard'];
    if (wave % 10 === 0) return ['chapter2_boss'];
    if (wave % 8 === 0) return ['shield_bearer', 'armor_breaker', 'enemy_healer'];
    if (wave % 6 === 0) return ['cave_summoner', 'thug', 'enemy_healer'];
    if (wave % 5 === 0) return ['swamp_shaman', 'thug'];
    if (wave >= 12) return ['guard', 'cave_summoner', 'shield_bearer', 'armor_breaker'];
    if (wave >= 9) return ['guard', 'swamp_shaman', 'enemy_healer'];
    if (wave >= 7) return ['shield_bearer', 'armor_breaker', 'thug'];
    if (wave >= 5) return ['swamp_shaman', 'thug'];
    if (wave >= 3) return ['thug', 'thug'];
    return ['thug'];
  }

  private load(): EndlessRecords {
    const empty: EndlessRecords = { personalBestWave: 0, byParty: [] };
    const raw = this.storage?.getItem(STORAGE_KEY);
    if (!raw) return empty;

    try {
      const parsed = JSON.parse(raw) as Partial<EndlessRecords>;
      const personalBestWave = typeof parsed.personalBestWave === 'number' ? parsed.personalBestWave : 0;
      const byParty = Array.isArray(parsed.byParty)
        ? parsed.byParty
          .filter((candidate): candidate is EndlessPartyRecord =>
            !!candidate &&
            typeof candidate.key === 'string' &&
            typeof candidate.label === 'string' &&
            typeof candidate.bestWave === 'number',
          )
          .map(candidate => ({
            key: candidate.key,
            label: candidate.label,
            bestWave: Math.max(0, Math.floor(candidate.bestWave)),
          }))
        : [];
      return { personalBestWave, byParty };
    } catch {
      return empty;
    }
  }

  private save(records: EndlessRecords) {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(records));
  }
}

export const endlessModeManager = new EndlessModeManager(typeof localStorage === 'undefined' ? undefined : localStorage);
