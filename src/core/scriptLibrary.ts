import { CharacterScript, CharacterScriptInput, cloneCharacterScript, normalizeCharacterScript } from './scriptEngine';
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

const STORAGE_KEY = SCRIPT_LIBRARY_STORAGE_KEY;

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
