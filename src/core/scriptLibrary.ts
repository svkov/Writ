import { Rule } from './scriptEngine';

interface ScriptPreset {
  id: string;
  name: string;
  rules: Rule[];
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

const STORAGE_KEY = 'automate_rpg_script_library_v1';

function cloneRules(rules: Rule[]): Rule[] {
  return JSON.parse(JSON.stringify(rules)) as Rule[];
}

export class ScriptLibrary {
  private data: ScriptLibraryData = {};

  constructor(private storage?: StorageLike) {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return;
    try { this.data = JSON.parse(raw) as ScriptLibraryData; } catch { this.data = {}; }
  }

  ensureCharacter(charId: string, rules: Rule[]) {
    if (this.data[charId]) return;
    this.data[charId] = {
      active: 'default',
      presets: [{ id: 'default', name: 'Основной', rules: cloneRules(rules) }],
    };
    this.save();
  }

  getCharacter(charId: string): CharacterScriptLibrary | null {
    return this.data[charId] ?? null;
  }

  getActiveRules(charId: string): Rule[] {
    const library = this.data[charId];
    const preset = library?.presets.find(item => item.id === library.active);
    return cloneRules(preset?.rules ?? []);
  }

  updateActiveRules(charId: string, rules: Rule[]) {
    const library = this.data[charId];
    const preset = library?.presets.find(item => item.id === library.active);
    if (!preset) return;
    preset.rules = cloneRules(rules);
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
      rules: cloneRules(active.rules),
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
