import type { CharacterClass, EquipmentVisualComponent, StatusEffect } from './components';
import { text, textf, textList } from '../content/texts';
import { purchasePrice } from './commerce';
import { is3D } from '../editionMode';
import { artifacts } from './artifacts';

export type EquipmentSlot = 'weapon' | 'armor' | 'relic';
type EquipmentRarity = 'common' | 'uncommon' | 'rare';
type ArmorWeight = 'light' | 'medium' | 'heavy';
type WeaponVisualKind = 'bow' | 'crossbow' | 'wand' | 'staff' | 'blade' | 'shield_blade';

interface EquipmentStatsBonus {
  atk?: number;
  def?: number;
  hp?: number;
  attackCooldownDelta?: number;
}

interface EquipmentConditionUnlock {
  key: string;
  scope: 'self' | 'party';
}

interface EquipmentStartStatus {
  target: 'self';
  type: StatusEffect;
  duration: number;
  power?: number;
}

interface EquipmentAttackStatusEffect {
  type: StatusEffect;
  duration: number;
  power?: number;
}

interface EquipmentRelicEffect {
  killHeal?: number;
  bonusDamageVsStatuses?: {
    statuses: StatusEffect[];
    multiplier: number;
  };
  selfHealOnSkillUse?: number;
}

export interface EquipmentItem {
  origin?: 'trial' | 'mastery' | 'merchant';
  boundHero?: string;
  price?: number;
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: EquipmentRarity;
  allowedClasses: CharacterClass[];
  stats: EquipmentStatsBonus;
  description: string[];
  armorWeight?: ArmorWeight;
  weaponVisual?: WeaponVisualKind;
  startStatus?: EquipmentStartStatus;
  onHitStatus?: EquipmentAttackStatusEffect;
  skillCooldownDelta?: number;
  maxIncomingDamage?: number;
  conditionUnlocks?: EquipmentConditionUnlock[];
  relicEffect?: EquipmentRelicEffect;
}

export interface EquipmentLoadout {
  weapon: string | null;
  armor: string | null;
  relic: string | null;
}

interface EffectiveEquipmentStats {
  atk: number;
  def: number;
  maxHp: number;
  attackCooldown: number;
}

interface CharacterLoadoutState {
  id: string;
  equipment: EquipmentLoadout;
}

interface LootRollParams {
  nodeType?: 'story' | 'side' | 'boss' | 'farm';
  levelId: number;
  ownedItemIds: string[];
  rosterClasses: CharacterClass[];
  random?: () => number;
}

const LIGHT_CLASSES: CharacterClass[] = ['archer', 'support', 'mage'];
const ALL_CLASSES: CharacterClass[] = ['archer', 'support', 'mage', 'warrior'];
const wastelandBarrier = is3D ? { power: 24, duration: 5 } : { power: 9999, duration: 30 };

