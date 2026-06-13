import { CharacterClass } from './components';
import { canUnlock, applyNodeBonus } from './skillTree';
import {
  applyEquipmentStats,
  canEquipItem,
  createEmptyLoadout,
  EquipmentItem,
  EquipmentLoadout,
  getConditionUnlockKeys,
  getEquipmentItem,
  getEquipmentItems,
} from './equipment';

export interface CharacterDef {
  id: string;
  name: string;
  color: number;
  characterClass: CharacterClass;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseCd: number;
  unlockAfterLevel: number; // 0 = с самого начала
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
  equipment: EquipmentLoadout;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface RosterSaveData {
  states: CharacterState[];
  inventory: string[];
}

export interface CharacterCombatStatsView {
  atk: number;
  def: number;
  maxHp: number;
  attackCooldown: number;
}

const STORAGE_KEY = 'automate_rpg_roster_v1';

export const CHARACTER_DEFS: CharacterDef[] = [
  {
    id: 'archer',
    name: 'Лира',
    color: 0x3498db,
    characterClass: 'archer',
    baseHp: 200,
    baseAtk: 12,
    baseDef: 8,
    baseCd: 1.2,
    unlockAfterLevel: 0,
    hpPerLevel: 15,
    atkPerLevel: 1.5,
    defPerLevel: 0.5,
    passiveName: 'Накопленный импульс',
    passiveDesc: 'Каждый удар по одной цели +5% урона, макс. +25%',
    quote: 'Цель выбрана. Стреляю.',
  },
  {
    id: 'healer',
    name: 'Фрея',
    color: 0x2ecc71,
    characterClass: 'support',
    baseHp: 80,
    baseAtk: 5,
    baseDef: 3,
    baseCd: 2.0,
    unlockAfterLevel: 2,
    hpPerLevel: 8,
    atkPerLevel: 0.5,
    defPerLevel: 0.5,
    passiveName: 'Благодать',
    passiveDesc: '20% шанс снять дебафф с союзника при лечении',
    quote: 'Опять влез под удар. Ладно.',
  },
  {
    id: 'paladin',
    name: 'Эйтан',
    color: 0xf39c12,
    characterClass: 'warrior',
    baseHp: 300,
    baseAtk: 8,
    baseDef: 20,
    baseCd: 1.8,
    unlockAfterLevel: 3,
    hpPerLevel: 25,
    atkPerLevel: 0.5,
    defPerLevel: 2.0,
    passiveName: 'Контрудар',
    passiveDesc: '15% шанс ответить на удар своей атакой',
    quote: 'Я принимаю удар. Это честно.',
  },
];

export class Roster {
  private states: Map<string, CharacterState> = new Map();
  private inventory: string[] = [];

  constructor(private storage?: StorageLike) {
    this.reset(true);
    this.load();
  }

  reset(skipSave = false) {
    this.states.clear();
    this.inventory = [];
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
        equipment: createEmptyLoadout(),
      });
    }
    if (!skipSave) this.save();
  }

  getState(id: string): CharacterState | undefined {
    return this.states.get(id);
  }

  getDef(id: string): CharacterDef | undefined {
    return CHARACTER_DEFS.find(d => d.id === id);
  }

  getUnlocked(): CharacterState[] {
    return Array.from(this.states.values()).filter(s => s.unlocked);
  }

  // Персонажи, которых нужно разблокировать после победы на этом уровне
  getToUnlock(completedLevel: number): CharacterDef[] {
    return CHARACTER_DEFS.filter(
      d => d.unlockAfterLevel === completedLevel && !this.states.get(d.id)?.unlocked
    );
  }

  unlock(id: string): void {
    const state = this.states.get(id);
    if (state) {
      state.unlocked = true;
      this.save();
    }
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
    const def = CHARACTER_DEFS.find(d => d.id === id);
    if (!state || !def || state.xp < this.xpThreshold(state.level)) return null;

    state.xp -= this.xpThreshold(state.level);
    state.level++;
    state.skillPoints++;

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
    if (!canUnlock(state, nodeId)) return false;
    state.skillPoints--;
    state.unlockedNodes.push(nodeId);
    applyNodeBonus(state, nodeId);
    this.save();
    return true;
  }

  // Суммарное кол-во непотраченных очков по всем разблокированным персонажам
  totalPendingSkillPoints(): number {
    let total = 0;
    for (const s of this.states.values()) {
      if (s.unlocked) total += s.skillPoints;
    }
    return total;
  }

  getOwnedItemIds(): string[] {
    return [...this.inventory];
  }

  getOwnedItems(): EquipmentItem[] {
    return this.inventory
      .map(itemId => getEquipmentItem(itemId))
      .filter((item): item is EquipmentItem => !!item);
  }

  hasItem(itemId: string): boolean {
    return this.inventory.includes(itemId);
  }

  addItem(itemId: string): boolean {
    const item = getEquipmentItem(itemId);
    if (!item || this.inventory.includes(itemId)) return false;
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
    return applyEquipmentStats({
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
    if (!canEquipItem(item, def.characterClass)) return false;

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

  private load() {
    const raw = this.storage?.getItem(STORAGE_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as RosterSaveData;
      if (!Array.isArray(parsed.states) || !Array.isArray(parsed.inventory)) return;

      const restoredStates = new Map<string, CharacterState>();
      for (const def of CHARACTER_DEFS) {
        const saved = parsed.states.find(state => state.id === def.id);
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
          unlockedNodes: Array.isArray(saved?.unlockedNodes) ? [...saved!.unlockedNodes] : [],
          equipment: {
            weapon: getEquipmentItem(saved?.equipment?.weapon)?.slot === 'weapon' ? saved?.equipment?.weapon ?? null : null,
            armor: getEquipmentItem(saved?.equipment?.armor)?.slot === 'armor' ? saved?.equipment?.armor ?? null : null,
            relic: getEquipmentItem(saved?.equipment?.relic)?.slot === 'relic' ? saved?.equipment?.relic ?? null : null,
          },
        });
      }

      this.states = restoredStates;
      this.inventory = parsed.inventory.filter(itemId => !!getEquipmentItem(itemId));
    } catch {
      this.reset();
    }
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify({
      states: Array.from(this.states.values()),
      inventory: this.inventory,
    } satisfies RosterSaveData));
  }
}

export const roster = new Roster(typeof localStorage === 'undefined' ? undefined : localStorage);
