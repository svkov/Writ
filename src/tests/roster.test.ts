import { describe, it, expect, beforeEach } from 'vitest';
import { roster, CHARACTER_DEFS, LevelUpBonus } from '../core/roster';

beforeEach(() => {
  roster.reset();
});

describe('Начальное состояние', () => {
  it('Стрелок разблокирован с начала', () => {
    const s = roster.getState('archer');
    expect(s?.unlocked).toBe(true);
    expect(s?.level).toBe(1);
    expect(s?.xp).toBe(0);
  });

  it('Лекарь и Паладин заблокированы', () => {
    expect(roster.getState('healer')?.unlocked).toBe(false);
    expect(roster.getState('paladin')?.unlocked).toBe(false);
  });

  it('getUnlocked возвращает только Стрелка', () => {
    const unlocked = roster.getUnlocked();
    expect(unlocked).toHaveLength(1);
    expect(unlocked[0].id).toBe('archer');
  });

  it('базовые статы соответствуют CHARACTER_DEFS', () => {
    const def = CHARACTER_DEFS.find(d => d.id === 'archer')!;
    const s = roster.getState('archer')!;
    expect(s.maxHp).toBe(def.baseHp);
    expect(s.atk).toBe(def.baseAtk);
    expect(s.def).toBe(def.baseDef);
    expect(s.cd).toBe(def.baseCd);
  });
});

describe('Порог XP', () => {
  it('level 1 → 2: 100 XP', () => {
    expect(roster.xpThreshold(1)).toBe(100);
  });

  it('level 2 → 3: 282 XP', () => {
    expect(roster.xpThreshold(2)).toBe(282);
  });
});

describe('Начисление XP', () => {
  it('addXp возвращает false если не достиг порога', () => {
    expect(roster.addXp('archer', 50)).toBe(false);
    expect(roster.getState('archer')?.xp).toBe(50);
  });

  it('addXp возвращает true при достижении порога', () => {
    expect(roster.addXp('archer', 100)).toBe(true);
  });

  it('addXp накапливается от нескольких вызовов', () => {
    roster.addXp('archer', 60);
    const crossed = roster.addXp('archer', 60);
    expect(crossed).toBe(true);
    expect(roster.getState('archer')?.xp).toBe(120);
  });
});

describe('Повышение уровня', () => {
  it('levelUp без достаточного XP возвращает null', () => {
    roster.addXp('archer', 50);
    expect(roster.levelUp('archer')).toBeNull();
  });

  it('levelUp повышает уровень и списывает XP', () => {
    roster.addXp('archer', 100);
    const result = roster.levelUp('archer');
    expect(result).not.toBeNull();
    expect(result?.newLevel).toBe(2);
    expect(roster.getState('archer')?.level).toBe(2);
    expect(roster.getState('archer')?.xp).toBe(0);
  });

  it('levelUp увеличивает статы согласно CHARACTER_DEFS', () => {
    const def = CHARACTER_DEFS.find(d => d.id === 'archer')!;
    const before = { ...roster.getState('archer')! };
    roster.addXp('archer', 100);
    roster.levelUp('archer');
    const after = roster.getState('archer')!;
    expect(after.maxHp).toBeCloseTo(before.maxHp + def.hpPerLevel);
    expect(after.atk).toBeCloseTo(before.atk + def.atkPerLevel);
    expect(after.def).toBeCloseTo(before.def + def.defPerLevel);
  });

  it('XP сверх порога остаётся после level up', () => {
    roster.addXp('archer', 150); // 150 > 100
    roster.levelUp('archer');
    expect(roster.getState('archer')?.xp).toBe(50);
  });
});

describe('Применение бонусов', () => {
  it('applyBonus hp', () => {
    const before = roster.getState('archer')!.maxHp;
    roster.applyBonus('archer', { type: 'hp', value: 20, label: '+20 HP' });
    expect(roster.getState('archer')!.maxHp).toBe(before + 20);
  });

  it('applyBonus atk', () => {
    const before = roster.getState('archer')!.atk;
    roster.applyBonus('archer', { type: 'atk', value: 2, label: '+2 ATK' });
    expect(roster.getState('archer')!.atk).toBe(before + 2);
  });

  it('applyBonus cd не уходит ниже 0.5', () => {
    const bonus: LevelUpBonus = { type: 'cd', value: -100, label: '−100с' };
    roster.applyBonus('archer', bonus);
    expect(roster.getState('archer')!.cd).toBe(0.5);
  });
});

describe('Разблокировка персонажей', () => {
  it('getToUnlock возвращает персонажей для данного уровня', () => {
    const toUnlock = roster.getToUnlock(2);
    expect(toUnlock).toHaveLength(1);
    expect(toUnlock[0].id).toBe('healer');
  });

  it('unlock меняет флаг unlocked', () => {
    roster.unlock('healer');
    expect(roster.getState('healer')?.unlocked).toBe(true);
  });

  it('getToUnlock не возвращает уже разблокированного персонажа', () => {
    roster.unlock('healer');
    expect(roster.getToUnlock(2)).toHaveLength(0);
  });
});

describe('Генерация бонусов', () => {
  it('generateBonuses возвращает 3 уникальных бонуса', () => {
    const bonuses = roster.generateBonuses();
    expect(bonuses).toHaveLength(3);
    const types = bonuses.map(b => b.type);
    const unique = new Set(types);
    expect(unique.size).toBe(3);
  });
});

describe('reset', () => {
  it('сбрасывает XP, уровни и разблокировки', () => {
    roster.addXp('archer', 150);
    roster.levelUp('archer');
    roster.unlock('healer');
    roster.reset();

    expect(roster.getState('archer')?.level).toBe(1);
    expect(roster.getState('archer')?.xp).toBe(0);
    expect(roster.getState('healer')?.unlocked).toBe(false);
  });
});
