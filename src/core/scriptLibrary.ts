import {
  CharacterScript,
  CharacterScriptInput,
  cloneCharacterScript,
  isPriorityScript,
  normalizeCharacterScript,
} from './scriptEngine';
import { SCRIPT_LIBRARY_STORAGE_KEY } from './storageRegistry';

interface ScriptPreset {
  id: string;
  name: string;
  script: CharacterScript;
}

interface CharacterScriptLibrary {
  active: string;
  presets: ScriptPreset[];
}

type ScriptLibraryData = Record<string, CharacterScriptLibrary>;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface CharacterScriptTelemetrySnapshot {
  charId: string;
  activePresetHash: string;
  scriptHash: string;
  version: CharacterScript['version'];
  ruleCount: number;
  enabledRuleCount: number;
  targetPriorityCount: number;
  enabledTargetPriorityCount: number;
  conditionFeatureCounts: Record<string, number>;
  actionFeatureCounts: Record<string, number>;
}

export interface ScriptTelemetrySnapshot {
  characters: CharacterScriptTelemetrySnapshot[];
}

const STORAGE_KEY = SCRIPT_LIBRARY_STORAGE_KEY;

function stableHash(value: unknown): string {
  const input = typeof value === 'string' ? value : JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function incrementCount(counts: Record<string, number>, key: string) {
  counts[key] = (counts[key] ?? 0) + 1;
}

function getRules(script: CharacterScript) {
  return script.rules;
}

function buildRedactedScriptSignature(script: CharacterScript) {
  const rules = getRules(script).map(rule => ({
    enabled: rule.enabled,
    conditions: [rule.condition, ...(rule.conditions ?? [])].map(condition => ({
      subject: condition.subject,
      predicate: condition.predicate,
      paramType: condition.param?.type ?? 'none',
    })),
    action: {
      type: rule.action.type,
      paramType: rule.action.param?.type ?? 'none',
    },
  }));
  const targetPriorities = isPriorityScript(script)
    ? script.targetPriorities.map(priority => ({
      enabled: priority.enabled,
      selectorType: priority.selector.type,
    }))
    : [];

  return {
    version: script.version,
    targetPriorities,
    rules,
  };
}

function buildCharacterScriptTelemetrySnapshot(
  charId: string,
  activePresetId: string,
  script: CharacterScript,
): CharacterScriptTelemetrySnapshot {
  const rules = getRules(script);
  const targetPriorities = isPriorityScript(script) ? script.targetPriorities : [];
  const conditionFeatureCounts: Record<string, number> = {};
  const actionFeatureCounts: Record<string, number> = {};

  for (const rule of rules) {
    for (const condition of [rule.condition, ...(rule.conditions ?? [])]) {
      incrementCount(
        conditionFeatureCounts,
        `${condition.subject}.${condition.predicate}.${condition.param?.type ?? 'none'}`,
      );
    }
    incrementCount(
      actionFeatureCounts,
      `${rule.action.type}.${rule.action.param?.type ?? 'none'}`,
    );
  }

  return {
    charId,
    activePresetHash: stableHash(activePresetId),
    scriptHash: stableHash(buildRedactedScriptSignature(script)),
    version: script.version,
    ruleCount: rules.length,
    enabledRuleCount: rules.filter(rule => rule.enabled).length,
    targetPriorityCount: targetPriorities.length,
    enabledTargetPriorityCount: targetPriorities.filter(priority => priority.enabled).length,
    conditionFeatureCounts,
    actionFeatureCounts,
  };
}

export class ScriptLibrary {
  private data: ScriptLibraryData = {};

  constructor(private storage?: StorageLike) {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, CharacterScriptLibrary>;
      this.data = Object.fromEntries(Object.entries(parsed).map(([charId, library]) => [
        charId,
        {
          ...library,
          presets: library.presets.map((preset) => ({
            ...preset,
            script: normalizeCharacterScript((preset as ScriptPreset & { rules?: CharacterScriptInput }).script ?? (preset as { rules?: CharacterScriptInput }).rules ?? []),
          })),
        },
      ]));
    } catch {
      this.data = {};
    }
  }

  ensureCharacter(charId: string, script: CharacterScriptInput) {
    if (this.data[charId]) return;
    this.data[charId] = {
      active: 'default',
      presets: [{ id: 'default', name: 'Основной', script: normalizeCharacterScript(script) }],
    };
    this.save();
  }

  getCharacter(charId: string): CharacterScriptLibrary | null {
    return this.data[charId] ?? null;
  }

  getActiveRules(charId: string): CharacterScript {
    const library = this.data[charId];
    const preset = library?.presets.find(item => item.id === library.active);
    return cloneCharacterScript(preset?.script ?? normalizeCharacterScript([]));
  }

  getScriptTelemetrySnapshot(charIds: readonly string[]): ScriptTelemetrySnapshot {
    return {
      characters: charIds.map(charId => {
        const library = this.data[charId];
        const activePresetId = library?.active ?? 'missing';
        const preset = library?.presets.find(item => item.id === activePresetId);
        const script = cloneCharacterScript(preset?.script ?? normalizeCharacterScript([]));
        return buildCharacterScriptTelemetrySnapshot(charId, activePresetId, script);
      }),
    };
  }

  updateActiveRules(charId: string, script: CharacterScriptInput) {
    const library = this.data[charId];
    if (!library) {
      this.ensureCharacter(charId, script);
      return;
    }
    const preset = library?.presets.find(item => item.id === library.active);
    if (!preset) return;
    preset.script = normalizeCharacterScript(script);
    this.save();
  }

  setActive(charId: string, presetId: string): boolean {
    const library = this.data[charId];
    if (!library?.presets.some(item => item.id === presetId)) return false;
    library.active = presetId;
    this.save();
    return true;
  }

  duplicateActive(charId: string, name?: string): ScriptPreset | null {
    const library = this.data[charId];
    if (!library || library.presets.length >= 5) return null;
    const active = library.presets.find(item => item.id === library.active);
    if (!active) return null;
    const preset: ScriptPreset = {
      id: `preset_${Date.now()}_${library.presets.length}`,
      name: name?.trim() || `Пресет ${library.presets.length + 1}`,
      script: cloneCharacterScript(active.script),
    };
    library.presets.push(preset);
    library.active = preset.id;
    this.save();
    return preset;
  }

  reset() {
    this.data = {};
    if (typeof this.storage?.removeItem === 'function') {
      this.storage.removeItem(STORAGE_KEY);
      return;
    }
    this.save();
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
  }
}

export const scriptLibrary = new ScriptLibrary(typeof localStorage === 'undefined' ? undefined : localStorage);
