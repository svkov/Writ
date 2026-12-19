import { scriptLibrary, type ScriptLibrary } from '../core/scriptLibrary';
import {
  cloneCharacterScript,
  isPriorityScript,
  normalizeCharacterScript,
  type CharacterScript,
  type CharacterScriptInput,
} from '../core/scriptEngine';

interface EditorSurfaceLockState {
  automationUnlocked: boolean;
  readOnly: boolean;
  lockReason: string;
}

interface EditorSurfaceSession {
  getLockState: () => EditorSurfaceLockState;
  readScript: (charId: string) => CharacterScript;
  commitScript: (charId: string, script: CharacterScriptInput) => CharacterScript;
}

interface EditorSurfaceSessionOptions {
  automationUnlocked: boolean | (() => boolean);
  lockReason?: string | (() => string);
  getScriptForChar?: (charId: string) => CharacterScriptInput;
  onScriptChanged?: (charId: string, script: CharacterScript) => void;
  defaultScriptForChar?: (charId: string) => CharacterScript;
  library?: ScriptLibrary;
}

function resolveValue<T>(value: T | (() => T)): T {
  return typeof value === 'function' ? (value as () => T)() : value;
}

function hasEditableScriptContent(script: CharacterScript): boolean {
  return script.rules.length > 0 || isPriorityScript(script);
}

export function createEditorSurfaceSession(options: EditorSurfaceSessionOptions): EditorSurfaceSession {
  const library = options.library ?? scriptLibrary;

  const normalizeWithDefault = (charId: string, script: CharacterScriptInput): CharacterScript => {
    const normalized = normalizeCharacterScript(script);
    if (hasEditableScriptContent(normalized)) return normalized;
    // Missing profiles and intentionally cleared v1 presets both read as empty rules.
    if (library.getCharacter(charId)) return library.getActiveRules(charId);
    return options.defaultScriptForChar?.(charId) ?? normalized;
  };

  return {
    getLockState: () => {
      const automationUnlocked = resolveValue(options.automationUnlocked);
      return {
        automationUnlocked,
        readOnly: !automationUnlocked,
        lockReason: options.lockReason ? resolveValue(options.lockReason) : '',
      };
    },

    readScript: (charId) => {
      const source = options.getScriptForChar?.(charId) ?? library.getActiveRules(charId);
      const script = normalizeWithDefault(charId, source);
      library.ensureCharacter(charId, script);
      return cloneCharacterScript(script);
    },

    commitScript: (charId, scriptInput) => {
      const script = normalizeCharacterScript(scriptInput);
      library.ensureCharacter(charId, script);
      library.updateActiveRules(charId, script);
      options.onScriptChanged?.(charId, cloneCharacterScript(script));
      return cloneCharacterScript(script);
    },
  };
}
