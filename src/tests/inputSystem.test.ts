import { clockLabel } from '../core/combatLog';
import { describe, expect, it } from 'vitest';
import { nearestAtPoint, getHeroSelectHotkeyIndex, getSkillSlotHotkeyIndex, isTextEntryTarget } from '../core/inputSystem';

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


it('выбирает ближайшую модель при пересечении и освобождает исходную клетку', () => {
  const fighter = (id: string, x: number) => ({
    id, components: new Map<string, unknown>([
      ['faction', {side: id}],
      ['transform', {x: 0, y: 0, width: 40, height: 80}],
      ['presentedTransform', {x, y: 70, width: 40, height: 80}],
    ]),
  });
  const units = [fighter('player', 100), fighter('enemy', 114)];
  expect(nearestAtPoint(units, 10, 10)).toBeUndefined();
  expect(nearestAtPoint(units, 131, 105)?.id).toBe('enemy');
  expect(nearestAtPoint(units, 119, 105)?.id).toBe('player');
});

it('таймер журнала показывает полные игровые секунды', () => {
  expect(clockLabel(0)).toBe('00:00');
  expect(clockLabel(65.93)).toBe('01:05');
});
