import { blueprint, forgeLimit, forgePrice, setDesigns, validPlan, type Blueprint } from './forging';
import { AttackType, CharacterClass } from './components';
import { oilReward, purchasePrice } from './commerce';
import { is3D } from '../editionMode';
import { masteryStats } from './artifacts';
import {
  canUnlock,
  applyNodeBonus,
  getBranchAscensionCost,
  getBranchAscensionStatus,
  MAX_BRANCH_ASCENSION_STEPS,
  getTree,
  normalizeBranchAscension,
  normalizeUnlockedNodes,
  setSkillTreeStateProvider,
  type BranchAscensionStatus,
  type SkillNode,
} from './skillTree';
import {
  applyEquipmentStats,
  canEquipItem,
  createEmptyLoadout,
  EquipmentItem,
  EquipmentSlot,
  EquipmentLoadout,
  findBestObviousEquipmentUpgrade,
  getConditionUnlockKeys,
  getEquipmentItem,
  getEquipmentItems,
  marketPrice,
} from './equipment';
import { ROSTER_STORAGE_KEY } from './storageRegistry';
import { text, textf } from '../content/texts';
import { buildWorkshopAttentionState, type WorkshopAttentionState } from './workshopAttention';

export interface CharacterDef {
  id: string;
  name: string;
  color: number;
  characterClass: CharacterClass;
  attackType: AttackType;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseCd: number;
  unlockAfterLevel: number; // 0 = с самого начала, -1 = только через найм
  recruitCost?: number;
  hpPerLevel: number;
  atkPerLevel: number;
  defPerLevel: number;
  passiveName: string;
  passiveDesc: string;
  quote: string;
}

export interface CharacterState {
  id: string;
  level: number;
  xp: number;
  maxHp: number;
  atk: number;
  def: number;
  cd: number;
  unlocked: boolean;
  skillPoints: number;
  unlockedNodes: string[];
  orphanedUnlockedNodes?: string[];
  branchAscension: Record<string, number>;
  equipment: EquipmentLoadout;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface RosterSaveData {
  plans?: Blueprint[];
  workshopNews?: boolean;
  oilDelivered?: boolean;
  states: CharacterState[];
  inventory: string[];
  essence: number;
  automationUnlocked?: boolean;
  firstAutoWinShown?: boolean;
  firstEditorTutorialSeen?: boolean;
  skillAutomationLessonSeen?: boolean;
  firstOrderConfirmed?: boolean;
  targetPriorityLessonSeen?: boolean;
  reactiveHealLessonSeen?: boolean;
  speedHotkeysLessonSeen?: boolean;
  consecutiveLossesByLevel?: Record<number, number>;
}

export interface CharacterCombatStatsView {
  atk: number;
  def: number;
  maxHp: number;
  attackCooldown: number;
}

export interface OwnedItemContext {
  item: EquipmentItem;
  ownerId: string | null;
  canEquip: boolean;
  isEquippedByChar: boolean;
  reason: string | null;
}

export type WorkshopActionableSection = 'characters' | 'skills' | 'equipment';

export interface WorkshopActionableState {
  charId: string;
  charName: string;
  section: WorkshopActionableSection;
  kind: 'skill' | 'equipment';
  label: string;
  description: string;
  nodeId?: string;
  slot?: EquipmentSlot;
  itemId?: string;
  itemName?: string;
}

export interface PartyTelemetryHeroSnapshot {
  charId: string;
  level: number;
}

export interface PartyTelemetrySnapshot {
  participants: PartyTelemetryHeroSnapshot[];
  ownedRecruitIds: string[];
  branchDepths: Record<string, Record<string, number>>;
  branchAscension: Record<string, Record<string, number>>;
}

const STORAGE_KEY = ROSTER_STORAGE_KEY;
const CLASS_LABELS: Record<CharacterClass, string> = {
  archer: text('hero.archer.class'),
  support: text('hero.healer.class'),
  mage: text('hero.zara.class'),
  warrior: text('hero.paladin.class'),
};
const OWNER_LABELS: Record<string, string> = {
  archer: text('equipment.owner.archer'),
  healer: text('equipment.owner.healer'),
  paladin: text('equipment.owner.paladin'),
  zara: text('equipment.owner.zara'),
  kaios: text('equipment.owner.kaios'),
  grim: text('equipment.owner.grim'),
};
const EQUIPMENT_SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: text('equipment.slot.weapon'),
  armor: text('equipment.slot.armor'),
  relic: text('equipment.slot.relic'),
};
const EQUIPMENT_SLOT_ORDER: EquipmentSlot[] = ['weapon', 'armor', 'relic'];

