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
  getSpeedHotkeysLessonCopy,
} from '../core/hotkeys';
import { getArbitrationReasonLabel } from '../ui/flowRenderer';
import { analyzeRule } from '../core/scriptRuleAnalyzer';
import type { ActionArbitrationReason } from '../core/scriptEngine';

describe('hotkey text registry', () => {
  it('exposes action labels and bindings through typed action ids', () => {
    expect(getHotkeyActionLabel('battle.basic_attack')).toBe('Базовая атака');
    expect(getHotkeyActionBindingLabel('battle.basic_attack')).toBe('Space');
    expect(getHotkeyActionBindingLabel('battle.basic_attack', 'localized')).toBe('Пробел');
    expect(getHotkeyActionBindingLabel('battle.target_cycle')).toBe('Tab');
    expect(getHotkeyActionBindingLabel('battle.target_click')).toBe('клик');
    expect(getHotkeyActionLabel('battle.pause')).toBe('Пауза/продолжить');
    expect(getHotkeyActionBindingLabel('battle.pause')).toBe('Z');
    expect(getHotkeyActionLabel('battle.slowdown')).toBe('Медленнее');
    expect(getHotkeyActionBindingLabel('battle.slowdown')).toBe('X');
    expect(getHotkeyActionLabel('battle.speedup')).toBe('Быстрее');
    expect(getHotkeyActionBindingLabel('battle.speedup')).toBe('C');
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
    expect(getBattleHotkeyHintCopy()).toBe('Space — атака | Tab / клик — цель | 1-5 — герои | Q-T — приёмы | Z — пауза | X — медленнее | C — быстрее');
    expect(getHeroSelectionHintCopy()).toContain('1-5 — переключить героя');
    expect(getHeroSelectionHintCopy()).not.toContain('Z');
    expect(getBattleHotkeyHintCopy()).not.toContain('Q/W/E');
  });

  it('builds speed hotkeys lesson copy from action bindings', () => {
    const copy = getSpeedHotkeysLessonCopy();
    expect(copy.title).toBe('Пауза и скорость боя');
    expect(copy.controls).toContain('Z — пауза/продолжить');
    expect(copy.controls).toContain('X — медленнее, C — быстрее');
    expect(copy.body).toContain('пересматривать');
  });

  it('builds onboarding and confirmation copy from action bindings', () => {
    expect(getFirstBattleHotkeyTooltipCopy()).toBe('Нажми [Пробел] для атаки. После первого удара запишем это действие как приказ.');
    expect(getHealerTargetingTooltipCopy()).toBe('Нажми Tab или клик по Лекарю, чтобы выбранный герой бил нужную цель. 1-5 — переключить героя, Space — атака, Q-W — приёмы.');
    expect(getManualControlDebugCopy()).toBe('Tab / клик — цель | клик по союзнику — выбор | Q — Точный выстрел | W — Залп');
    expect(getPostBattleConfirmHintCopy()).toBe('Пауза на вдох. Нажми Space / Enter, если хочешь сразу посмотреть итоги.');
  });

  it('arbitration reason labels contain no technical jargon', () => {
    const allReasons: ActionArbitrationReason[] = [
      'selected',
      'wait_fallback',
      'skill_unavailable',
      'skill_on_cooldown',
      'no_valid_target',
      'basic_attack_on_cooldown',
      'switch_target_unsupported_v3',
      'higher_priority_action',
      'same_rank_tie_by_rule_order',
    ];
    for (const reason of allReasons) {
      const label = getArbitrationReasonLabel(reason);
      expect(label).not.toMatch(/arbitration/i);
      expect(label).not.toMatch(/resolver/i);
      expect(label).not.toMatch(/\bv3\b/i);
    }
  });

  it('analyzer warning messages contain no technical jargon', () => {
    const baseRule = {
      id: 'r1',
      enabled: true,
      condition: { subject: 'any_enemy' as const, predicate: 'exists' as const, param: null },
      action: { type: 'attack' as const, param: null },
    };
    const analysis = analyzeRule(baseRule, {
      charId: 'archer',
      scriptVersion: 3,
      allRules: [baseRule],
      targetPriorities: [],
    });
    for (const warning of analysis.warnings) {
      expect(warning.message).not.toMatch(/arbitration/i);
      expect(warning.message).not.toMatch(/resolver/i);
      expect(warning.message).not.toMatch(/\bv3\b/i);
    }
    for (const suggestion of analysis.suggestions) {
      expect(suggestion.message).not.toMatch(/arbitration/i);
      expect(suggestion.message).not.toMatch(/resolver/i);
      expect(suggestion.message).not.toMatch(/\bv3\b/i);
    }
  });
});
