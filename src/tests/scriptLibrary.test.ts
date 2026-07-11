import { describe, expect, it } from 'vitest';
import { ScriptLibrary } from '../core/scriptLibrary';
import { Rule } from '../core/scriptEngine';
import { createParallelScript, createPriorityScript } from '../core/scriptEngine';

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

  it('читает v1/v2/v3 из существующего storage key без auto migration', () => {
    const storage = new MemoryStorage();
    const v2 = createPriorityScript([{ id: 'p1', enabled: true, selector: { type: 'enemy_class', value: 'support' } }], rules);
    const v3 = createParallelScript([{ id: 'p2', enabled: true, selector: { type: 'target_priority', value: 'any' } }], rules);
    storage.setItem('automate_rpg_script_library_v1', JSON.stringify({
      archer: {
        active: 'v1',
        presets: [
          { id: 'v1', name: 'Legacy', script: { version: 1, rules } },
          { id: 'v2', name: 'Priority', script: v2 },
          { id: 'v3', name: 'Parallel', script: v3 },
        ],
      },
    }));

    const library = new ScriptLibrary(storage);

    expect(library.getActiveRules('archer').version).toBe(1);
    expect(library.setActive('archer', 'v2')).toBe(true);
    expect(library.getActiveRules('archer').version).toBe(2);
    expect(library.setActive('archer', 'v3')).toBe(true);
    expect(library.getActiveRules('archer').version).toBe(3);
  });

  it('пишет новый v3 и duplicateActive сохраняет version', () => {
    const storage = new MemoryStorage();
    const library = new ScriptLibrary(storage);
    const script = createParallelScript([{ id: 'p1', enabled: true, selector: { type: 'target_priority', value: 'any' } }], rules);

    library.ensureCharacter('archer', script);
    const copy = library.duplicateActive('archer', 'Copy');
    const persisted = JSON.parse(storage.getItem('automate_rpg_script_library_v1')!);

    expect(copy?.script.version).toBe(3);
    expect(library.getActiveRules('archer').version).toBe(3);
    expect(Object.keys(persisted)).toEqual(['archer']);
    expect(persisted.archer.presets.every((preset: { script: { version: number } }) => preset.script.version === 3)).toBe(true);
  });

  it('updateActiveRules создаёт missing character entry и сохраняет v3', () => {
    const storage = new MemoryStorage();
    const library = new ScriptLibrary(storage);
    const script = createParallelScript([{ id: 'p1', enabled: true, selector: { type: 'target_priority', value: 'any' } }], rules);

    library.updateActiveRules('archer', script);

    const persisted = JSON.parse(storage.getItem('automate_rpg_script_library_v1')!);
    expect(library.getActiveRules('archer').version).toBe(3);
    expect(persisted.archer.presets[0].script.version).toBe(3);
  });

  it('строит compact telemetry snapshot без raw rule labels, ids и preset names', () => {
    const library = new ScriptLibrary(new MemoryStorage());
    const script = createParallelScript(
      [{ id: 'priority-raw-id', enabled: true, selector: { type: 'enemy_name', value: 'Лекарь' } }],
      [{
        id: 'rule-raw-id',
        label: 'Срочно лечить героя',
        enabled: true,
        condition: { subject: 'ally', predicate: 'hp_below', param: { type: 'percentage', value: 45 } },
        action: { type: 'use_skill', param: { type: 'skill_id', value: 'heal_ally' } },
      }],
    );

    library.ensureCharacter('healer', script);
    const copy = library.duplicateActive('healer', 'Пресет с видимым названием');
    expect(copy).not.toBeNull();
    const snapshot = library.getScriptTelemetrySnapshot(['healer']);

    expect(snapshot.characters[0]).toMatchObject({
      charId: 'healer',
      version: 3,
      ruleCount: 1,
      enabledRuleCount: 1,
      targetPriorityCount: 1,
      enabledTargetPriorityCount: 1,
      conditionFeatureCounts: { 'ally.hp_below.percentage': 1 },
      actionFeatureCounts: { 'use_skill.skill_id': 1 },
    });
    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain('rule-raw-id');
    expect(serialized).not.toContain('priority-raw-id');
    expect(serialized).not.toContain('Срочно лечить героя');
    expect(serialized).not.toContain('Пресет с видимым названием');
    expect(serialized).not.toContain('Лекарь');
    expect(serialized).not.toContain('heal_ally');
  });
});