export const CHARACTER_DEFS: CharacterDef[] = [
  {
    id: 'archer',
    name: text('hero.archer.name'),
    color: 0x3498db,
    characterClass: 'archer',
    attackType: 'ranged',
    baseHp: 200,
    baseAtk: 12,
    baseDef: 8,
    baseCd: 1.2,
    unlockAfterLevel: 0,
    hpPerLevel: 15,
    atkPerLevel: 1.5,
    defPerLevel: 0.5,
    passiveName: text('hero.archer.passive.name'),
    passiveDesc: text('hero.archer.passive.desc'),
    quote: text('hero.archer.quote'),
  },
  {
    id: 'healer',
    name: text('hero.healer.name'),
    color: 0x2ecc71,
    characterClass: 'support',
    attackType: 'magic',
    baseHp: 80,
    baseAtk: 5,
    baseDef: 3,
    baseCd: 2.0,
    unlockAfterLevel: 1,
    hpPerLevel: 8,
    atkPerLevel: 0.5,
    defPerLevel: 0.5,
    passiveName: text('hero.healer.passive.name'),
    passiveDesc: text('hero.healer.passive.desc'),
    quote: text('hero.healer.quote'),
  },
  {
    id: 'paladin',
    name: text('hero.paladin.name'),
    color: 0xf39c12,
    characterClass: 'warrior',
    attackType: 'melee',
    baseHp: 300,
    baseAtk: 8,
    baseDef: 20,
    baseCd: 1.8,
    unlockAfterLevel: 3,
    hpPerLevel: 25,
    atkPerLevel: 0.5,
    defPerLevel: 2.0,
    passiveName: text('hero.paladin.passive.name'),
    passiveDesc: text('hero.paladin.passive.desc'),
    quote: text('hero.paladin.quote'),
  },
  {
    id: 'zara',
    name: text('hero.zara.name'),
    color: 0xd35454,
    characterClass: 'mage',
    attackType: 'magic',
    baseHp: 110,
    baseAtk: 18,
    baseDef: 4,
    baseCd: 1.9,
    unlockAfterLevel: -1,
    recruitCost: 80,
    hpPerLevel: 10,
    atkPerLevel: 2,
    defPerLevel: 0.4,
    passiveName: text('hero.zara.passive.name'),
    passiveDesc: text('hero.zara.passive.desc'),
    quote: text('hero.zara.quote'),
  },
  {
    id: 'kaios',
    name: text('hero.kaios.name'),
    color: 0xb33939,
    characterClass: 'warrior',
    attackType: 'melee',
    baseHp: 240,
    baseAtk: 20,
    baseDef: 6,
    baseCd: 1.4,
    unlockAfterLevel: -1,
    recruitCost: 90,
    hpPerLevel: 18,
    atkPerLevel: 2.2,
    defPerLevel: 0.6,
    passiveName: text('hero.kaios.passive.name'),
    passiveDesc: text('hero.kaios.passive.desc'),
    quote: text('hero.kaios.quote'),
  },
  {
    id: 'grim',
    name: text('hero.grim.name'),
    color: 0x6c5ce7,
    characterClass: 'support',
    attackType: 'magic',
    baseHp: 140,
    baseAtk: 11,
    baseDef: 8,
    baseCd: 1.8,
    unlockAfterLevel: -1,
    recruitCost: 100,
    hpPerLevel: 14,
    atkPerLevel: 1.2,
    defPerLevel: 1,
    passiveName: text('hero.grim.passive.name'),
    passiveDesc: text('hero.grim.passive.desc'),
    quote: text('hero.grim.quote'),
  },
];

export class Roster {
  private states: Map<string, CharacterState> = new Map();
  private inventory: string[] = [];
  private plans: Blueprint[] = [];
  private workshopNews = false;

  hasWorkshopNews() { return this.workshopNews; }
  readWorkshopNews() {
    if (!this.workshopNews) return;
    this.workshopNews = false;
    this.save();
  }
  getDefs() {
    return this.plans.length ? [...CHARACTER_DEFS, ...this.plans.map((plan,i) => blueprint(plan,i+1).def)] : CHARACTER_DEFS;
  }
  getPlans(): readonly Blueprint[] { return this.plans; }

