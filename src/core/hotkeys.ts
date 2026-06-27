import {
  BASIC_ATTACK_HOTKEY,
  HERO_SELECT_HOTKEYS,
  SKILL_SLOT_HOTKEYS,
  TARGET_CYCLE_HOTKEY,
  PAUSE_HOTKEY,
  SLOWDOWN_HOTKEY,
  SPEEDUP_HOTKEY,
} from './inputSystem';
import { text, textf } from '../content/texts';

type HotkeyLabelStyle = 'display' | 'localized';

type HotkeyActionId =
  | 'battle.basic_attack'
  | 'battle.target_cycle'
  | 'battle.target_click'
  | 'battle.ally_click'
  | 'battle.pause'
  | 'battle.slowdown'
  | 'battle.speedup'
  | 'postbattle.confirm';

interface HotkeyActionCopy {
  label: string;
  shortLabel: string;
  bindings: readonly string[];
}

function physicalCodeToLabel(code: string, style: HotkeyLabelStyle = 'display'): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return style === 'localized' ? text('hotkey.label.space.localized') : 'Space';
  return code;
}

function joinBindingLabels(bindings: readonly string[], style: HotkeyLabelStyle = 'display'): string {
  return bindings.map(code => physicalCodeToLabel(code, style)).join(' / ');
}

const HOTKEY_ACTION_COPY: Record<HotkeyActionId, HotkeyActionCopy> = {
  'battle.basic_attack': {
    label: text('hotkey.action.basicAttack.label'),
    shortLabel: text('hotkey.action.basicAttack.short'),
    bindings: [BASIC_ATTACK_HOTKEY],
  },
  'battle.target_cycle': {
    label: text('hotkey.action.targetCycle.label'),
    shortLabel: text('hotkey.action.targetCycle.short'),
    bindings: [TARGET_CYCLE_HOTKEY],
  },
  'battle.target_click': {
    label: text('hotkey.action.targetClick.label'),
    shortLabel: text('hotkey.action.targetClick.short'),
    bindings: [text('hotkey.action.targetClick.binding')],
  },
  'battle.ally_click': {
    label: text('hotkey.action.allyClick.label'),
    shortLabel: text('hotkey.action.allyClick.short'),
    bindings: [text('hotkey.action.allyClick.binding')],
  },
  'battle.pause': {
    label: text('hotkey.action.pause.label'),
    shortLabel: text('hotkey.action.pause.short'),
    bindings: [PAUSE_HOTKEY],
  },
  'battle.slowdown': {
    label: text('hotkey.action.slowdown.label'),
    shortLabel: text('hotkey.action.slowdown.short'),
    bindings: [SLOWDOWN_HOTKEY],
  },
  'battle.speedup': {
    label: text('hotkey.action.speedup.label'),
    shortLabel: text('hotkey.action.speedup.short'),
    bindings: [SPEEDUP_HOTKEY],
  },
  'postbattle.confirm': {
    label: text('hotkey.action.confirm.label'),
    shortLabel: text('hotkey.action.confirm.short'),
    bindings: ['Space', 'Enter'],
  },
};

export function getHotkeyActionLabel(actionId: HotkeyActionId): string {
  return HOTKEY_ACTION_COPY[actionId].label;
}

function getHotkeyActionShortLabel(actionId: HotkeyActionId): string {
  return HOTKEY_ACTION_COPY[actionId].shortLabel;
}

export function getHotkeyActionBindingLabel(
  actionId: HotkeyActionId,
  style: HotkeyLabelStyle = 'display',
): string {
  return joinBindingLabels(HOTKEY_ACTION_COPY[actionId].bindings, style);
}

function getHotkeyActionHintFragment(actionId: HotkeyActionId): string {
  return textf('hotkey.hint.fragment', {
    binding: getHotkeyActionBindingLabel(actionId),
    label: getHotkeyActionShortLabel(actionId),
  });
}

export function getBasicAttackHotkeyLabel(style: HotkeyLabelStyle = 'display'): string {
  return getHotkeyActionBindingLabel('battle.basic_attack', style);
}

export function getHeroSelectHotkeyLabel(index: number): string | null {
  const code = HERO_SELECT_HOTKEYS[index];
  return code ? physicalCodeToLabel(code) : null;
}

export function getSkillSlotHotkeyLabel(index: number): string | null {
  const code = SKILL_SLOT_HOTKEYS[index];
  return code ? physicalCodeToLabel(code) : null;
}

export function getSkillSlotHotkeyLabels(count: number = SKILL_SLOT_HOTKEYS.length): string[] {
  return SKILL_SLOT_HOTKEYS
    .slice(0, count)
    .map(code => physicalCodeToLabel(code))
    .filter(Boolean);
}

