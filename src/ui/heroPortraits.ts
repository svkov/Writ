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

interface PortraitOptions {
  compact?: boolean;
}

const PORTRAIT_STYLE_ID = 'hero-portrait-styles';
let portraitInstanceId = 0;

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

export function createHeroPortrait(charId: string, options: PortraitOptions = {}): HTMLElement {
  ensureHeroPortraitStyles();

  const preset = getHeroPortraitPreset(charId);
  const wrapper = document.createElement('div');
  wrapper.className = options.compact ? 'hero-portrait hero-portrait--compact' : 'hero-portrait';
  wrapper.dataset.heroPortrait = charId;
  wrapper.style.setProperty('--portrait-frame', preset.palette.frame);
  wrapper.style.setProperty('--portrait-aura', preset.palette.aura);
  wrapper.style.setProperty('--portrait-body', preset.palette.body);
  wrapper.style.setProperty('--portrait-secondary', preset.palette.secondary);
  wrapper.style.setProperty('--portrait-accent', preset.palette.accent);
  wrapper.style.setProperty('--portrait-metal', preset.palette.metal);
  portraitInstanceId += 1;
  wrapper.innerHTML = buildHeroPortraitSvg(preset, portraitInstanceId);
  return wrapper;
}

function ensureHeroPortraitStyles() {
  if (document.getElementById(PORTRAIT_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = PORTRAIT_STYLE_ID;
  style.textContent = `
    .hero-portrait {
      width: 100%;
      max-width: 280px;
      aspect-ratio: 11 / 12;
      border-radius: 18px;
      overflow: hidden;
      position: relative;
      box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06), 0 18px 42px rgba(0,0,0,0.28);
      animation: heroPortraitFloat 6.8s ease-in-out infinite;
    }

    .hero-portrait--compact {
      max-width: 112px;
      border-radius: 14px;
      animation-duration: 5.2s;
    }

    .hero-portrait svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    @keyframes heroPortraitFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-5px); }
    }
  `;
  document.head.appendChild(style);
}

function buildHeroPortraitSvg(preset: HeroPortraitPreset, instanceId: number): string {
  const backgroundId = `bg-${preset.charId}-${instanceId}`;
  const auraId = `aura-${preset.charId}-${instanceId}`;
  const face = `
    <ellipse cx="112" cy="90" rx="34" ry="38" fill="#f3c897" stroke="#1d1f2d" stroke-width="4" />
    <circle cx="99" cy="91" r="4.5" fill="#1d1f2d" />
    <circle cx="125" cy="91" r="4.5" fill="#1d1f2d" />
    <path d="M99 111 Q112 119 125 111" fill="none" stroke="#8f4f3d" stroke-width="4" stroke-linecap="round" />
  `;

  const silhouette = buildSilhouetteSvg(preset.silhouette);
  return `
    <svg viewBox="0 0 224 248" role="img" aria-label="${preset.name}">
      <defs>
        <linearGradient id="${backgroundId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${preset.palette.frame}" stop-opacity="0.36" />
          <stop offset="100%" stop-color="#0b111c" stop-opacity="0.98" />
        </linearGradient>
        <radialGradient id="${auraId}" cx="50%" cy="35%" r="55%">
          <stop offset="0%" stop-color="${preset.palette.aura}" stop-opacity="0.46" />
          <stop offset="100%" stop-color="${preset.palette.aura}" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="224" height="248" rx="24" fill="url(#${backgroundId})" />
      <circle cx="112" cy="88" r="82" fill="url(#${auraId})" />
      <ellipse cx="112" cy="217" rx="72" ry="18" fill="#060a11" opacity="0.48" />
      ${silhouette.back}
      ${face}
      ${silhouette.front}
      <rect x="18" y="18" width="188" height="212" rx="20" fill="none" stroke="${preset.palette.frame}" stroke-width="2.5" opacity="0.5" />
    </svg>
  `;
}

function buildSilhouetteSvg(silhouette: HeroPortraitSilhouette): { back: string; front: string } {
  switch (silhouette) {
    case 'ranger':
      return {
        back: `
          <path d="M69 62 Q84 40 110 44 Q142 46 155 75 L159 182 Q133 210 112 214 Q87 212 65 186 L72 108 Z" fill="var(--portrait-body)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M149 72 Q169 101 163 162" fill="none" stroke="var(--portrait-accent)" stroke-width="9" stroke-linecap="round" />
          <path d="M73 54 Q92 26 123 26 Q149 31 158 58 L148 82 Q133 61 112 58 Q89 60 74 82 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
        `,
        front: `
          <path d="M81 120 L65 188 L92 188 L105 130 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M121 118 L154 167 L170 159 L134 109 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M146 106 Q184 132 184 176" fill="none" stroke="var(--portrait-metal)" stroke-width="7" stroke-linecap="round" />
        `,
      };
    case 'cleric':
      return {
        back: `
          <path d="M74 66 Q91 46 112 47 Q137 47 152 68 L169 190 Q143 213 112 217 Q80 214 56 190 L72 91 Z" fill="var(--portrait-body)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M67 64 Q82 31 112 30 Q142 31 157 64 L149 82 Q135 60 112 56 Q90 60 75 82 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M162 58 L182 188" fill="none" stroke="var(--portrait-accent)" stroke-width="7" stroke-linecap="round" />
          <circle cx="158" cy="54" r="14" fill="var(--portrait-metal)" opacity="0.45" />
          <circle cx="158" cy="54" r="8" fill="var(--portrait-aura)" />
        `,
        front: `
          <path d="M82 123 L67 184 L92 184 L101 135 Z" fill="#f1dfd0" stroke="#1d1f2d" stroke-width="4" />
          <path d="M122 122 L141 182 L164 182 L145 131 Z" fill="#f1dfd0" stroke="#1d1f2d" stroke-width="4" />
          <path d="M93 126 H132" stroke="var(--portrait-accent)" stroke-width="8" stroke-linecap="round" />
        `,
      };
    case 'paladin':
      return {
        back: `
          <path d="M67 65 Q86 42 112 42 Q141 42 158 65 L166 180 Q140 211 111 214 Q85 212 60 180 L66 105 Z" fill="var(--portrait-body)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M67 65 Q89 26 112 26 Q142 26 158 63 L147 83 Q134 58 112 56 Q91 58 76 83 Z" fill="var(--portrait-metal)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M148 108 L177 132 L177 179 Q163 198 140 198 Q126 177 130 149 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M157 122 V182 M142 151 H172" stroke="var(--portrait-accent)" stroke-width="7" stroke-linecap="round" />
        `,
        front: `
          <path d="M75 127 L64 184 L91 184 L103 136 Z" fill="var(--portrait-metal)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M92 119 L120 152 L169 103 L176 113 L130 170 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M132 97 L163 66 L173 76 L143 107 Z" fill="var(--portrait-metal)" stroke="#1d1f2d" stroke-width="4" />
        `,
      };
    case 'alchemist':
      return {
        back: `
          <path d="M71 68 Q86 45 111 45 Q138 45 153 68 L160 179 Q139 212 111 214 Q83 212 61 184 L67 103 Z" fill="var(--portrait-body)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M68 62 Q84 33 112 33 Q140 34 156 62 L149 80 Q134 60 112 58 Q91 60 75 80 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
          <circle cx="161" cy="154" r="28" fill="var(--portrait-aura)" opacity="0.2" />
          <path d="M146 128 L171 151 L156 182 L131 162 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
        `,
        front: `
          <path d="M81 122 L69 183 L92 183 L103 134 Z" fill="#f1dfd0" stroke="#1d1f2d" stroke-width="4" />
          <path d="M125 123 L137 172 L161 168 L148 117 Z" fill="#f1dfd0" stroke="#1d1f2d" stroke-width="4" />
          <path d="M136 112 Q168 95 184 116 Q178 144 150 148 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
        `,
      };
    case 'berserker':
      return {
        back: `
          <path d="M61 75 Q79 44 110 44 Q142 44 161 76 L171 182 Q143 210 110 214 Q82 211 54 181 L64 110 Z" fill="var(--portrait-body)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M63 66 Q87 26 112 26 Q143 27 159 63 L148 81 Q131 55 112 55 Q89 56 74 83 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M164 96 L188 73 L197 82 L176 110 Z" fill="var(--portrait-metal)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M146 105 L182 140 L170 153 L133 116 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
        `,
        front: `
          <path d="M74 118 L55 184 L84 184 L99 129 Z" fill="#f1dfd0" stroke="#1d1f2d" stroke-width="4" />
          <path d="M126 118 L165 160 L152 172 L118 131 Z" fill="#f1dfd0" stroke="#1d1f2d" stroke-width="4" />
          <path d="M58 132 L84 107 L95 118 L67 145 Z" fill="var(--portrait-metal)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M44 148 L75 122 L86 135 L56 161 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
        `,
      };
    case 'necromancer':
      return {
        back: `
          <path d="M66 72 Q82 42 112 42 Q143 42 159 72 L169 184 Q144 213 112 216 Q82 213 56 186 L67 106 Z" fill="var(--portrait-body)" stroke="#1d1f2d" stroke-width="4" />
          <path d="M67 64 Q84 28 112 28 Q141 28 157 62 L149 83 Q134 58 112 56 Q92 57 75 82 Z" fill="var(--portrait-secondary)" stroke="#1d1f2d" stroke-width="4" />
          <circle cx="151" cy="157" r="33" fill="var(--portrait-aura)" opacity="0.16" />
          <path d="M150 94 L166 183" fill="none" stroke="var(--portrait-metal)" stroke-width="7" stroke-linecap="round" />
          <path d="M138 86 Q151 64 166 86 Q160 104 152 111 Q139 105 138 86 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
        `,
        front: `
          <path d="M83 122 L71 184 L96 184 L106 133 Z" fill="#eadce8" stroke="#1d1f2d" stroke-width="4" />
          <path d="M122 123 L136 181 L160 181 L146 131 Z" fill="#eadce8" stroke="#1d1f2d" stroke-width="4" />
          <path d="M142 144 Q154 128 168 144 Q162 158 155 164 Q145 158 142 144 Z" fill="var(--portrait-accent)" stroke="#1d1f2d" stroke-width="4" />
        `,
      };
  }
}
