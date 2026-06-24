import { describe, expect, it } from 'vitest';
import {
  getBasicAttackHotkeyLabel,
  getBattleHotkeyHintCopy,
  getFirstBattleHotkeyTooltipCopy,
  getHealerTargetingTooltipCopy,
  getHeroSelectionHintCopy,
  getHeroSelectHotkeyLabel,
  getHotkeyActionBindingLabel,
  getHotkeyActionLabel,
  getManualControlDebugCopy,
  getPostBattleConfirmHintCopy,
  getSkillSlotHotkeyLabel,
  getSkillSlotHotkeyLabels,
} from '../core/hotkeys';

describe('hotkey text registry', () => {
  it('exposes action labels and bindings through typed action ids', () => {
    expect(getHotkeyActionLabel('battle.basic_attack')).toBe('Базовая атака');
    expect(getHotkeyActionBindingLabel('battle.basic_attack')).toBe('Space');
    expect(getHotkeyActionBindingLabel('battle.basic_attack', 'localized')).toBe('Пробел');
    expect(getHotkeyActionBindingLabel('battle.target_cycle')).toBe('Tab');
    expect(getHotkeyActionBindingLabel('battle.target_click')).toBe('клик');
  });

  it('formats hero and skill labels from physical input codes', () => {
    expect(getHeroSelectHotkeyLabel(0)).toBe('1');
    expect(getHeroSelectHotkeyLabel(4)).toBe('5');
    expect(getSkillSlotHotkeyLabel(0)).toBe('Q');
    expect(getSkillSlotHotkeyLabel(4)).toBe('T');
    expect(getSkillSlotHotkeyLabels(2)).toEqual(['Q', 'W']);
    expect(getBasicAttackHotkeyLabel()).toBe('Space');
  });

  it('does not expose stale hero or tab hints in battle copy', () => {
    expect(getBattleHotkeyHintCopy()).toBe('Space — атака | Tab / клик — цель | 1-5 — герои | Q-T — навыки');
    expect(getHeroSelectionHintCopy()).toContain('1-5 — переключить героя');
    expect(getHeroSelectionHintCopy()).not.toContain('Z');
    expect(getBattleHotkeyHintCopy()).not.toContain('Q/W/E');
  });

  it('builds onboarding and confirmation copy from action bindings', () => {
    expect(getFirstBattleHotkeyTooltipCopy()).toBe('Нажми [Пробел] для атаки. [Tab] — сменить цель, [Q][W] — скиллы.');
    expect(getHealerTargetingTooltipCopy()).toBe('Нажми Tab или клик по Лекарю, чтобы выбранный герой бил нужную цель. 1-5 — переключить героя, Space — атака, Q-W — навыки.');
    expect(getManualControlDebugCopy()).toBe('Tab / клик — цель | клик по союзнику — выбор | Q — Точный выстрел | W — Залп');
    expect(getPostBattleConfirmHintCopy()).toBe('Пауза на вдох. Нажми Space / Enter, если хочешь сразу посмотреть итоги.');
  });
});
