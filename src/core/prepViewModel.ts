import type { LevelObjective } from './combatStats';
import type { CharacterClass } from './components';
import type { EnemyViewModel } from './enemyViewModel';

export interface PrepCharacterSnapshot {
  charId: string;
  name: string;
  characterClass: CharacterClass;
  level: number;
  stats: { maxHp: number; atk: number; def: number };
  passiveName: string;
  unlocked: boolean;
  lockedText?: string;
}

export interface PrepSessionState {
  levelId: number;
  soloCharId?: 'archer' | 'paladin';
  selectedCharIds: string[];
  focusedCharId: string | null;
  autoMode: boolean;
  automationUnlocked: boolean;
  automationLockReason: string;
}

export interface PrepStartEligibility {
  canStart: boolean;
  reason: 'empty_party' | null;
}

export interface PrepModeViewModel {
  autoMode: boolean;
  automationUnlocked: boolean;
  automationLockReason: string | null;
}

export interface PrepPartyCardViewModel {
  charId: string;
  name: string;
  characterClass: CharacterClass;
  level: number;
  stats: { maxHp: number; atk: number; def: number };
  passiveName: string;
  unlocked: boolean;
  selected: boolean;
  focused: boolean;
  lockedText?: string;
}

export interface PrepActionViewModel {
  startBattle: PrepStartEligibility;
}

export interface PrepViewModel {
  levelId: number;
  partyCards: PrepPartyCardViewModel[];
  focusedCharId: string | null;
  mode: PrepModeViewModel;
  startEligibility: PrepStartEligibility;
  enemyCards: EnemyViewModel[];
  objectives: LevelObjective[];
  actions: PrepActionViewModel;
}

export type PrepCommand =
  | { type: 'focusCharacter'; charId: string; selectIfUnselected?: boolean }
  | { type: 'togglePartyMember'; charId: string }
  | { type: 'setMode'; autoMode: boolean }
  | { type: 'refreshCharacters' };

export interface CreatePrepSessionOptions {
  levelId: number;
  soloCharId?: 'archer' | 'paladin';
  characters: PrepCharacterSnapshot[];
  initialSelectedCharIds?: string[];
  focusedCharId?: string | null;
  defaultAutoMode?: boolean;
  automationUnlocked?: boolean;
  automationLockReason?: string;
}

