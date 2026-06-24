import { describe, expect, it } from 'vitest';
import {
  getBattleHotkeyHintCopy,
  getHeroSelectionHintCopy,
  getHeroSelectHotkeyLabel,
  getSkillSlotHotkeyLabel,
} from '../core/hotkeys';

describe('hotkey text registry', () => {
  it('formats hero and skill labels from physical input codes', () => {
    expect(getHeroSelectHotkeyLabel(0)).toBe('1');
    expect(getHeroSelectHotkeyLabel(4)).toBe('5');
    expect(getSkillSlotHotkeyLabel(0)).toBe('Q');
    expect(getSkillSlotHotkeyLabel(4)).toBe('T');
  });

  it('does not expose stale hero or tab hints in battle copy', () => {
    expect(getBattleHotkeyHintCopy()).toBe('Space — атака | Tab / клик — цель | 1-5 — герои | Q-T — навыки');
    expect(getHeroSelectionHintCopy()).toContain('1-5 — переключить героя');
    expect(getHeroSelectionHintCopy()).not.toContain('Z');
    expect(getBattleHotkeyHintCopy()).not.toContain('Q/W/E');
  });
});