const EQUIPMENT_ITEMS: EquipmentItem[] = [
  ...artifacts,
  {
    id: 'hunter_bow',
    name: text('equipment.hunter_bow.name'),
    slot: 'weapon',
    rarity: 'common',
    allowedClasses: ['archer'],
    stats: { atk: 4 },
    weaponVisual: 'bow',
    description: textList(['equipment.desc.atk4']),
  },
  {
    id: 'pathfinder_bow',
    name: text('equipment.pathfinder_bow.name'),
    slot: 'weapon',
    rarity: 'uncommon',
    allowedClasses: ['archer'],
    stats: { atk: 5, attackCooldownDelta: -0.1 },
    weaponVisual: 'crossbow',
    description: textList(['equipment.desc.atk5', 'equipment.desc.attackRecoveryMinus01']),
  },
  {
    id: 'demon_hunter_bow',
    name: text('equipment.demon_hunter_bow.name'),
    slot: 'weapon',
    rarity: 'rare',
    allowedClasses: ['archer'],
    stats: { atk: 6 },
    weaponVisual: 'bow',
    onHitStatus: { type: 'marked', duration: 4 },
    conditionUnlocks: [{ key: 'condition:marked', scope: 'self' }],
    description: textList(['equipment.desc.atk6', 'equipment.desc.markedOnHit']),
  },
  {
    id: 'restoration_wand',
    name: text('equipment.restoration_wand.name'),
    slot: 'weapon',
    rarity: 'uncommon',
    allowedClasses: ['support'],
    stats: { atk: 3, attackCooldownDelta: -0.1 },
    weaponVisual: 'wand',
    description: textList(['equipment.desc.atk3', 'equipment.desc.attackRecoveryMinus01']),
  },
  {
    id: 'wasteland_shield',
    name: text('equipment.wasteland_shield.name'),
    slot: 'weapon',
    rarity: 'rare',
    allowedClasses: ['warrior'],
    stats: is3D ? { atk: 3, def: 4 } : { atk: 4, def: 15 },
    weaponVisual: 'shield_blade',
    startStatus: { target: 'self', type: 'shield', ...wastelandBarrier },
    conditionUnlocks: [{ key: 'condition:shielded_ally', scope: 'party' }],
    description: is3D
      ? [...textList(['equipment.desc.atk3', 'equipment.desc.def4']), textf('equipment.desc.startBarrier', wastelandBarrier)]
      : textList(['equipment.desc.atk4', 'equipment.desc.def15', 'equipment.desc.startShield']),
  },
  {
    id: 'leather_jerkin',
    name: text('equipment.leather_jerkin.name'),
    slot: 'armor',
    rarity: 'common',
    allowedClasses: [...LIGHT_CLASSES],
    armorWeight: 'light',
    stats: { hp: 15, def: 2, attackCooldownDelta: -0.1 },
    description: textList(['equipment.desc.hp15', 'equipment.desc.def2', 'equipment.desc.attackRecoveryMinus01']),
  },
  {
    id: 'scale_mail',
    name: text('equipment.scale_mail.name'),
    slot: 'armor',
    rarity: 'uncommon',
    allowedClasses: [...ALL_CLASSES],
    armorWeight: 'medium',
    stats: { hp: 25, def: 6 },
    maxIncomingDamage: 15,
    description: textList(['equipment.desc.hp25', 'equipment.desc.def6', 'equipment.desc.damageCap15']),
  },
  {
    id: 'sage_cloak',
    name: text('equipment.sage_cloak.name'),
    slot: 'armor',
    rarity: 'uncommon',
    allowedClasses: ['support', 'mage'],
    armorWeight: 'light',
    stats: { hp: 20, def: 4 },
    relicEffect: { selfHealOnSkillUse: 5 },
    description: textList(['equipment.desc.hp20', 'equipment.desc.def4', 'equipment.desc.selfHealOnSkillUse5']),
  },
  {
    id: 'bloodstone',
    name: text('equipment.bloodstone.name'),
    slot: 'relic',
    rarity: 'uncommon',
    allowedClasses: [...ALL_CLASSES],
    stats: {},
    relicEffect: { killHeal: 10 },
    description: textList(['equipment.desc.killHeal10']),
  },
  {
    id: 'speed_rune',
    name: text('equipment.speed_rune.name'),
    slot: 'relic',
    rarity: 'uncommon',
    allowedClasses: [...ALL_CLASSES],
    stats: {},
    skillCooldownDelta: -1,
    description: textList(['equipment.desc.skillRecoveryMinus1']),
  },
  {
    id: 'hunter_sigil',
    name: text('equipment.hunter_sigil.name'),
    slot: 'relic',
    rarity: 'rare',
    allowedClasses: [...ALL_CLASSES],
    stats: {},
    relicEffect: {
      bonusDamageVsStatuses: { statuses: ['marked', 'poison'], multiplier: 1.1 },
    },
    description: textList(['equipment.desc.bonusVsMarkedPoison']),
  },
];

const EQUIPMENT_BY_ID = new Map(EQUIPMENT_ITEMS.map(item => [item.id, item]));

const RARITY_PRIORITY: Record<EquipmentRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
};

const NODE_RARITY_POOLS: Record<'story' | 'side' | 'boss' | 'farm', EquipmentRarity[]> = {
  story: ['common', 'uncommon', 'rare'],
  side: ['common', 'uncommon'],
  boss: ['uncommon', 'rare'],
  farm: ['common', 'uncommon'],
};

const NODE_LOOT_COUNTS: Record<'story' | 'side' | 'boss' | 'farm', number> = {
  story: 2,
  side: 2,
  boss: 3,
  farm: 1,
};

export function createEmptyLoadout(): EquipmentLoadout {
  return { weapon: null, armor: null, relic: null };
}

export function getEquipmentItem(itemId: string | null | undefined): EquipmentItem | null {
  if (!itemId) return null;
  return EQUIPMENT_BY_ID.get(itemId) ?? null;
}