function unique(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

function getUnlockedIds(characters: PrepCharacterSnapshot[]): string[] {
  return characters.filter(character => character.unlocked).map(character => character.charId);
}

function isUnlocked(characters: PrepCharacterSnapshot[], charId: string): boolean {
  return characters.some(character => character.charId === charId && character.unlocked);
}

function normalizeSelection(
  requestedCharIds: string[] | undefined,
  characters: PrepCharacterSnapshot[],
  soloCharId?: string,
): string[] {
  if (soloCharId) return isUnlocked(characters, soloCharId) ? [soloCharId] : [];
  const unlockedIds = getUnlockedIds(characters);
  const unlockedSet = new Set(unlockedIds);
  const selected = unique((requestedCharIds?.length ? requestedCharIds : unlockedIds)
    .filter(charId => unlockedSet.has(charId)));

  if (selected.length > 0) return selected;
  return unlockedIds[0] ? [unlockedIds[0]] : [];
}

function normalizeFocus(
  requestedFocus: string | null | undefined,
  selectedCharIds: string[],
  characters: PrepCharacterSnapshot[],
): string | null {
  if (requestedFocus && selectedCharIds.includes(requestedFocus) && isUnlocked(characters, requestedFocus)) {
    return requestedFocus;
  }
  return selectedCharIds[0] ?? null;
}

function normalizeAutomation(
  automationUnlocked: boolean,
  requestedAutoMode: boolean | undefined,
): boolean {
  return automationUnlocked ? requestedAutoMode ?? true : false;
}

function normalizeState(
  state: PrepSessionState,
  characters: PrepCharacterSnapshot[],
  preferredFocus: string | null | undefined = state.focusedCharId,
): PrepSessionState {
  const selectedCharIds = normalizeSelection(state.selectedCharIds, characters, state.soloCharId);
  const focusedCharId = normalizeFocus(preferredFocus, selectedCharIds, characters);
  return {
    ...state,
    selectedCharIds,
    focusedCharId,
    autoMode: normalizeAutomation(state.automationUnlocked, state.autoMode),
  };
}

export function createPrepSession(options: CreatePrepSessionOptions): PrepSessionState {
  const {
    levelId,
    characters,
    initialSelectedCharIds,
    focusedCharId = null,
    defaultAutoMode = true,
    automationUnlocked = true,
    automationLockReason = '',
  } = options;
  const selectedCharIds = normalizeSelection(initialSelectedCharIds, characters, options.soloCharId);

  return {
    levelId,
    soloCharId: options.soloCharId,
    selectedCharIds,
    focusedCharId: normalizeFocus(focusedCharId, selectedCharIds, characters),
    autoMode: normalizeAutomation(automationUnlocked, defaultAutoMode),
    automationUnlocked,
    automationLockReason,
  };
}

export function reducePrepSession(
  state: PrepSessionState,
  command: PrepCommand,
  characters: PrepCharacterSnapshot[],
): PrepSessionState {
  if (command.type === 'focusCharacter') {
    if (!isUnlocked(characters, command.charId)) return normalizeState(state, characters);
    const selectedCharIds = state.selectedCharIds.includes(command.charId) || command.selectIfUnselected === false
      ? state.selectedCharIds
      : [...state.selectedCharIds, command.charId];
    return normalizeState({
      ...state,
      selectedCharIds,
      focusedCharId: command.charId,
    }, characters, command.charId);
  }

  if (command.type === 'togglePartyMember') {
    if (!isUnlocked(characters, command.charId)) return normalizeState(state, characters);
    const selected = new Set(state.selectedCharIds);
    if (selected.has(command.charId)) {
      if (selected.size > 1) selected.delete(command.charId);
    } else {
      selected.add(command.charId);
    }
    const selectedCharIds = Array.from(selected);
    const preferredFocus = selected.has(command.charId) ? command.charId : selectedCharIds[0] ?? state.focusedCharId;
    return normalizeState({
      ...state,
      selectedCharIds,
      focusedCharId: preferredFocus,
    }, characters, preferredFocus);
  }

  if (command.type === 'setMode') {
    return normalizeState({
      ...state,
      autoMode: normalizeAutomation(state.automationUnlocked, command.autoMode),
    }, characters);
  }

  return normalizeState(state, characters);
}

export function buildPrepViewModel(
  state: PrepSessionState,
  characters: PrepCharacterSnapshot[],
  options: {
    enemyCards?: EnemyViewModel[];
    objectives?: LevelObjective[];
  } = {},
): PrepViewModel {
  const normalized = normalizeState(state, characters);
  const selected = new Set(normalized.selectedCharIds);
  const available = state.soloCharId ? characters.filter(hero => hero.charId === state.soloCharId) : characters;
  const partyCards = available.map((character): PrepPartyCardViewModel => ({
    ...character,
    selected: selected.has(character.charId),
    focused: normalized.focusedCharId === character.charId,
  }));
  const startEligibility: PrepStartEligibility = {
    canStart: normalized.selectedCharIds.length > 0,
    reason: normalized.selectedCharIds.length > 0 ? null : 'empty_party',
  };

  return {
    levelId: normalized.levelId,
    partyCards,
    focusedCharId: normalized.focusedCharId,
    mode: {
      autoMode: normalized.autoMode,
      automationUnlocked: normalized.automationUnlocked,
      automationLockReason: normalized.automationUnlocked ? null : normalized.automationLockReason,
    },
    startEligibility,
    enemyCards: [...options.enemyCards ?? []],
    objectives: [...options.objectives ?? []],
    actions: { startBattle: startEligibility },
  };
}

export function hasPrepSelectionChanged(
  previous: PrepSessionState,
  next: PrepSessionState,
): boolean {
  if (previous.selectedCharIds.length !== next.selectedCharIds.length) return true;
  const previousIds = new Set(previous.selectedCharIds);
  return next.selectedCharIds.some(charId => !previousIds.has(charId));
}
