import { CharacterClass } from './components';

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
}

export type BonusType = 'hp' | 'atk' | 'def' | 'cd';

export interface LevelUpBonus {
  type: BonusType;
  value: number;
  label: string;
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

const BONUS_POOL: LevelUpBonus[] = [
  { type: 'hp', value: 20, label: '+20 макс. HP' },
  { type: 'atk', value: 2, label: '+2 ATK' },
  { type: 'def', value: 2, label: '+2 DEF' },
  { type: 'cd', value: -0.2, label: '−0.2с КД атаки' },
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

  // Повышает уровень и возвращает информацию о прибавке статов
  levelUp(id: string): { newLevel: number; hpGain: number; atkGain: number; defGain: number } | null {
    const state = this.states.get(id);
    const def = CHARACTER_DEFS.find(d => d.id === id);
    if (!state || !def || state.xp < this.xpThreshold(state.level)) return null;

    state.xp -= this.xpThreshold(state.level);
    state.level++;

    const hpGain = def.hpPerLevel;
    const atkGain = def.atkPerLevel;
    const defGain = def.defPerLevel;
    state.maxHp += hpGain;
    state.atk += atkGain;
    state.def += defGain;

    return { newLevel: state.level, hpGain, atkGain, defGain };
  }

  applyBonus(id: string, bonus: LevelUpBonus): void {
    const state = this.states.get(id);
    if (!state) return;
    switch (bonus.type) {
      case 'hp': state.maxHp += bonus.value; break;
      case 'atk': state.atk += bonus.value; break;
      case 'def': state.def += bonus.value; break;
      case 'cd': state.cd = Math.max(0.5, state.cd + bonus.value); break;
    }
  }

  // 3 случайных бонуса из пула без повторений
  generateBonuses(): LevelUpBonus[] {
    const pool = [...BONUS_POOL];
    const result: LevelUpBonus[] = [];
    while (result.length < 3 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      result.push(pool.splice(idx, 1)[0]);
    }
    return result;
  }
}

export const roster = new Roster();