  assemble(plan: Blueprint) {
    if (!validPlan(plan) || this.plans.length >= forgeLimit || this.essence < forgePrice) return null;
    this.plans.push({...plan});
    this.essence -= forgePrice;
    setDesigns(this.plans);
    const {def} = blueprint(plan,this.plans.length);
    this.states.set(def.id, {
      id:def.id, level:8, xp:0, maxHp:def.baseHp, atk:def.baseAtk, def:def.baseDef, cd:def.baseCd,
      unlocked:true, skillPoints:5, unlockedNodes:[],branchAscension:{},equipment:createEmptyLoadout(),
    });
    this.workshopNews = true;
    this.save();
    return def;
  }
  private essence = 0;
  private oilDelivered = false;
  private automationUnlocked = false;
  private firstAutoWinShown = false;
  private firstEditorTutorialSeen = false;
  private skillAutomationLessonSeen = false;
  private firstOrderConfirmed = false;
  private targetPriorityLessonSeen = false;
  private reactiveHealLessonSeen = false;
  private speedHotkeysLessonSeen = false;
  // Sprint 52.2 (F-53/F-32): consecutive losses per level — Progression/Profile domain
  // state. Инкрементируется при проигрыше на уровне, сбрасывается при победе. Persist-ится
  // в automate_rpg_roster_v1 (owner: Progression/Profile). Не вводит mandatory grind gate —
  // только меняет CTA hint при 2+ loss-streak. Decision-log 2026-06-25.
  private consecutiveLossesByLevel: Record<number, number> = {};

  constructor(private storage?: StorageLike) {
    this.reset(true);
    this.load();
  }

  reset(skipSave = false) {
    this.states.clear();
    this.plans = [];
    if (is3D) setDesigns([]);
    this.workshopNews = false;
    this.inventory = [];
    this.essence = 0;
    this.oilDelivered = false;
    this.automationUnlocked = false;
    this.firstAutoWinShown = false;
    this.firstEditorTutorialSeen = false;
    this.skillAutomationLessonSeen = false;
    this.firstOrderConfirmed = false;
    this.targetPriorityLessonSeen = false;
    this.reactiveHealLessonSeen = false;
    this.speedHotkeysLessonSeen = false;
    this.consecutiveLossesByLevel = {};
    for (const def of CHARACTER_DEFS) {
      this.states.set(def.id, {
        id: def.id,
        level: 1,
        xp: 0,
        maxHp: def.baseHp,
        atk: def.baseAtk,
        def: def.baseDef,
        cd: def.baseCd,
        unlocked: def.unlockAfterLevel === 0,
        skillPoints: 0,
        unlockedNodes: [],
        orphanedUnlockedNodes: [],
        branchAscension: {},
        equipment: createEmptyLoadout(),
      });
    }
    if (!skipSave) this.save();
  }

  getState(id: string): CharacterState | undefined {
    return this.states.get(id);
  }

  getDef(id: string): CharacterDef | undefined {
    return this.getDefs().find(d => d.id === id);
  }

  hasSavedProfile(): boolean {
    return Boolean(this.storage?.getItem(STORAGE_KEY));
  }

  getUnlocked(): CharacterState[] {
    return Array.from(this.states.values()).filter(s => s.unlocked);
  }

  getRecruitable(): CharacterDef[] {
    return CHARACTER_DEFS.filter(def => typeof def.recruitCost === 'number');
  }

  // Персонажи, которых нужно разблокировать после победы на этом уровне
  getToUnlock(completedLevel: number): CharacterDef[] {
    return CHARACTER_DEFS.filter(
      d => d.unlockAfterLevel === completedLevel && d.unlockAfterLevel >= 0 && !this.states.get(d.id)?.unlocked
    );
  }

  unlock(id: string): void {
    const state = this.states.get(id);
    if (state) {
      state.unlocked = true;
      this.workshopNews = true;
      this.save();
    }
  }

  getEssence(): number {
    return this.essence;
  }

  isAutomationUnlocked(): boolean {
    return this.automationUnlocked;
  }

  hasSeenFirstAutoWin(): boolean {
    return this.firstAutoWinShown;
  }

  hasSeenFirstEditorTutorial(): boolean {
    return this.hasSeenSkillAutomationLesson();
  }

  hasSeenSkillAutomationLesson(): boolean {
    return this.skillAutomationLessonSeen;
  }

  hasConfirmedFirstOrder(): boolean {
    return this.firstOrderConfirmed;
  }

  hasSeenTargetPriorityLesson(): boolean {
    return this.targetPriorityLessonSeen;
  }

  hasSeenReactiveHealLesson(): boolean {
    return this.reactiveHealLessonSeen;
  }

  markFirstAutoWinShown(): boolean {
    if (this.firstAutoWinShown) return false;
    this.firstAutoWinShown = true;
    this.save();
    return true;
  }

  markFirstEditorTutorialSeen(): boolean {
    return this.markSkillAutomationLessonSeen();
  }

