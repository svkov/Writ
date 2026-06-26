import {
  BASIC_ATTACK_HOTKEY,
  HERO_SELECT_HOTKEYS,
  SKILL_SLOT_HOTKEYS,
  TARGET_CYCLE_HOTKEY,
  PAUSE_HOTKEY,
  SLOWDOWN_HOTKEY,
  SPEEDUP_HOTKEY,
} from './inputSystem';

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
  if (code === 'Space') return style === 'localized' ? 'Пробел' : 'Space';
  return code;
}

function joinBindingLabels(bindings: readonly string[], style: HotkeyLabelStyle = 'display'): string {
  return bindings.map(code => physicalCodeToLabel(code, style)).join(' / ');
}

const HOTKEY_ACTION_COPY: Record<HotkeyActionId, HotkeyActionCopy> = {
  'battle.basic_attack': {
    label: 'Базовая атака',
    shortLabel: 'атака',
    bindings: [BASIC_ATTACK_HOTKEY],
  },
  'battle.target_cycle': {
    label: 'Сменить цель',
    shortLabel: 'цель',
    bindings: [TARGET_CYCLE_HOTKEY],
  },
  'battle.target_click': {
    label: 'Выбрать цель кликом',
    shortLabel: 'цель',
    bindings: ['клик'],
  },
  'battle.ally_click': {
    label: 'Выбрать союзника кликом',
    shortLabel: 'выбор',
    bindings: ['клик по союзнику'],
  },
  'battle.pause': {
    label: 'Пауза/продолжить',
    shortLabel: 'пауза',
    bindings: [PAUSE_HOTKEY],
  },
  'battle.slowdown': {
    label: 'Медленнее',
    shortLabel: 'медленнее',
    bindings: [SLOWDOWN_HOTKEY],
  },
  'battle.speedup': {
    label: 'Быстрее',
    shortLabel: 'быстрее',
    bindings: [SPEEDUP_HOTKEY],
  },
  'postbattle.confirm': {
    label: 'Подтвердить',
    shortLabel: 'подтвердить',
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
  return `${getHotkeyActionBindingLabel(actionId)} — ${getHotkeyActionShortLabel(actionId)}`;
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
    `${getHotkeyActionBindingLabel('battle.target_cycle')} / ${getHotkeyActionBindingLabel('battle.target_click')} — ${getHotkeyActionShortLabel('battle.target_cycle')}`,
    `${getHeroSelectHotkeyRangeLabel()} — герои`,
    `${getSkillSlotHotkeyRangeLabel()} — навыки`,
    `${getHotkeyActionBindingLabel('battle.pause')} — ${getHotkeyActionShortLabel('battle.pause')}`,
    `${getHotkeyActionBindingLabel('battle.slowdown')} — ${getHotkeyActionShortLabel('battle.slowdown')}`,
    `${getHotkeyActionBindingLabel('battle.speedup')} — ${getHotkeyActionShortLabel('battle.speedup')}`,
  ].join(' | ');
}

export function getSpeedHotkeysLessonCopy(): { title: string; controls: string; body: string } {
  return {
    title: 'Пауза и скорость боя',
    controls: [
      `${getHotkeyActionBindingLabel('battle.pause')} — пауза/продолжить на прежней скорости.`,
      `${getHotkeyActionBindingLabel('battle.slowdown')} — ${getHotkeyActionShortLabel('battle.slowdown')}, ${getHotkeyActionBindingLabel('battle.speedup')} — ${getHotkeyActionShortLabel('battle.speedup')}.`,
    ].join('\n'),
    body: 'Удобно пересматривать, как работает твой скрипт.',
  };
}

export function getHeroSelectionHintCopy(): string {
  return `${getHeroSelectHotkeyRangeLabel()} — переключить героя, ${getHotkeyActionHintFragment('battle.basic_attack')}, ${getSkillSlotHotkeyRangeLabel(2)} — навыки`;
}

export function getFirstBattleHotkeyTooltipCopy(): string {
  const basicAttack = getBasicAttackHotkeyLabel('localized');
  const targetCycle = getHotkeyActionBindingLabel('battle.target_cycle');
  const [firstSkill = '', secondSkill = ''] = getSkillSlotHotkeyLabels(2);
  return `Нажми [${basicAttack}] для атаки. [${targetCycle}] — сменить цель, [${firstSkill}][${secondSkill}] — скиллы.`;
}

export function getHealerTargetingTooltipCopy(): string {
  const targetCycle = getHotkeyActionBindingLabel('battle.target_cycle');
  const targetClick = getHotkeyActionBindingLabel('battle.target_click');
  return `Нажми ${targetCycle} или ${targetClick} по Лекарю, чтобы выбранный герой бил нужную цель. ${getHeroSelectionHintCopy()}.`;
}

export function getManualControlDebugCopy(): string {
  const firstSkill = getSkillSlotHotkeyLabel(0) ?? '';
  const secondSkill = getSkillSlotHotkeyLabel(1) ?? '';
  return [
    `${getHotkeyActionBindingLabel('battle.target_cycle')} / ${getHotkeyActionBindingLabel('battle.target_click')} — ${getHotkeyActionShortLabel('battle.target_cycle')}`,
    `${getHotkeyActionBindingLabel('battle.ally_click')} — ${getHotkeyActionShortLabel('battle.ally_click')}`,
    `${firstSkill} — Точный выстрел`,
    `${secondSkill} — Залп`,
  ].join(' | ');
}

export function getPostBattleConfirmHintCopy(): string {
  return `Пауза на вдох. Нажми ${getHotkeyActionBindingLabel('postbattle.confirm')}, если хочешь сразу посмотреть итоги.`;
}