export function getEquipmentVisual(loadout?: EquipmentLoadout): EquipmentVisualComponent | undefined {
  if (!loadout || !(loadout.armor || loadout.weapon || loadout.relic)) return;
  return {
    loadout: { ...loadout },
    weaponStyle: getEquipmentItem(loadout.weapon)?.weaponVisual,
    armorWeight: getEquipmentItem(loadout.armor)?.armorWeight,
  };
}

export function getEquipmentItems(itemIds: Array<string | null | undefined>): EquipmentItem[] {
  return itemIds
    .map(itemId => getEquipmentItem(itemId))
    .filter((item): item is EquipmentItem => !!item);
}

export function canEquipItem(item: EquipmentItem, characterClass: CharacterClass, charId?: string): boolean {
  return (!item.boundHero || item.boundHero === charId) && item.allowedClasses.includes(characterClass);
}

const prices: Record<EquipmentRarity, number> = { common: 36, uncommon: 64, rare: 110 };

export function marketPrice(item: EquipmentItem, trade: 'buy' | 'sell', fame = 0, tikhon = false) {
  if (item.origin === 'trial' || item.origin === 'mastery') return null;
  if (trade === 'sell') return item.origin === 'merchant' ? null : prices[item.rarity] / 2;
  if (item.id === 'wasteland_shield' || item.id === 'scale_mail') return null;
  return purchasePrice(item.price ?? prices[item.rarity], fame, tikhon);
}

export function merchantStock() {
  return EQUIPMENT_ITEMS.filter(item => marketPrice(item, 'buy') !== null);
}

function getEquippedItemIds(loadout: EquipmentLoadout): string[] {
  return [loadout.weapon, loadout.armor, loadout.relic].filter((itemId): itemId is string => !!itemId);
}

export function effectiveSkillCooldown(base: number, items: EquipmentItem[]): number {
  const delta = items.reduce((total, item) => total + (item.skillCooldownDelta ?? 0), 0);
  return delta ? Math.max(1, base + delta) : base;
}

export function applyEquipmentStats(
  base: EffectiveEquipmentStats,
  items: EquipmentItem[],
): EffectiveEquipmentStats {
  return items.reduce<EffectiveEquipmentStats>((acc, item) => ({
    atk: acc.atk + (item.stats.atk ?? 0),
    def: acc.def + (item.stats.def ?? 0),
    maxHp: acc.maxHp + (item.stats.hp ?? 0),
    attackCooldown: Math.max(0.4, acc.attackCooldown + (item.stats.attackCooldownDelta ?? 0)),
  }), { ...base });
}

export function findItemOwner(states: CharacterLoadoutState[], itemId: string): string | null {
  for (const state of states) {
    if (getEquippedItemIds(state.equipment).includes(itemId)) {
      return state.id;
    }
  }
  return null;
}

export function listCompatibleItems(
  slot: EquipmentSlot,
  characterClass: CharacterClass,
  ownedItemIds: string[],
  states: CharacterLoadoutState[],
  currentCharId: string,
): EquipmentItem[] {
  const currentState = states.find(state => state.id === currentCharId);
  return ownedItemIds
    .map(itemId => EQUIPMENT_BY_ID.get(itemId))
    .filter((item): item is EquipmentItem => !!item)
    .filter(item => item.slot === slot && canEquipItem(item, characterClass, currentCharId))
    .filter(item => {
      const owner = findItemOwner(states, item.id);
      if (!owner) return true;
      return owner === currentCharId && currentState !== undefined;
    })
    .sort(compareEquipmentItems);
}

export function getConditionUnlockKeys(
  items: EquipmentItem[],
  scope: EquipmentConditionUnlock['scope'] | 'any' = 'any',
): string[] {
  return items.flatMap(item =>
    (item.conditionUnlocks ?? [])
      .filter(unlock => scope === 'any' || unlock.scope === scope)
      .map(unlock => unlock.key),
  );
}

function getSpecialFeatureKeys(item: EquipmentItem): string[] {
  const keys: string[] = [];
  if (item.startStatus) keys.push(`start:${item.startStatus.type}`);
  if (item.onHitStatus) keys.push(`hit:${item.onHitStatus.type}`);
  if (item.maxIncomingDamage !== undefined) keys.push(`cap:${item.maxIncomingDamage}`);
  if (item.conditionUnlocks?.length) {
    item.conditionUnlocks.forEach(unlock => keys.push(`unlock:${unlock.scope}:${unlock.key}`));
  }
  if (item.skillCooldownDelta !== undefined) keys.push(`skill_cd:${item.skillCooldownDelta}`);
  if (item.relicEffect?.killHeal) keys.push(`relic:kill_heal:${item.relicEffect.killHeal}`);
  if (item.relicEffect?.selfHealOnSkillUse) keys.push(`relic:self_heal:${item.relicEffect.selfHealOnSkillUse}`);
  if (item.relicEffect?.bonusDamageVsStatuses) {
    const effect = item.relicEffect.bonusDamageVsStatuses;
    keys.push(`relic:bonus_vs:${effect.statuses.join(',')}:${effect.multiplier}`);
  }
  return keys.sort();
}