  markSkillAutomationLessonSeen(): boolean {
    if (this.skillAutomationLessonSeen) return false;
    this.skillAutomationLessonSeen = true;
    this.firstEditorTutorialSeen = true;
    this.save();
    return true;
  }

  markFirstOrderConfirmed(): boolean {
    if (this.firstOrderConfirmed) return false;
    this.firstOrderConfirmed = true;
    this.skillAutomationLessonSeen = true;
    this.firstEditorTutorialSeen = true;
    this.save();
    return true;
  }

  markTargetPriorityLessonSeen(): boolean {
    if (this.targetPriorityLessonSeen) return false;
    this.targetPriorityLessonSeen = true;
    this.save();
    return true;
  }

  markReactiveHealLessonSeen(): boolean {
    if (this.reactiveHealLessonSeen) return false;
    this.reactiveHealLessonSeen = true;
    this.save();
    return true;
  }

  hasSeenSpeedHotkeysLesson(): boolean {
    return this.speedHotkeysLessonSeen;
  }

  markSpeedHotkeysLessonSeen(): boolean {
    if (this.speedHotkeysLessonSeen) return false;
    this.speedHotkeysLessonSeen = true;
    this.save();
    return true;
  }

  unlockAutomation(): boolean {
    if (this.automationUnlocked) return false;
    this.automationUnlocked = true;
    this.save();
    return true;
  }

  // Sprint 52.2 (F-53/F-32): loss-streak tracking — Progression/Profile domain state.
  recordLoss(levelId: number): void {
    const current = this.consecutiveLossesByLevel[levelId] ?? 0;
    this.consecutiveLossesByLevel[levelId] = current + 1;
    this.save();
  }

  recordVictory(levelId: number): void {
    if (this.consecutiveLossesByLevel[levelId]) {
      delete this.consecutiveLossesByLevel[levelId];
      this.save();
    }
  }

  getConsecutiveLosses(levelId: number): number {
    return this.consecutiveLossesByLevel[levelId] ?? 0;
  }

  addEssence(amount: number): number {
    if (amount <= 0) return this.essence;
    this.essence += amount;
    this.save();
    return this.essence;
  }

  spendEssence(amount: number): boolean {
    if (amount < 0 || this.essence < amount) return false;
    this.essence -= amount;
    this.save();
    return true;
  }

  hasDeliveredOil() {
    return this.oilDelivered;
  }

  deliverOil(found: boolean) {
    if (!found || this.oilDelivered) return false;
    this.oilDelivered = true;
    this.essence += oilReward;
    this.save();
    return true;
  }

  recruit(id: string, fame = 0): boolean {
    const state = this.states.get(id);
    const def = this.getDef(id);
    if (!state || !def?.recruitCost || state.unlocked) return false;
    const price = purchasePrice(def.recruitCost, fame);
    if (this.essence < price) return false;
    this.essence -= price;
    state.unlocked = true;
    this.workshopNews = true;
    this.save();
    return true;
  }

  // Порог XP для повышения уровня: 100 * level^1.5
  xpThreshold(level: number): number {
    return Math.floor(100 * Math.pow(level, 1.5));
  }

  // Начисляет XP; возвращает true если персонаж достиг порога
  addXp(id: string, amount: number): boolean {
    const state = this.states.get(id);
    if (!state) return false;
    state.xp += amount;
    this.save();
    return state.xp >= this.xpThreshold(state.level);
  }

  // Повышает уровень, применяет базовые прибавки статов, начисляет 1 очко скиллов
  levelUp(id: string): { newLevel: number; hpGain: number; atkGain: number; defGain: number } | null {
    const state = this.states.get(id);
    const def = this.getDef(id);
    if (!state || !def || state.xp < this.xpThreshold(state.level)) return null;

    state.xp -= this.xpThreshold(state.level);
    state.level++;
    state.skillPoints++;
    this.workshopNews = true;

    const hpGain = def.hpPerLevel;
    const atkGain = def.atkPerLevel;
    const defGain = def.defPerLevel;
    state.maxHp += hpGain;
    state.atk += atkGain;
    state.def += defGain;
    this.save();

    return { newLevel: state.level, hpGain, atkGain, defGain };
  }

  // Тратит очко скилла на узел дерева; возвращает true при успехе
  unlockSkillNode(charId: string, nodeId: string): boolean {
    const state = this.states.get(charId);
    if (!state) return false;
    const tree = getTree(charId);
    const node = tree?.branches.flatMap(branch => branch.nodes).find(candidate => candidate.id === nodeId);
    if (!canUnlock(state, nodeId)) return false;
    state.skillPoints -= node?.cost.skillPoints ?? 1;
    state.unlockedNodes.push(nodeId);
    applyNodeBonus(state, nodeId);
    this.save();
    return true;
  }

