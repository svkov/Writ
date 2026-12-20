import { archetype, forgeCooldownDelta } from '../core/forging';
import { text } from '../content/texts';
import { applyEquipmentStats, effectiveSkillCooldown, getEquipmentItems } from '../core/equipment';
import { masteryStats } from '../core/artifacts';
import type { CharacterState } from '../core/roster';
import {
  applyNodeBonus,
  getCharacterUnlockedSkillsFromNodes,
  type SkillNode,
  type UnlockedSkillDef,
} from '../core/skillTree';

export function previewSkillPath(state: CharacterState, path: SkillNode[]) {
  const planned = path.filter((node) => !state.unlockedNodes.includes(node.id));
  const price = planned.reduce((count, node) => count + node.cost.skillPoints, 0);
  const items = getEquipmentItems([state.equipment.weapon, state.equipment.armor, state.equipment.relic]);
  const stats = (hero: CharacterState) => applyEquipmentStats(masteryStats(hero), items);
  const after = { ...state, unlockedNodes: [...state.unlockedNodes] };
  for (const step of planned) {
    applyNodeBonus(after, step.id);
    after.unlockedNodes.push(step.id);
  }

  const from = stats(state);
  const to = stats(after);
  const changes = [
    { label: text('stat.damage.label'), before: from.atk, after: to.atk, unit: '' },
    { label: text('stat.defense.label'), before: from.def, after: to.def, unit: '' },
    { label: text('stat.health.label'), before: from.maxHp, after: to.maxHp, unit: '' },
    { label: 'Интервал атак', before: from.attackCooldown, after: to.attackCooldown, unit: ' с' },
  ];
  const withGear = (skill: UnlockedSkillDef) => ({
    ...skill,
    cooldown: effectiveSkillCooldown(skill.cooldown + forgeCooldownDelta(state.id), items),
  });
  const current = getCharacterUnlockedSkillsFromNodes(archetype(state.id), state.unlockedNodes).map(withGear);
  const learned = getCharacterUnlockedSkillsFromNodes(archetype(after.id), after.unlockedNodes).map(withGear);
  for (const skill of current) {
    const next = learned.find((candidate) => candidate.id === skill.id);
    if (next && skill.cooldown !== next.cooldown) {
      changes.push({ label: skill.name, before: skill.cooldown, after: next.cooldown, unit: ' с' });
    }
  }
  return {
    changes: changes.filter((change) => Math.abs(change.before - change.after) > 0.0001),
    price,
    skill: learned.find((skill) => skill.id === path[path.length - 1]?.grantsSkill?.id),
  };
}
