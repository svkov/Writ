import { describe, expect, it } from 'vitest';
import { getHeroSelectHotkeyIndex, isTextEntryTarget } from '../core/inputSystem';

describe('InputSystem manual hero hotkeys', () => {
  it('мапит физические KeyZ/KeyX/KeyC на героев 1-3', () => {
    expect(getHeroSelectHotkeyIndex('KeyZ')).toBe(0);
    expect(getHeroSelectHotkeyIndex('KeyX')).toBe(1);
    expect(getHeroSelectHotkeyIndex('KeyC')).toBe(2);
    expect(getHeroSelectHotkeyIndex('Digit1')).toBeNull();
    expect(getHeroSelectHotkeyIndex('KeyQ')).toBeNull();
  });

  it('распознаёт поля ввода, где hero hotkeys не должны срабатывать', () => {
    expect(isTextEntryTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTextEntryTarget({ tagName: 'select' } as unknown as EventTarget)).toBe(true);
    expect(isTextEntryTarget({ tagName: 'textarea' } as unknown as EventTarget)).toBe(true);
    expect(isTextEntryTarget({ tagName: 'button' } as unknown as EventTarget)).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
  });
});