export function isObviousEquipmentUpgrade(candidate: EquipmentItem, current: EquipmentItem | null): boolean {
  if (!current) return true;
  if (candidate.slot !== current.slot) return false;

  const candidateAtk = candidate.stats.atk ?? 0;
  const currentAtk = current.stats.atk ?? 0;
  const candidateDef = candidate.stats.def ?? 0;
  const currentDef = current.stats.def ?? 0;
  const candidateHp = candidate.stats.hp ?? 0;
  const currentHp = current.stats.hp ?? 0;
  const candidateAttackCd = candidate.stats.attackCooldownDelta ?? 0;
  const currentAttackCd = current.stats.attackCooldownDelta ?? 0;
  const candidateSkillCd = candidate.skillCooldownDelta ?? 0;
  const currentSkillCd = current.skillCooldownDelta ?? 0;

  const hasNoRegression =
    candidateAtk >= currentAtk &&
    candidateDef >= currentDef &&
    candidateHp >= currentHp &&
    candidateAttackCd <= currentAttackCd &&
    candidateSkillCd <= currentSkillCd;
  if (!hasNoRegression) return false;

  const currentKeys = getSpecialFeatureKeys(current);
  const candidateKeys = getSpecialFeatureKeys(candidate);
  if (!currentKeys.every(key => candidateKeys.includes(key))) return false;

  const hasNumericGain =
    candidateAtk > currentAtk ||
    candidateDef > currentDef ||
    candidateHp > currentHp ||
    candidateAttackCd < currentAttackCd ||
    candidateSkillCd < currentSkillCd;
  const hasExtraFeature = candidateKeys.some(key => !currentKeys.includes(key));
  return hasNumericGain || hasExtraFeature;
}

export function findBestObviousEquipmentUpgrade(
  current: EquipmentItem | null,
  candidates: EquipmentItem[],
): EquipmentItem | null {
  return candidates
    .filter(candidate => isObviousEquipmentUpgrade(candidate, current))
    .sort(compareEquipmentItems)[0] ?? null;
}

function compareEquipmentItems(a: EquipmentItem, b: EquipmentItem): number {
  return RARITY_PRIORITY[b.rarity] - RARITY_PRIORITY[a.rarity] || a.name.localeCompare(b.name, 'ru');
}

export function rollLootItems(params: LootRollParams): EquipmentItem[] {
  const random = params.random ?? Math.random;
  const nodeType = params.nodeType ?? 'story';
  const count = NODE_LOOT_COUNTS[nodeType];
  const rarityPool = NODE_RARITY_POOLS[nodeType];
  const guaranteed = nodeType === 'boss';
  if (!guaranteed && random() >= 0.3) return [];

  const ownedIds = new Set(params.ownedItemIds);
  const compatiblePool = EQUIPMENT_ITEMS
    .filter(item => !item.origin)
    .filter(item => !ownedIds.has(item.id))
    .filter(item => item.allowedClasses.some(charClass => params.rosterClasses.includes(charClass)))
    .filter(item => rarityPool.includes(item.rarity));

  if (compatiblePool.length === 0) return [];

  const rankedPool = [...compatiblePool].sort(compareEquipmentItems);
  const result: EquipmentItem[] = [];
  const mutablePool = [...rankedPool];
  while (result.length < count && mutablePool.length > 0) {
    const rarityIndex = Math.min(
      Math.floor(random() * rarityPool.length),
      rarityPool.length - 1,
    );
    const wantedRarity = rarityPool[rarityIndex];
    const poolIndex = mutablePool.findIndex(item => item.rarity === wantedRarity);
    const actualIndex = poolIndex >= 0 ? poolIndex : 0;
    result.push(mutablePool.splice(actualIndex, 1)[0]);
  }

  return result;
}

export function getItemStatSummary(item: EquipmentItem): string[] {
  return [...item.description];
}