function getHeroSelectHotkeyRangeLabel(count: number = HERO_SELECT_HOTKEYS.length): string {
  const labels = HERO_SELECT_HOTKEYS
    .slice(0, count)
    .map(code => physicalCodeToLabel(code))
    .filter(Boolean);
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels[0]}-${labels[labels.length - 1]}`;
}

function getSkillSlotHotkeyRangeLabel(count: number = SKILL_SLOT_HOTKEYS.length): string {
  const labels = getSkillSlotHotkeyLabels(count);
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels[0]}-${labels[labels.length - 1]}`;
}

export function getBattleHotkeyHintCopy(): string {
  return [
    getHotkeyActionHintFragment('battle.basic_attack'),
    textf('hotkey.hint.target', {
      cycle: getHotkeyActionBindingLabel('battle.target_cycle'),
      click: getHotkeyActionBindingLabel('battle.target_click'),
      label: getHotkeyActionShortLabel('battle.target_cycle'),
    }),
    textf('hotkey.hint.fragment', {
      binding: getHeroSelectHotkeyRangeLabel(),
      label: text('hotkey.hint.heroes'),
    }),
    textf('hotkey.hint.fragment', {
      binding: getSkillSlotHotkeyRangeLabel(),
      label: text('hotkey.hint.skills'),
    }),
    getHotkeyActionHintFragment('battle.pause'),
    getHotkeyActionHintFragment('battle.slowdown'),
    getHotkeyActionHintFragment('battle.speedup'),
  ].join(' | ');
}

export function getSpeedHotkeysLessonCopy(): { title: string; controls: string; body: string } {
  return {
    title: text('hotkey.lesson.speed.title'),
    controls: [
      textf('hotkey.lesson.speed.pause', {
        binding: getHotkeyActionBindingLabel('battle.pause'),
        label: text('hotkey.copy.pauseResume'),
      }),
      textf('hotkey.lesson.speed.controls', {
        slowdownBinding: getHotkeyActionBindingLabel('battle.slowdown'),
        slowdownLabel: getHotkeyActionShortLabel('battle.slowdown'),
        speedupBinding: getHotkeyActionBindingLabel('battle.speedup'),
        speedupLabel: getHotkeyActionShortLabel('battle.speedup'),
      }),
    ].join('\n'),
    body: text('hotkey.lesson.speed.body'),
  };
}

export function getHeroSelectionHintCopy(): string {
  return [
    textf('hotkey.hint.fragment', {
      binding: getHeroSelectHotkeyRangeLabel(),
      label: text('hotkey.copy.switchHero'),
    }),
    getHotkeyActionHintFragment('battle.basic_attack'),
    textf('hotkey.hint.fragment', {
      binding: getSkillSlotHotkeyRangeLabel(2),
      label: text('hotkey.hint.skills'),
    }),
  ].join(', ');
}

export function getFirstBattleHotkeyTooltipCopy(): string {
  const basicAttack = getBasicAttackHotkeyLabel('localized');
  const targetCycle = getHotkeyActionBindingLabel('battle.target_cycle');
  const [firstSkill = '', secondSkill = ''] = getSkillSlotHotkeyLabels(2);
  return textf('hotkey.tooltip.firstBattle', { basicAttack, targetCycle, firstSkill, secondSkill });
}

export function getHealerTargetingTooltipCopy(): string {
  const targetCycle = getHotkeyActionBindingLabel('battle.target_cycle');
  const targetClick = getHotkeyActionBindingLabel('battle.target_click');
  return textf('hotkey.tooltip.healerTarget', {
    targetCycle,
    targetClick,
    hint: getHeroSelectionHintCopy(),
  });
}

export function getManualControlDebugCopy(): string {
  const firstSkill = getSkillSlotHotkeyLabel(0) ?? '';
  const secondSkill = getSkillSlotHotkeyLabel(1) ?? '';
  return [
    textf('hotkey.hint.target', {
      cycle: getHotkeyActionBindingLabel('battle.target_cycle'),
      click: getHotkeyActionBindingLabel('battle.target_click'),
      label: getHotkeyActionShortLabel('battle.target_cycle'),
    }),
    getHotkeyActionHintFragment('battle.ally_click'),
    textf('hotkey.hint.fragment', { binding: firstSkill, label: text('hotkey.copy.preciseShot') }),
    textf('hotkey.hint.fragment', { binding: secondSkill, label: text('hotkey.copy.volley') }),
  ].join(' | ');
}

export function getPostBattleConfirmHintCopy(): string {
  return textf('hotkey.confirmHint', {
    binding: getHotkeyActionBindingLabel('postbattle.confirm'),
  });
}
