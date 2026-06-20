import { describe, expect, it } from 'vitest';
import { ScriptLibrary } from '../core/scriptLibrary';
import { Rule } from '../core/scriptEngine';
import { createPriorityScript } from '../core/scriptEngine';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const rules: Rule[] = [{
  id: 'r1', enabled: true,
  condition: { subject: 'current_enemy', predicate: 'exists', param: null },
  action: { type: 'attack', param: null },
}];

describe('ScriptLibrary', () => {
  it('хранит и переключает активный пресет', () => {
    const library = new ScriptLibrary(new MemoryStorage());
    library.ensureCharacter('archer', rules);
    const copy = library.duplicateActive('archer', 'Против босса');
    expect(copy?.name).toBe('Против босса');
    expect(library.getCharacter('archer')?.active).toBe(copy?.id);
    expect(library.getActiveRules('archer')).toEqual({ version: 1, rules });
  });

  it('ограничивает библиотеку пятью пресетами', () => {
    const library = new ScriptLibrary(new MemoryStorage());
    library.ensureCharacter('archer', rules);
    for (let index = 0; index < 4; index++) expect(library.duplicateActive('archer')).not.toBeNull();
    expect(library.duplicateActive('archer')).toBeNull();
  });

  it('reset очищает библиотеку и storage', () => {
    const storage = new MemoryStorage();
    const library = new ScriptLibrary(storage);
    library.ensureCharacter('archer', rules);

    library.reset();

    expect(library.getCharacter('archer')).toBeNull();
    expect(storage.getItem('automate_rpg_script_library_v1')).toBeNull();
  });

  it('нормализует новый формат с приоритетами', () => {
    const library = new ScriptLibrary(new MemoryStorage());
    const script = createPriorityScript([{ id: 'p1', enabled: true, selector: { type: 'enemy_class', value: 'support' } }], rules);

    library.ensureCharacter('archer', script);

    expect(library.getActiveRules('archer')).toEqual(script);
  });
});
