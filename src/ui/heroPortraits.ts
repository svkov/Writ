import { getCharacterDisplayName, text } from '../content/texts';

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
    name: text('hero.archer.name'),
    roleLabel: text('heroPortrait.archer.role'),
    silhouette: 'ranger',
    spotlightLine: text('heroPortrait.archer.spotlight'),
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
    name: text('hero.healer.name'),
    roleLabel: text('heroPortrait.healer.role'),
    silhouette: 'cleric',
    spotlightLine: text('heroPortrait.healer.spotlight'),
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
    name: text('hero.paladin.name'),
    roleLabel: text('heroPortrait.paladin.role'),
    silhouette: 'paladin',
    spotlightLine: text('heroPortrait.paladin.spotlight'),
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
    name: text('hero.zara.name'),
    roleLabel: text('heroPortrait.zara.role'),
    silhouette: 'alchemist',
    spotlightLine: text('heroPortrait.zara.spotlight'),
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
    name: text('hero.kaios.name'),
    roleLabel: text('heroPortrait.kaios.role'),
    silhouette: 'berserker',
    spotlightLine: text('heroPortrait.kaios.spotlight'),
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
    name: text('hero.grim.name'),
    roleLabel: text('heroPortrait.grim.role'),
    silhouette: 'necromancer',
    spotlightLine: text('heroPortrait.grim.spotlight'),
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

  return {
    charId,
    name: getCharacterDisplayName(charId),
    roleLabel: text('heroPortrait.fallback.role'),
    silhouette: 'ranger',
    spotlightLine: text('heroPortrait.fallback.spotlight'),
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
