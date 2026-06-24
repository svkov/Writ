import { HERO_SELECT_HOTKEYS, SKILL_SLOT_HOTKEYS } from './inputSystem';

function physicalCodeToLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'Space';
  return code;
}

export function getHeroSelectHotkeyLabel(index: number): string | null {
  const code = HERO_SELECT_HOTKEYS[index];
  return code ? physicalCodeToLabel(code) : null;
}

export function getSkillSlotHotkeyLabel(index: number): string | null {
  const code = SKILL_SLOT_HOTKEYS[index];
  return code ? physicalCodeToLabel(code) : null;
}

function getHeroSelectHotkeyRangeLabel(count: number = HERO_SELECT_HOTKEYS.length): string {
  const labels = HERO_SELECT_HOTKEYS
    .slice(0, count)
    .map(physicalCodeToLabel)
    .filter(Boolean);
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels[0]}-${labels[labels.length - 1]}`;
}

function getSkillSlotHotkeyRangeLabel(count: number = SKILL_SLOT_HOTKEYS.length): string {
  const labels = SKILL_SLOT_HOTKEYS
    .slice(0, count)
    .map(physicalCodeToLabel)
    .filter(Boolean);
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels[0]}-${labels[labels.length - 1]}`;
}

export function getBattleHotkeyHintCopy(): string {
  return [
    'Space — атака',
    'Tab / клик — цель',
    `${getHeroSelectHotkeyRangeLabel()} — герои`,
    `${getSkillSlotHotkeyRangeLabel()} — навыки`,
  ].join(' | ');
}

export function getHeroSelectionHintCopy(): string {
  return `${getHeroSelectHotkeyRangeLabel()} — переключить героя, Space — атака, ${getSkillSlotHotkeyRangeLabel(2)} — навыки`;
}
