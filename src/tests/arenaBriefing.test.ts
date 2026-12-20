import { describe, expect, it } from 'vitest';
import {
  buildPrepViewModel,
  createPrepSession,
  reducePrepSession,
  type PrepCharacterSnapshot,
} from '../core/prepViewModel';
import { HERO_TRIALS } from '../core/heroTrials';

const characters = ['archer', 'paladin', 'healer'].map(
  (charId): PrepCharacterSnapshot => ({
    charId,
    name: charId,
    level: 2,
    stats: { maxHp: 120, atk: 15, def: 10 },
    passiveName: 'Умение',
    characterClass: 'archer',
    unlocked: true,
  }),
);

describe('Подготовка к личному испытанию', () => {
  it.each(HERO_TRIALS)(
    'фиксирует состав $soloCharId при выборе героя, найме и возврате из мастерской',
    (trial) => {
      const { levelId, soloCharId } = trial;
      let state = createPrepSession({
        levelId,
        soloCharId,
        initialSelectedCharIds: ['healer'],
        focusedCharId: 'healer',
        characters,
      });
      for (const command of [
        { type: 'togglePartyMember', charId: soloCharId },
        { type: 'focusCharacter', charId: 'healer' },
        { type: 'togglePartyMember', charId: 'healer' },
        { type: 'setMode', autoMode: false },
        { type: 'refreshCharacters' },
      ] as const) {
        state = reducePrepSession(state, command, characters);
        const view = buildPrepViewModel(state, characters);
        expect(view.focusedCharId).toBe(soloCharId);
        expect(state.selectedCharIds).toEqual([soloCharId]);
        expect(view.partyCards.map((hero) => hero.charId)).toEqual([soloCharId]);
        expect(view.startEligibility.canStart).toBe(true);
      }
      expect(state.autoMode).toBe(false);
    },
  );

  it('ожидает открытия нужного героя и не подменяет его другим из отряда', () => {
    const { levelId, soloCharId } = HERO_TRIALS[0];
    const locked = characters.map((hero) => ({ ...hero, unlocked: hero.charId !== soloCharId }));
    const state = createPrepSession({ levelId, soloCharId, characters: locked });
    expect(state.focusedCharId).toBeNull();
    expect(buildPrepViewModel(state, locked).startEligibility.canStart).toBe(false);
    const next = reducePrepSession(state, { type: 'refreshCharacters' }, characters);
    expect(next.selectedCharIds).toEqual([soloCharId]);
    expect(next.focusedCharId).toBe(soloCharId);
  });
});
