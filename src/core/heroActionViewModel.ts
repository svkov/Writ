import { archetype } from './forging';
import { text, textf } from '../content/texts';
import { BASE_CHAR_SKILL_DEFS, getCharacterSkillDefs, type SkillDef } from './scriptEngine';
import { getNode, getSkillNodeBonusLines } from './skillTree';
import { roster } from './roster';
import { effectiveSkillCooldown, type EquipmentItem } from './equipment';

type HeroActionKind = 'basic' | 'skill';
type HeroPassiveEffectKind = 'passive' | 'attribute';

export interface HeroActionView {
  id: string;
  kind: HeroActionKind;
  name: string;
  description: string;
  cooldown: number;
  icon: string;
}

export interface HeroPassiveEffectView {
  id: string;
  kind: HeroPassiveEffectKind;
  label: string;
  description: string;
}

interface HeroActionViewModel {
  charId: string;
  actions: HeroActionView[];
  passiveEffects: HeroPassiveEffectView[];
}

function skillToAction(skill: SkillDef, items: EquipmentItem[]): HeroActionView {
  return {
    id: skill.id,
    kind: 'skill',
    name: skill.name,
    description: skill.description ?? skill.name,
    cooldown: effectiveSkillCooldown(skill.cooldown, items),
    icon: skill.icon,
  };
}

export function buildHeroActionViewModel(charId: string): HeroActionViewModel {
  const def = roster.getDef(charId);
  const stats = roster.getEffectiveStats(charId);
  const cooldown = stats?.attackCooldown ?? def?.baseCd ?? 0;
  const damage = stats?.atk ?? def?.baseAtk ?? 0;

  const actions: HeroActionView[] = [{
    id: 'basic_attack',
    kind: 'basic',
    name: text('heroAction.basicAttack.name'),
    description: textf('heroAction.basicAttack.description', {
      damage: Math.round(damage * 10) / 10,
      cooldown: Math.round(cooldown * 100) / 100,
    }),
    cooldown,
    icon: '⚔️',
  }];

  const items = roster.getEquippedItems(charId);
  actions.push(...getCharacterSkillDefs(charId).map(skill => skillToAction(skill, items)));

  const passiveEffects: HeroPassiveEffectView[] = [];
  if (def) {
    passiveEffects.push({
      id: `${charId}:passive`,
      kind: 'passive',
      label: def.passiveName,
      description: def.passiveDesc,
    });
  }

  const state = roster.getState(charId);
  state?.unlockedNodes.forEach((nodeId) => {
    const node = getNode(nodeId);
    if (!node) return;
    getSkillNodeBonusLines(node.bonus).forEach((line, index) => {
      passiveEffects.push({
        id: `${node.id}:attribute:${index}`,
        kind: 'attribute',
        label: line,
        description: text('heroAction.attributeEffect.description'),
      });
    });
  });

  return { charId, actions, passiveEffects };
}

export function buildHeroStartingActions(charId: string): HeroActionView[] {
  const model = buildHeroActionViewModel(charId);
  const baseSkillIds = new Set((BASE_CHAR_SKILL_DEFS[archetype(charId)] ?? []).map(skill => skill.id));
  return model.actions.filter(action => action.kind === 'basic' || baseSkillIds.has(action.id));
}
