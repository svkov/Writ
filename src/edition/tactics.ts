import type { LevelObjective } from '../core/combatStats';
import type { EncounterViewModel } from '../core/enemyViewModel';

export function planOpening(encounter: EncounterViewModel, names: string[], objectives: LevelObjective[]) {
  const opening = objectives.find((o) => o.criterion.type === 'first_enemy_kill')?.criterion;
  const bonus = opening?.type === 'first_enemy_kill' ? opening.enemyName : null;
  // Cards aggregate duplicate enemies. A target selector must keep the original name.
  const cards = names.flatMap((name) => {
    const card = encounter.getByDisplayName(name);
    return card ? [{ ...card, name }] : [];
  });
  const target =
    cards.find((card) => card.name === bonus) ??
    cards.find((card) => card.characterClass === 'support') ??
    cards.find((card) => card.characterClass === 'mage' && card.rank !== 'boss') ??
    cards[0];
  if (!target) return null;
  const reason =
    cards.length === 1
      ? 'Сделай первый выстрел за Лиру. Затем нажми «Записать приказ».'
      : target.name === bonus
        ? 'Добей эту цель первой, чтобы получить награду. ' + target.summary
        : target.characterClass === 'support'
          ? target.focusHint || target.summary
          : target.summary;
  return { name: target.name, reason };
}