  getBranchAscensionStatus(charId: string, branchId: string): BranchAscensionStatus | null {
    const state = this.states.get(charId);
    if (!state) return null;
    return getBranchAscensionStatus(state, branchId, this.essence);
  }

  getBranchAscensionStep(charId: string, branchId: string): number {
    const state = this.states.get(charId);
    if (!state) return 0;
    return normalizeBranchAscension(charId, state.branchAscension)[branchId] ?? 0;
  }

  ascendBranch(charId: string, branchId: string): boolean {
    const state = this.states.get(charId);
    if (!state) return false;

    const status = getBranchAscensionStatus(state, branchId, this.essence);
    if (!status?.canPurchase) return false;

    const cost = getBranchAscensionCost(status.step);
    if (cost === null || this.essence < cost) return false;

    this.essence -= cost;
    state.branchAscension = {
      ...normalizeBranchAscension(charId, state.branchAscension),
      [branchId]: status.step + 1,
    };
    this.grantMasteryRelic(state);
    this.save();
    return true;
  }

  private grantMasteryRelic(state: CharacterState) {
    if (!is3D || !state.unlocked || !Object.values(state.branchAscension).includes(MAX_BRANCH_ASCENSION_STEPS)) return;
    const item = getEquipmentItem('master_' + state.id);
    if (item && !this.hasItem(item.id)) this.inventory.push(item.id);
  }

  // Суммарное кол-во непотраченных очков по всем разблокированным персонажам
  totalPendingSkillPoints(): number {
    let total = 0;
    for (const s of this.states.values()) {
      if (s.unlocked) total += s.skillPoints;
    }
    return total;
  }

  getRecruitOpportunity(): CharacterDef | null {
    return this.getRecruitable().find((recruit) => {
      const state = this.getState(recruit.id);
      return !state?.unlocked && (recruit.recruitCost ?? 0) <= this.essence;
    }) ?? null;
  }

  getOwnedItemIds(): string[] {
    return [...this.inventory];
  }

  getOwnedItems(): EquipmentItem[] {
    return this.inventory
      .map(itemId => getEquipmentItem(itemId))
      .filter((item): item is EquipmentItem => !!item);
  }

  getOwnedItemsForCharacter(charId: string): OwnedItemContext[] {
    const def = this.getDef(charId);
    if (!def) return [];

    return this.getOwnedItems().map(item => {
      const ownerId = this.getItemOwner(item.id);
      const isEquippedByChar = ownerId === charId;
      const classAllowed = canEquipItem(item, def.characterClass, charId);

      let reason: string | null = null;
      if (!classAllowed && item.boundHero) {
        reason = textf('equipment.reason.boundHero', { name: this.getDef(item.boundHero)?.name ?? item.boundHero });
      } else if (!classAllowed) {
        reason = textf('equipment.reason.classOnly', {
          classes: item.allowedClasses.map(characterClass => CLASS_LABELS[characterClass]).join(' / '),
        });
      } else if (ownerId && ownerId !== charId) {
        reason = textf('equipment.reason.equippedBy', {
          owner: OWNER_LABELS[ownerId] ?? this.getDef(ownerId)?.name ?? ownerId,
        });
      }

      return {
        item,
        ownerId,
        canEquip: classAllowed && (!ownerId || ownerId === charId),
        isEquippedByChar,
        reason,
      };
    });
  }

  hasItem(itemId: string): boolean {
    return this.inventory.includes(itemId);
  }

  tradeItem(itemId: string, operation: 'buy' | 'sell', fame = 0, tikhon = false) {
    const item = getEquipmentItem(itemId);
    if (!is3D || !item || this.getItemOwner(itemId)) return false;
    if (tikhon && !this.oilDelivered) return false;
    const price = marketPrice(item, operation, fame, tikhon);
    if (price === null) return false;
    if (operation === 'buy') {
      if (this.hasItem(itemId) || this.essence < price) return false;
      this.essence -= price;
      this.inventory.push(itemId);
    } else {
      if (!this.hasItem(itemId)) return false;
      this.inventory = this.inventory.filter(id => id !== itemId);
      this.essence += price;
    }
    this.save();
    return true;
  }

  addItem(itemId: string): boolean {
    const item = getEquipmentItem(itemId);
    if (!item || this.inventory.includes(itemId)) return false;
    this.workshopNews = true;
    this.inventory.push(itemId);
    this.save();
    return true;
  }

