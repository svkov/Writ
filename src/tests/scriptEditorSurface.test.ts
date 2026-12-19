import { describe, expect, it } from 'vitest';
import { ScriptLibrary } from '../core/scriptLibrary';
import { createParallelScript, type CharacterScript, type Rule } from '../core/scriptEngine';
import { createEditorSurfaceSession } from '../ui/scriptEditorSurface';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const attackRule: Rule = {
  id: 'attack',
  enabled: true,
  condition: { subject: 'current_enemy', predicate: 'exists', param: null },
  action: { type: 'attack', param: null },
};

function readPersisted(storage: MemoryStorage) {
  return JSON.parse(storage.getItem('automate_rpg_script_library_v1') ?? '{}');
}

describe('scriptEditorSurface', () => {
  it('exposes locked/read-only state from automation unlock snapshot', () => {
    let unlocked = false;
    const surface = createEditorSurfaceSession({
      automationUnlocked: () => unlocked,
      lockReason: 'Скрипты откроются позже.',
      library: new ScriptLibrary(new MemoryStorage()),
    });

    expect(surface.getLockState()).toEqual({
      automationUnlocked: false,
      readOnly: true,
      lockReason: 'Скрипты откроются позже.',
    });

    unlocked = true;
    expect(surface.getLockState().readOnly).toBe(false);
  });

  it('normalizes empty host input through the default script and writes one active preset path', () => {
    const storage = new MemoryStorage();
    const library = new ScriptLibrary(storage);
    const defaultScript = createParallelScript(
      [{ id: 'p1', enabled: true, selector: { type: 'target_priority', value: 'any' } }],
      [attackRule],
    );
    const surface = createEditorSurfaceSession({
      automationUnlocked: true,
      getScriptForChar: () => [],
      defaultScriptForChar: () => defaultScript,
      library,
    });

    const script = surface.readScript('archer');

    expect(script).toEqual(defaultScript);
    expect(readPersisted(storage).archer.active).toBe('default');
    expect(readPersisted(storage).archer.presets[0].script).toEqual(defaultScript);
  });

  it('commits version, target priorities and rules immediately to the canonical active preset', () => {
    const storage = new MemoryStorage();
    const library = new ScriptLibrary(storage);
    const committed: Array<{ charId: string; script: CharacterScript }> = [];
    const surface = createEditorSurfaceSession({
      automationUnlocked: true,
      library,
      onScriptChanged: (charId, script) => committed.push({ charId, script }),
    });
    const script = createParallelScript(
      [{ id: 'p-high', enabled: true, selector: { type: 'target_priority', value: 'highest_hp' } }],
      [{ ...attackRule, id: 'attack-high' }],
    );

    surface.commitScript('archer', script);

    const persisted = readPersisted(storage).archer.presets[0].script;
    expect(persisted.version).toBe(3);
    expect(persisted.targetPriorities).toEqual(script.targetPriorities);
    expect(persisted.rules).toEqual(script.rules);
    expect(committed).toEqual([{ charId: 'archer', script }]);
  });

  it('keeps a deliberately emptied legacy preset after deleting its last rule and reopening the workshop', () => {
    const storage = new MemoryStorage();
    const library = new ScriptLibrary(storage);
    library.ensureCharacter('archer', [attackRule]);
    const defaultScriptForChar = () => createParallelScript([], [attackRule]);
    const surface = createEditorSurfaceSession({ automationUnlocked: true, library, defaultScriptForChar });
    const empty: CharacterScript = { version: 1, rules: [] };
    surface.commitScript('archer', empty);
    expect(surface.readScript('archer')).toEqual(empty);
    const reopened = createEditorSurfaceSession({
      automationUnlocked: true,
      library: new ScriptLibrary(storage),
      getScriptForChar: () => [],
      defaultScriptForChar,
    });
    expect(reopened.readScript('archer')).toEqual(empty);
    expect(readPersisted(storage).archer.presets[0].script).toEqual(empty);
  });
});
