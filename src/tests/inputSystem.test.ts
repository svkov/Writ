import { describe, expect, it } from 'vitest';
import { getHeroSelectHotkeyIndex, getSkillSlotHotkeyIndex, isTextEntryTarget } from '../core/inputSystem';

describe('InputSystem manual hero hotkeys', () => {
  it('мапит физические Digit1-Digit5 на героев 1-5', () => {
    expect(getHeroSelectHotkeyIndex('Digit1')).toBe(0);
    expect(getHeroSelectHotkeyIndex('Digit2')).toBe(1);
    expect(getHeroSelectHotkeyIndex('Digit3')).toBe(2);
    expect(getHeroSelectHotkeyIndex('Digit4')).toBe(3);
    expect(getHeroSelectHotkeyIndex('Digit5')).toBe(4);
    expect(getHeroSelectHotkeyIndex('KeyZ')).toBeNull();
    expect(getHeroSelectHotkeyIndex('KeyQ')).toBeNull();
  });

  it('мапит физические KeyQ-KeyT на skill slots 1-5', () => {
    expect(getSkillSlotHotkeyIndex('KeyQ')).toBe(0);
    expect(getSkillSlotHotkeyIndex('KeyW')).toBe(1);
    expect(getSkillSlotHotkeyIndex('KeyE')).toBe(2);
    expect(getSkillSlotHotkeyIndex('KeyR')).toBe(3);
    expect(getSkillSlotHotkeyIndex('KeyT')).toBe(4);
    expect(getSkillSlotHotkeyIndex('Digit1')).toBeNull();
  });

  it('распознаёт поля ввода, где hero hotkeys не должны срабатывать', () => {
    expect(isTextEntryTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTextEntryTarget({ tagName: 'select' } as unknown as EventTarget)).toBe(true);
    expect(isTextEntryTarget({ tagName: 'textarea' } as unknown as EventTarget)).toBe(true);
    expect(isTextEntryTarget({ tagName: 'button' } as unknown as EventTarget)).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
  });
});
