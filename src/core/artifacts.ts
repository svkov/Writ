import type { EquipmentItem } from './equipment';
import type { CharacterClass } from './components';
import type { CharacterCombatStatsView, CharacterState } from './roster';

const mastery = {
  accuracy: 'atk',
  volley: 'speed',
  shadow: 'def',
  light: 'def',
  nature: 'hp',
  dark: 'atk',
  shield: 'def',
  wrath: 'atk',
  command: 'speed',
  guard: 'hp',
  embers: 'atk',
  venom: 'speed',
  zara_control: 'hp',
  rage: 'atk',
  feral: 'speed',
  kaios_stalwart: 'hp',
  grave: 'atk',
  bone: 'def',
  grim_bond: 'hp',
} as const;

const increments = { atk: 2, def: 2, speed: 0.06, hp: 20 };

export function masteryEffect(branch: string, steps = 1): string {
  const stat = mastery[branch as keyof typeof mastery];
  const value = (increments[stat] * steps).toLocaleString('ru');
  switch (stat) {
    case 'atk':
      return '+' + value + ' к урону';
    case 'def':
      return '+' + value + ' к защите';
    case 'hp':
      return '+' + value + ' к здоровью';
    case 'speed':
      return 'Интервал атак −' + value + ' с';
  }
}

// Compute from the save each time. Purchased ranks from earlier builds must count exactly once.
export function masteryStats(state: CharacterState): CharacterCombatStatsView {
  const result = { atk: state.atk, def: state.def, maxHp: state.maxHp, attackCooldown: state.cd };
  for (const [branch, steps] of Object.entries(state.branchAscension)) {
    const stat = mastery[branch as keyof typeof mastery];
    const change = increments[stat] * steps;
    switch (stat) {
      case 'atk':
        result.atk += change;
        break;
      case 'def':
        result.def += change;
        break;
      case 'hp':
        result.maxHp += change;
        break;
      case 'speed':
        result.attackCooldown = Math.max(0.4, result.attackCooldown - change);
        break;
    }
  }
  return result;
}

const everyone: CharacterClass[] = ['archer', 'warrior', 'mage', 'support'];

function relic(
  owner: string,
  characterClass: CharacterClass,
  name: string,
  effect: Pick<EquipmentItem, 'stats' | 'relicEffect' | 'skillCooldownDelta' | 'description'>,
): EquipmentItem {
  return {
    id: 'master_' + owner,
    name,
    boundHero: owner,
    origin: 'mastery',
    slot: 'relic',
    allowedClasses: [characterClass],
    rarity: 'rare',
    ...effect,
  };
}

export const artifacts: EquipmentItem[] = [
  {
    id: 'trial_bow',
    name: 'Тихая тетива',
    slot: 'weapon',
    rarity: 'rare',
    allowedClasses: ['archer'],
    boundHero: 'archer',
    origin: 'trial',
    weaponVisual: 'bow',
    stats: { atk: 3, attackCooldownDelta: -0.2 },
    description: ['+3 урона', 'Интервал атак −0,2 с'],
  },
  {
    id: 'trial_aegis',
    name: 'Щит дозорного',
    slot: 'weapon',
    rarity: 'rare',
    allowedClasses: ['warrior'],
    boundHero: 'paladin',
    origin: 'trial',
    weaponVisual: 'shield_blade',
    stats: { def: 6, atk: 3 },
    relicEffect: { selfHealOnSkillUse: 8 },
    description: ['+3 урона', '+6 защиты', '+8 здоровья за приём'],
  },
  {
    id: 'sun_dial',
    name: 'Часы полудня',
    slot: 'relic',
    rarity: 'rare',
    allowedClasses: everyone,
    origin: 'merchant',
    price: 180,
    stats: { attackCooldownDelta: -0.12 },
    skillCooldownDelta: -1,
    description: ['Интервал атак −0,12 с', 'Приёмы восстанавливаются на 1 с быстрее'],
  },
  {
    id: 'ember_heart',
    name: 'Сердце горы',
    slot: 'relic',
    rarity: 'rare',
    allowedClasses: everyone,
    origin: 'merchant',
    price: 240,
    stats: { hp: 40 },
    relicEffect: { killHeal: 20, selfHealOnSkillUse: 7 },
    description: ['+40 здоровья', '+20 здоровья за убийство', '+7 здоровья за приём'],
  },
  relic('archer', 'archer', 'Перо сокола', {
    stats: { attackCooldownDelta: -0.14 },
    relicEffect: { bonusDamageVsStatuses: { statuses: ['marked', 'poison'], multiplier: 1.15 } },
    description: ['Интервал атак −0,14 с', '+15% урона по целям с меткой или ядом'],
  }),
  relic('healer', 'support', 'Белая лилия', {
    stats: {},
    skillCooldownDelta: -1,
    relicEffect: { selfHealOnSkillUse: 10 },
    description: ['Приёмы восстанавливаются на 1 с быстрее', '+10 здоровья за приём'],
  }),
  relic('paladin', 'warrior', 'Клятва стража', {
    stats: { def: 5 },
    relicEffect: { selfHealOnSkillUse: 18 },
    description: ['+5 защиты', '+18 здоровья за приём'],
  }),
  relic('zara', 'mage', 'Искра кометы', {
    stats: { atk: 4 },
    skillCooldownDelta: -1,
    description: ['+4 урона', 'Приёмы восстанавливаются на 1 с быстрее'],
  }),
  relic('kaios', 'warrior', 'Клык вожака', {
    stats: { atk: 5 },
    relicEffect: { killHeal: 28 },
    description: ['+5 урона', '+28 здоровья за убийство'],
  }),
  relic('grim', 'support', 'Знак сумерек', {
    stats: { hp: 30 },
    skillCooldownDelta: -1,
    description: ['+30 здоровья', 'Приёмы восстанавливаются на 1 с быстрее'],
  }),
];