  getEquippedItems(charId: string): EquipmentItem[] {
    const state = this.states.get(charId);
    if (!state) return [];
    return getEquipmentItems([
      state.equipment.weapon,
      state.equipment.armor,
      state.equipment.relic,
    ]);
  }

  getEffectiveStats(charId: string): CharacterCombatStatsView | null {
    const state = this.states.get(charId);
    if (!state) return null;
    return applyEquipmentStats(is3D ? masteryStats(state) : {
      atk: state.atk,
      def: state.def,
      maxHp: state.maxHp,
      attackCooldown: state.cd,
    }, this.getEquippedItems(charId));
  }

  getItemOwner(itemId: string): string | null {
    for (const state of this.states.values()) {
      if (
        state.equipment.weapon === itemId ||
        state.equipment.armor === itemId ||
        state.equipment.relic === itemId
      ) {
        return state.id;
      }
    }
    return null;
  }

  setEquipment(charId: string, slot: keyof EquipmentLoadout, itemId: string | null): boolean {
    const state = this.states.get(charId);
    const def = this.getDef(charId);
    if (!state || !def) return false;

    if (itemId === null) {
      state.equipment[slot] = null;
      this.save();
      return true;
    }

    const item = getEquipmentItem(itemId);
    if (!item || item.slot !== slot) return false;
    if (!this.inventory.includes(itemId)) return false;
    if (!canEquipItem(item, def.characterClass, charId)) return false;

    const owner = this.getItemOwner(itemId);
    if (owner && owner !== charId) return false;

    state.equipment[slot] = itemId;
    this.save();
    return true;
  }

  hasEquipmentConditionUnlock(charId: string, key: string): boolean {
    const selfItems = this.getEquippedItems(charId);
    if (getConditionUnlockKeys(selfItems, 'self').includes(key)) return true;

    for (const state of this.states.values()) {
      if (!state.unlocked) continue;
      const items = this.getEquippedItems(state.id);
      if (getConditionUnlockKeys(items, 'party').includes(key)) return true;
    }

    return false;
  }

  getNextWorkshopActionable(): WorkshopActionableState | null {
    for (const state of this.getUnlocked()) {
      const skillAction = this.getSkillActionableForChar(state.id);
      if (skillAction) return skillAction;
    }

    for (const state of this.getUnlocked()) {
      const equipmentAction = this.getEquipmentActionableForChar(state.id);
      if (equipmentAction) return equipmentAction;
    }

    return null;
  }

  getWorkshopActionables(): WorkshopActionableState[] {
    const actions: WorkshopActionableState[] = [];
    for (const state of this.getUnlocked()) {
      const skillAction = this.getSkillActionableForChar(state.id);
      if (skillAction) actions.push(skillAction);
      const equipmentAction = this.getEquipmentActionableForChar(state.id);
      if (equipmentAction) actions.push(equipmentAction);
    }
    return actions;
  }

  getWorkshopAttentionState(): WorkshopAttentionState {
    return buildWorkshopAttentionState({
      heroes: this.getUnlocked().flatMap((state) => {
        const def = this.getDef(state.id);
        if (!def) return [];
        return [{
          charId: state.id,
          charName: def.name,
          unlocked: state.unlocked,
          skillPoints: state.skillPoints,
          equipmentItems: this.getOwnedItemsForCharacter(state.id).map(context => ({
            canEquip: context.canEquip,
            isEquippedByChar: context.isEquippedByChar,
          })),
        }];
      }),
    });
  }

  getPartyTelemetrySnapshot(participantCharIds: readonly string[]): PartyTelemetrySnapshot {
    const participantSet = new Set(participantCharIds);
    const participants = this.getUnlocked()
      .filter(state => participantSet.has(state.id))
      .map(state => ({ charId: state.id, level: state.level }));
    const ownedRecruitIds = this.getRecruitable()
      .filter(def => this.states.get(def.id)?.unlocked)
      .map(def => def.id);
    const branchDepths: Record<string, Record<string, number>> = {};
    const branchAscension: Record<string, Record<string, number>> = {};

    for (const state of this.getUnlocked()) {
      const tree = getTree(state.id);
      if (!tree) continue;

      const unlockedNodes = new Set(state.unlockedNodes);
      const depths: Record<string, number> = {};
      for (const branch of tree.branches) {
        depths[branch.id] = branch.nodes.reduce((maxDepth, node) => (
          unlockedNodes.has(node.id) ? Math.max(maxDepth, node.depth) : maxDepth
        ), 0);
      }
      branchDepths[state.id] = depths;

      const normalizedAscension = normalizeBranchAscension(state.id, state.branchAscension);
      if (Object.keys(normalizedAscension).length > 0) {
        branchAscension[state.id] = normalizedAscension;
      }
    }

    return {
      participants,
      ownedRecruitIds,
      branchDepths,
      branchAscension,
    };
  }

