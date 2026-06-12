import { CharacterClass } from './components';
import { canUnlock, applyNodeBonus } from './skillTree';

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
}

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

class Roster {
  private states: Map<string, CharacterState> = new Map();

  constructor() {
    this.reset();
  }

  reset() {
    this.states.clear();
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
      });
    }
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
    if (state) state.unlocked = true;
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
}

export const roster = new Roster();
