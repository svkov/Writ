import { describe, expect, it } from 'vitest';
import {
  buildPrepViewModel,
  createPrepSession,
  hasPrepSelectionChanged,
  reducePrepSession,
  type CreatePrepSessionOptions,
  type PrepActionViewModel,
  type PrepCharacterSnapshot,
  type PrepCommand,
  type PrepModeViewModel,
  type PrepStartEligibility,
  type PrepViewModel,
} from '../core/prepViewModel';

const characters: PrepCharacterSnapshot[] = [
  {
    charId: 'archer',
    name: 'Лира',
    characterClass: 'archer',
    level: 2,
    stats: { maxHp: 215, atk: 13.5, def: 8.5 },
    passiveName: 'Накопленный импульс',
    unlocked: true,
  },
  {
    charId: 'healer',
    name: 'Фрея',
    characterClass: 'support',
    level: 1,
    stats: { maxHp: 80, atk: 5, def: 3 },
    passiveName: 'Благодать',
    unlocked: true,
  },
  {
    charId: 'paladin',
    name: 'Эйтан',
    characterClass: 'warrior',
    level: 1,
    stats: { maxHp: 300, atk: 8, def: 20 },
    passiveName: 'Контрудар',
    unlocked: false,
    lockedText: 'Открывается после ур. 3.',
  },
];

describe('PrepViewModel contract', () => {
  it('initial state selects unlocked party, sets valid focus and builds party cards without DOM', () => {
    const state = createPrepSession({
      levelId: 2,
      characters,
      automationUnlocked: true,
      defaultAutoMode: true,
    });
    const viewModel = buildPrepViewModel(state, characters);

    expect(state).toMatchObject({
      levelId: 2,
      selectedCharIds: ['archer', 'healer'],
      focusedCharId: 'archer',
      autoMode: true,
      automationUnlocked: true,
    });
    expect(viewModel.startEligibility).toEqual({ canStart: true, reason: null });
    expect(viewModel.partyCards.map(card => ({
      charId: card.charId,
      selected: card.selected,
      focused: card.focused,
      unlocked: card.unlocked,
    }))).toEqual([
      { charId: 'archer', selected: true, focused: true, unlocked: true },
      { charId: 'healer', selected: true, focused: false, unlocked: true },
      { charId: 'paladin', selected: false, focused: false, unlocked: false },
    ]);
  });

  it('toggles selected heroes but never removes the last selected hero', () => {
    const initial = createPrepSession({
      levelId: 2,
      characters,
      initialSelectedCharIds: ['archer', 'healer'],
    });
    const withoutHealer = reducePrepSession(initial, { type: 'togglePartyMember', charId: 'healer' }, characters);
    const stillArcher = reducePrepSession(withoutHealer, { type: 'togglePartyMember', charId: 'archer' }, characters);

    expect(withoutHealer.selectedCharIds).toEqual(['archer']);
    expect(withoutHealer.focusedCharId).toBe('archer');
    expect(stillArcher.selectedCharIds).toEqual(['archer']);
    expect(stillArcher.focusedCharId).toBe('archer');
  });

  it('ignores locked heroes for selection and focus commands', () => {
    const initial = createPrepSession({
      levelId: 2,
      characters,
      initialSelectedCharIds: ['archer'],
      focusedCharId: 'archer',
    });
    const afterToggle = reducePrepSession(initial, { type: 'togglePartyMember', charId: 'paladin' }, characters);
    const afterFocus = reducePrepSession(afterToggle, { type: 'focusCharacter', charId: 'paladin' }, characters);

    expect(afterToggle).toEqual(initial);
    expect(afterFocus).toEqual(initial);
    expect(hasPrepSelectionChanged(initial, afterFocus)).toBe(false);
  });

  it('preserves focus across roster refresh and falls back deterministically when focus becomes invalid', () => {
    const initial = createPrepSession({
      levelId: 4,
      characters,
      initialSelectedCharIds: ['archer', 'healer'],
      focusedCharId: 'healer',
    });
    const refreshed = reducePrepSession(initial, { type: 'refreshCharacters' }, characters);
    const healerLocked = characters.map(character =>
      character.charId === 'healer'
        ? { ...character, unlocked: false, lockedText: 'locked in test' }
        : character,
    );
    const fallback = reducePrepSession(refreshed, { type: 'refreshCharacters' }, healerLocked);

    expect(refreshed.focusedCharId).toBe('healer');
    expect(refreshed.selectedCharIds).toEqual(['archer', 'healer']);
    expect(fallback.focusedCharId).toBe('archer');
    expect(fallback.selectedCharIds).toEqual(['archer']);
  });

  it('locked automation forces manual mode and exposes lock reason as display data', () => {
    const state = createPrepSession({
      levelId: 1,
      characters,
      automationUnlocked: false,
      defaultAutoMode: true,
      automationLockReason: 'Сначала ручной бой.',
    });
    const attemptedAuto = reducePrepSession(state, { type: 'setMode', autoMode: true }, characters);
    const viewModel = buildPrepViewModel(attemptedAuto, characters);

    expect(state.autoMode).toBe(false);
    expect(attemptedAuto.autoMode).toBe(false);
    expect(viewModel.mode).toEqual({
      autoMode: false,
      automationUnlocked: false,
      automationLockReason: 'Сначала ручной бой.',
    });
  });

  it('focus command can select an unlocked character and reports selection changes', () => {
    const initial = createPrepSession({
      levelId: 2,
      characters,
      initialSelectedCharIds: ['archer'],
    });
    const focused = reducePrepSession(initial, { type: 'focusCharacter', charId: 'healer' }, characters);

    expect(focused.focusedCharId).toBe('healer');
    expect(focused.selectedCharIds).toEqual(['archer', 'healer']);
    expect(hasPrepSelectionChanged(initial, focused)).toBe(true);
  });

  it('keeps the explicit public contract types consumable by callers', () => {
    const options: CreatePrepSessionOptions = {
      levelId: 2,
      characters,
      initialSelectedCharIds: ['archer'],
    };
    const command: PrepCommand = { type: 'setMode', autoMode: false };
    const state = reducePrepSession(createPrepSession(options), command, characters);
    const viewModel: PrepViewModel = buildPrepViewModel(state, characters);
    const mode: PrepModeViewModel = viewModel.mode;
    const start: PrepStartEligibility = viewModel.startEligibility;
    const actions: PrepActionViewModel = viewModel.actions;

    expect(mode.autoMode).toBe(false);
    expect(start.canStart).toBe(true);
    expect(actions.startBattle).toEqual(start);
  });
});