  private getSkillActionableForChar(charId: string): WorkshopActionableState | null {
    const state = this.getState(charId);
    const def = this.getDef(charId);
    const node = this.getFirstUnlockableSkillNode(charId);
    if (!state || !def || !node || state.skillPoints <= 0) return null;

    return {
      charId,
      charName: def.name,
      section: 'skills',
      kind: 'skill',
      label: textf('workshop.actionable.skillLabel', { hero: def.name, node: node.name }),
      description: textf('workshop.actionable.skillDescription', { hero: def.name, node: node.name }),
      nodeId: node.id,
    };
  }

  private getEquipmentActionableForChar(charId: string): WorkshopActionableState | null {
    const state = this.getState(charId);
    const def = this.getDef(charId);
    if (!state || !def) return null;

    const contexts = this.getOwnedItemsForCharacter(charId);
    for (const slot of EQUIPMENT_SLOT_ORDER) {
      const currentItem = getEquipmentItem(state.equipment[slot]);
      const candidates = contexts
        .filter((context) => context.item.slot === slot && context.canEquip && !context.isEquippedByChar)
        .map((context) => context.item);
      const bestUpgrade = findBestObviousEquipmentUpgrade(currentItem, candidates);
      if (!bestUpgrade) continue;

      return {
        charId,
        charName: def.name,
        section: 'equipment',
        kind: 'equipment',
        label: textf('workshop.actionable.equipmentLabel', {
          hero: def.name,
          slot: EQUIPMENT_SLOT_LABELS[slot],
          item: bestUpgrade.name,
        }),
        description: textf('workshop.actionable.equipmentDescription', {
          hero: def.name,
          item: bestUpgrade.name,
          slot: EQUIPMENT_SLOT_LABELS[slot],
        }),
        slot,
        itemId: bestUpgrade.id,
        itemName: bestUpgrade.name,
      };
    }

    return null;
  }

  private getFirstUnlockableSkillNode(charId: string): SkillNode | null {
    const state = this.getState(charId);
    const tree = getTree(charId);
    if (!state || !tree || state.skillPoints <= 0) return null;

    for (const branch of tree.branches) {
      for (const node of branch.nodes) {
        if (canUnlock(state, node.id)) return node;
      }
    }

    return null;
  }

  private load() {
    const raw = this.storage?.getItem(STORAGE_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as Partial<RosterSaveData>;
      if (!Array.isArray(parsed.states) || !Array.isArray(parsed.inventory)) return;

      this.workshopNews = parsed.workshopNews === true;
      if (Array.isArray(parsed.plans)) {
        this.plans = parsed.plans.filter(validPlan).slice(0,forgeLimit);
        setDesigns(this.plans);
      }
      const restoredStates = new Map<string, CharacterState>();
      for (const def of this.getDefs()) {
        const saved = parsed.states.find(state => state.id === def.id);
        const normalizedNodes = normalizeUnlockedNodes(def.id, saved?.unlockedNodes);
        restoredStates.set(def.id, {
          id: def.id,
          level: saved?.level ?? 1,
          xp: saved?.xp ?? 0,
          maxHp: saved?.maxHp ?? def.baseHp,
          atk: saved?.atk ?? def.baseAtk,
          def: saved?.def ?? def.baseDef,
          cd: saved?.cd ?? def.baseCd,
          unlocked: saved?.unlocked ?? def.unlockAfterLevel === 0,
          skillPoints: saved?.skillPoints ?? 0,
          unlockedNodes: normalizedNodes.unlockedNodes,
          orphanedUnlockedNodes: normalizedNodes.orphanedUnlockedNodes,
          branchAscension: normalizeBranchAscension(def.id, saved?.branchAscension),
          equipment: {
            weapon: getEquipmentItem(saved?.equipment?.weapon)?.slot === 'weapon' ? saved?.equipment?.weapon ?? null : null,
            armor: getEquipmentItem(saved?.equipment?.armor)?.slot === 'armor' ? saved?.equipment?.armor ?? null : null,
            relic: getEquipmentItem(saved?.equipment?.relic)?.slot === 'relic' ? saved?.equipment?.relic ?? null : null,
          },
        });
      }

      this.states = restoredStates;
      this.inventory = parsed.inventory.filter(itemId => !!getEquipmentItem(itemId));
      for (const state of restoredStates.values()) this.grantMasteryRelic(state);
      this.oilDelivered = parsed.oilDelivered === true;
      this.essence = typeof parsed.essence === 'number' ? parsed.essence : 0;
      this.automationUnlocked = this.resolveAutomationUnlocked(parsed, restoredStates);
      this.firstAutoWinShown = this.resolveFirstAutoWinShown(parsed, restoredStates);
      this.skillAutomationLessonSeen = this.resolveSkillAutomationLessonSeen(parsed, restoredStates);
      this.firstEditorTutorialSeen = this.skillAutomationLessonSeen;
      this.firstOrderConfirmed = this.resolveTutorialFlag(parsed.firstOrderConfirmed, parsed, restoredStates);
      this.targetPriorityLessonSeen = this.resolveTutorialFlag(parsed.targetPriorityLessonSeen, parsed, restoredStates);
      this.reactiveHealLessonSeen = this.resolveTutorialFlag(parsed.reactiveHealLessonSeen, parsed, restoredStates);
      this.speedHotkeysLessonSeen = typeof parsed.speedHotkeysLessonSeen === 'boolean' ? parsed.speedHotkeysLessonSeen : true;
      this.consecutiveLossesByLevel = this.resolveConsecutiveLossesByLevel(parsed);
    } catch {
      this.reset();
    }
  }

