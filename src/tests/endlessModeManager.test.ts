import { describe, expect, it } from 'vitest';
import { EndlessModeManager, buildPartyRecordKey } from '../core/endlessModeManager';

function makeStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('endlessModeManager', () => {
  it('эскалирует волну по составу и множителю сложности', () => {
    const manager = new EndlessModeManager(makeStorage());

    expect(manager.getWavePlan(1)).toMatchObject({
      wave: 1,
      archetypes: ['thug'],
      difficultyMultiplier: 1,
    });
    expect(manager.getWavePlan(5).archetypes).toEqual(['swamp_shaman', 'thug']);
    expect(manager.getWavePlan(10).archetypes).toEqual(['chapter2_boss']);
    expect(manager.getWavePlan(15).difficultyMultiplier).toBeGreaterThan(manager.getWavePlan(5).difficultyMultiplier);
  });

  it('хранит рекорды отдельно по игроку и составу', () => {
    const manager = new EndlessModeManager(makeStorage());

    const first = manager.recordRun(['archer', 'healer'], 'Лира + Фрея', 6);
    expect(first.personalBestWave).toBe(6);
    expect(first.partyBestWave).toBe(6);
    expect(first.isNewPersonalBest).toBe(true);
    expect(first.isNewPartyBest).toBe(true);

    const second = manager.recordRun(['archer', 'healer'], 'Лира + Фрея', 4);
    expect(second.personalBestWave).toBe(6);
    expect(second.partyBestWave).toBe(6);
    expect(second.isNewPersonalBest).toBe(false);
    expect(second.isNewPartyBest).toBe(false);

    const third = manager.recordRun(['archer', 'paladin'], 'Лира + Эйтан', 8);
    expect(third.personalBestWave).toBe(8);
    expect(third.partyBestWave).toBe(8);
    expect(manager.getPartyBestWave(['paladin', 'archer'])).toBe(8);
    expect(buildPartyRecordKey(['paladin', 'archer'])).toBe(buildPartyRecordKey(['archer', 'paladin']));
  });

  it('reset очищает рекорды нового профиля', () => {
    const manager = new EndlessModeManager(makeStorage());
    manager.recordRun(['archer', 'healer'], 'Лира + Фрея', 21);

    manager.reset();

    expect(manager.getPersonalBestWave()).toBe(0);
    expect(manager.getPartyBestWave(['archer', 'healer'])).toBe(0);
    expect(manager.getRecords().byParty).toEqual([]);
  });
});
