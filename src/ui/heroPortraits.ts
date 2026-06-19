import { CHARACTER_DEFS } from '../core/roster';

type HeroPortraitSilhouette =
  | 'ranger'
  | 'cleric'
  | 'paladin'
  | 'alchemist'
  | 'berserker'
  | 'necromancer';

interface HeroPortraitPreset {
  charId: string;
  name: string;
  roleLabel: string;
  silhouette: HeroPortraitSilhouette;
  spotlightLine: string;
  palette: {
    frame: string;
    aura: string;
    body: string;
    secondary: string;
    accent: string;
    metal: string;
  };
}

const HERO_PORTRAITS: Record<string, HeroPortraitPreset> = {
  archer: {
    charId: 'archer',
    name: 'Лира',
    roleLabel: 'Снайпер',
    silhouette: 'ranger',
    spotlightLine: 'первый приказ, первая авто-победа',
    palette: {
      frame: '#5ab3ff',
      aura: '#4fc3ff',
      body: '#214f84',
      secondary: '#74c4ff',
      accent: '#f1d283',
      metal: '#dce8f5',
    },
  },
  healer: {
    charId: 'healer',
    name: 'Фрея',
    roleLabel: 'Полевой лекарь',
    silhouette: 'cleric',
    spotlightLine: 'сдерживает хаос, пока ты учишься командовать',
    palette: {
      frame: '#77e3a1',
      aura: '#6af2cf',
      body: '#2e8c58',
      secondary: '#d8fff0',
      accent: '#ffe8a3',
      metal: '#f2f7ff',
    },
  },
  paladin: {
    charId: 'paladin',
    name: 'Эйтан',
    roleLabel: 'Передняя линия',
    silhouette: 'paladin',
    spotlightLine: 'держит удар и даёт время скрипту сработать',
    palette: {
      frame: '#f6c86b',
      aura: '#ffd17c',
      body: '#b7861f',
      secondary: '#204f9d',
      accent: '#fff0b6',
      metal: '#e7edf7',
    },
  },
  zara: {
    charId: 'zara',
    name: 'Зара',
    roleLabel: 'Алхимик урона',
    silhouette: 'alchemist',
    spotlightLine: 'жжёт тех, кого ты уже пометил и подготовил',
    palette: {
      frame: '#ff8f7a',
      aura: '#ff6d5d',
      body: '#92343b',
      secondary: '#ffd48c',
      accent: '#ffd95c',
      metal: '#f7d7d2',
    },
  },
  kaios: {
    charId: 'kaios',
    name: 'Кайос',
    roleLabel: 'Берсерк',
    silhouette: 'berserker',
    spotlightLine: 'ломает строй, когда нужен грубый темп',
    palette: {
      frame: '#ff6a5f',
      aura: '#ff8f6b',
      body: '#8f271e',
      secondary: '#40261f',
      accent: '#ffe0a6',
      metal: '#f0c6ae',
    },
  },
  grim: {
    charId: 'grim',
    name: 'Грим',
    roleLabel: 'Некромант',
    silhouette: 'necromancer',
    spotlightLine: 'тащит свой фронт даже после первого падения',
    palette: {
      frame: '#a48dff',
      aura: '#7fe8d2',
      body: '#43306e',
      secondary: '#b7abff',
      accent: '#9ff7de',
      metal: '#e7ebff',
    },
  },
};

export function getHeroPortraitPreset(charId: string): HeroPortraitPreset {
  const preset = HERO_PORTRAITS[charId];
  if (preset) return preset;

  const fallbackName = CHARACTER_DEFS.find(def => def.id === charId)?.name ?? charId;
  return {
    charId,
    name: fallbackName,
    roleLabel: 'Герой',
    silhouette: 'ranger',
    spotlightLine: 'готов к следующему бою',
    palette: {
      frame: '#8aa4c2',
      aura: '#9ec8ff',
      body: '#2f4360',
      secondary: '#c6d3e2',
      accent: '#ffe29a',
      metal: '#f4f7fb',
    },
  };
}

export function getFeaturedHeroPortraits(): HeroPortraitPreset[] {
  return ['archer', 'healer', 'paladin'].map(getHeroPortraitPreset);
}