  private resolveAutomationUnlocked(
    parsed: Partial<RosterSaveData>,
    restoredStates: Map<string, CharacterState>,
  ): boolean {
    if (typeof parsed.automationUnlocked === 'boolean') {
      return parsed.automationUnlocked;
    }

    return Array.from(restoredStates.values()).some(state =>
      (state.id !== 'archer' && state.unlocked) ||
      state.level > 1 ||
      state.xp > 0 ||
      state.skillPoints > 0 ||
      state.unlockedNodes.length > 0,
    ) || this.inventory.length > 0 || this.essence > 0;
  }

  private resolveFirstAutoWinShown(
    parsed: Partial<RosterSaveData>,
    restoredStates: Map<string, CharacterState>,
  ): boolean {
    if (typeof parsed.firstAutoWinShown === 'boolean') {
      return parsed.firstAutoWinShown;
    }

    return this.resolveAutomationUnlocked(parsed, restoredStates);
  }

  private resolveSkillAutomationLessonSeen(
    parsed: Partial<RosterSaveData>,
    restoredStates: Map<string, CharacterState>,
  ): boolean {
    if (typeof parsed.skillAutomationLessonSeen === 'boolean') {
      return parsed.skillAutomationLessonSeen;
    }

    if (typeof parsed.firstEditorTutorialSeen === 'boolean') {
      return parsed.firstEditorTutorialSeen;
    }

    return this.resolveAutomationUnlocked(parsed, restoredStates);
  }

  private resolveTutorialFlag(
    value: boolean | undefined,
    parsed: Partial<RosterSaveData>,
    restoredStates: Map<string, CharacterState>,
  ): boolean {
    if (typeof value === 'boolean') return value;
    return this.resolveAutomationUnlocked(parsed, restoredStates);
  }

  private resolveConsecutiveLossesByLevel(parsed: Partial<RosterSaveData>): Record<number, number> {
    if (!parsed.consecutiveLossesByLevel || typeof parsed.consecutiveLossesByLevel !== 'object') {
      return {};
    }
    const result: Record<number, number> = {};
    for (const [key, value] of Object.entries(parsed.consecutiveLossesByLevel)) {
      const levelId = Number(key);
      if (Number.isFinite(levelId) && typeof value === 'number' && value > 0) {
        result[levelId] = value;
      }
    }
    return result;
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify({
      states: Array.from(this.states.values()),
      ...(this.plans.length ? { plans: this.plans } : {}),
      ...(this.workshopNews ? { workshopNews:true } : {}),
      inventory: this.inventory,
      essence: this.essence,
      ...(this.oilDelivered ? { oilDelivered: true } : {}),
      automationUnlocked: this.automationUnlocked,
      firstAutoWinShown: this.firstAutoWinShown,
      firstEditorTutorialSeen: this.firstEditorTutorialSeen,
      skillAutomationLessonSeen: this.skillAutomationLessonSeen,
      firstOrderConfirmed: this.firstOrderConfirmed,
      targetPriorityLessonSeen: this.targetPriorityLessonSeen,
      reactiveHealLessonSeen: this.reactiveHealLessonSeen,
      speedHotkeysLessonSeen: this.speedHotkeysLessonSeen,
      consecutiveLossesByLevel: this.consecutiveLossesByLevel,
    } satisfies RosterSaveData));
  }
}

export const roster = new Roster(typeof localStorage === 'undefined' ? undefined : localStorage);
setSkillTreeStateProvider((charId) => roster.getState(charId));
