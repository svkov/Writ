import type { AttackType, CharacterClass } from './components';

interface EnemyViewModelAiCard {
  rank: 'elite' | 'boss';
  tactics: string[];
  weaknesses?: string[];
}

interface EnemyViewModelPreview {
  roleLabel: string;
  summary: string;
  focusHint?: string;
}

interface EnemyViewModelSource {
  name: string;
  hp: number;
  atk: number;
  def: number;
  characterClass?: CharacterClass;
  attackType?: AttackType;
  aiCard?: EnemyViewModelAiCard;
  preview?: EnemyViewModelPreview;
}

export interface EnemyViewModel {
  name: string;
  roleLabel: string;
  summary: string;
  focusHint?: string;
  count: number;
  hp: number;
  atk: number;
  def: number;
  characterClass?: CharacterClass;
  attackType?: AttackType;
  rank?: 'elite' | 'boss';
  tactics: string[];
  weaknesses?: string[];
}

export interface EncounterViewModel {
  summary: string;
  enemies: EnemyViewModel[];
  getByDisplayName: (displayName: string) => EnemyViewModel | null;
}

function normalizeEnemyPreviewName(name: string): string {
  return name.replace(/\s+×\d+$/, '').replace(/\s+\d+$/, '');
}

function getFallbackRoleLabel(enemy: EnemyViewModelSource): string {
  if (enemy.characterClass === 'support') return 'Лечит';
  if (enemy.characterClass === 'mage') return 'Опасный урон';
  if (enemy.characterClass === 'warrior') return 'Крепкий фронт';
  return 'Угроза';
}

function cloneEnemyViewModel(enemy: EnemyViewModel): EnemyViewModel {
  return {
    ...enemy,
    tactics: [...enemy.tactics],
    weaknesses: enemy.weaknesses ? [...enemy.weaknesses] : undefined,
  };
}

export function buildEnemyViewModel(enemy: EnemyViewModelSource, options: { name?: string; count?: number } = {}): EnemyViewModel {
  const displayName = options.name ?? enemy.name;
  const baseName = normalizeEnemyPreviewName(displayName);
  const tactics = enemy.aiCard?.tactics
    ? [...enemy.aiCard.tactics]
    : [enemy.preview?.summary ?? `${baseName} давит фронт.`];

  return {
    name: displayName,
    roleLabel: enemy.preview?.roleLabel ?? getFallbackRoleLabel(enemy),
    summary: enemy.preview?.summary ?? tactics[0],
    focusHint: enemy.preview?.focusHint,
    count: options.count ?? 1,
    hp: enemy.hp,
    atk: enemy.atk,
    def: enemy.def,
    characterClass: enemy.characterClass,
    attackType: enemy.attackType,
    rank: enemy.aiCard?.rank,
    tactics,
    weaknesses: enemy.aiCard?.weaknesses ? [...enemy.aiCard.weaknesses] : undefined,
  };
}

export function buildEncounterViewModel(enemies: EnemyViewModelSource[]): EncounterViewModel {
  const summaryCounts = new Map<string, number>();
  for (const enemy of enemies) {
    const key = normalizeEnemyPreviewName(enemy.name);
    summaryCounts.set(key, (summaryCounts.get(key) ?? 0) + 1);
  }
  const summary = [...summaryCounts.entries()]
    .map(([name, count]) => count > 1 ? `${name} ×${count}` : name)
    .join(' + ');

  const cards = new Map<string, EnemyViewModel>();
  for (const enemy of enemies) {
    if (!enemy.aiCard && !enemy.preview) continue;
    const key = normalizeEnemyPreviewName(enemy.name);
    const existing = cards.get(key);
    if (existing) {
      existing.count += 1;
      existing.name = `${key} ×${existing.count}`;
      continue;
    }
    cards.set(key, buildEnemyViewModel(enemy, { name: key }));
  }

  const enemyCards = [...cards.values()];
  const findByDisplayName = (displayName: string): EnemyViewModel | null => {
    const normalizedName = normalizeEnemyPreviewName(displayName);
    const explicitCard = enemyCards.find(card => normalizeEnemyPreviewName(card.name) === normalizedName);
    if (explicitCard) return cloneEnemyViewModel(explicitCard);

    const enemy = enemies.find(candidate => normalizeEnemyPreviewName(candidate.name) === normalizedName);
    if (!enemy) return null;
    return buildEnemyViewModel(enemy, { name: normalizedName });
  };

  return {
    summary,
    enemies: enemyCards.map(cloneEnemyViewModel),
    getByDisplayName: findByDisplayName,
  };
}
