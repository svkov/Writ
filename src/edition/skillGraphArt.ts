import type { SkillNode } from '../core/skillTree';

const sigils = {
  eye: ['M2 16Q16-2 30 16Q16 34 2 16Z', 'M10 15a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 12l1 3-1 4-1-4Z'],
  aim: ['M26 13A11 11 0 1 1 19 6M22 16a6 6 0 1 1-6-6', 'M15 17 29 3M22 10V6l5-4v4h4l-5 4Z'],
  arrow: ['M3 29l2-8L21 5l8-2-2 8-16 16Z', 'M6 26 24 8M9 10l13 13M5 13l4-3 3-4'],
  hawk: ['M16 29l-4-10L4 13 1 4l12 6 3 6 3-6 12-6-3 9-8 6Z', 'M3 9l8 5m18-5-8 5m-8 5 3-3 3 3M16 4v5'],
  bow: ['M4 28Q4 4 28 4ZM5 20l-3 2 2 6 6 2 2-3', 'M6 26 29 3M20 5l9-2-2 9'],
  volley: ['M2 19 8 7l4 4ZM6 27l6-12 4 4ZM16 29l6-12 4 4Z', 'M9 10l7-7m-2 14L27 4m-3 15 6-6'],
  shards: ['M13 21 3 9l7-5Zm4-6L21 2l6 3Zm2 9 10-12v8Z', 'M3 21l8 7m5-3v4m8-3 4-1'],
  time: ['M6 3h20l-2 7-6 6 6 6 2 7H6l2-7 6-6-6-6Z', 'M10 9h12m-6 9v3m-6 5 6-3 6 3'],
  wind: ['M3 12h16a5 5 0 1 0-5-5M8 16h18a3 3 0 1 0-3-3M3 21h14a4 4 0 1 1-4 4', 'M2 16h2m4-8h2'],
  wing: ['M4 29C5 12 15 2 29 3L22 11l4 1-7 5 2 2-12 5Z', 'M6 27Q9 15 21 8M4 18l-2-3m5-4-2-3'],
  star: ['M16 1l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z', 'M5 5l4 4m14 14 4 4M5 27l4-4M23 9l4-4M16 12v8m-4-4h8'],
  sun: [
    'M9 16a7 7 0 1 1 14 0a7 7 0 1 1-14 0M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3',
    'M16 12v8m-4-4h8',
  ],
  moon: ['M18 3A13 13 0 1 0 29 21 12 12 0 0 1 18 3Z', 'M23 4l1 6 6 1-6 1-1 6-1-6-6-1 6-1Z'],
  leaf: ['M8 25Q-1 14 13 9L28 3C27 26 21 30 8 25Z', 'M3 30 21 12m-9 9v-6m0 6h7'],
  heart: ['M16 28C-9 11 8-3 16 9 24-3 41 11 16 28Z', 'M6 16h6l2-5 3 10 2-5h7'],
  vial: ['M10 3h12v5h-2v5q18 16-4 16T12 13V8h-2Z', 'M7 21q4-3 8-1t10 0M12 8h8m-8 16 1 1m5-2 1 1'],
  drop: ['M16 2C14 6 6 14 6 19a10 10 0 0 0 20 0C26 14 18 6 16 2Z', 'M10 19q0 5 5 6m5-10-4-6'],
  flame: ['M14 2q8 6 7 14l6-6q6 19-11 19T6 9l4 6q6-8 4-13Z', 'M16 28q-8-4 1-11 6 8-1 11Z'],
  meteor: [
    'M3 20Q3 13 17 6l-3 6 15-9-9 15 6-3Q20 29 12 29a9 9 0 0 1-9-9Z',
    'M8 20a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z',
  ],
  bolt: ['M17 2 4 19h10l-3 11 17-17H17l6-11Z', 'M12 15l4-6m0 13 4-5'],
  shield: ['M16 2Q10 7 4 6 4 24 16 30 28 24 28 6 22 7 16 2Z', 'M16 8l5 8-5 8-5-8Z'],
  tower: ['M5 28l4-13-4-5V3h5v5h4V3h4v5h4V3h5v7l-4 5 4 13Z', 'M10 15h12m-9 13v-6q3-5 6 0v6'],
  armor: ['M4 7 11 3l5 6 5-6 7 4-4 10 3 10-11 3-11-3 3-10Z', 'M16 9v16M7 12l9 5 9-5M9 20l7 3 7-3'],
  sword: ['M9 19 21 5l8-2-2 8-14 12Z', 'M11 21 24 8M5 16l11 11M11 21l-8 8m-1-4 5 5'],
  helm: ['M5 26V13Q5 3 16 3t11 10v13l-7 3V19l4-4-8 2-8-2 4 4v10Z', 'M16 3v9m0 6v8M6 10l4 1m12 0 4-1'],
  banner: ['M7 5q6-4 12 0t10 0l-4 7 2 8q-5 2-10-1T7 19Z', 'M6 30V2m9 6v7m-4-3h8'],
  crown: ['M7 22 3 7l9 7 4-11 4 11 9-7-4 15Z', 'M7 26h18m-9-10 2 2-2 2-2-2Z'],
  horns: ['M3 3Q9 14 16 12 23 14 29 3q0 11-5 13l-1 7-7 6-7-6-1-7Q3 14 3 3Z', 'M10 17l4 3m8-3-4 3m-2 4v2'],
  skull: [
    'M9 28v-5Q3 21 3 14A13 12 0 0 1 29 14Q29 21 23 23v5Z',
    'M8 14l5 2-2 2-3-1Zm16 0-5 2 2 2 3-1Zm-10 6 2-2 2 2m-4 5v3m4-3v3',
  ],
  bones: [
    'M6 21 21 6q-1-5 3-4 3 0 3 3 5 0 3 4-1 3-5 2L11 25q1 6-4 5-2-1-2-3-6 0-3-5Z',
    'M11 15l-5-5-3-1V5h4V2l4 1 1 4 4 4m5 5 6 6 3 1v4h-3v3h-4l-1-4-5-5',
  ],
  chain: [
    'M8 16l-3 3a6 6 0 0 0 8 9l7-7a6 6 0 0 0 0-8M24 16l3-3a6 6 0 0 0-8-9l-7 7a6 6 0 0 0 0 8',
    'M11 21 21 11',
  ],
  lance: ['M9 23 18 6l11-3-3 11Z', 'M4 28 23 9M6 16l10 10m-9 0 7 3'],
  mirror: ['M16 2 28 16 16 30 4 16Z', 'M16 6v20M9 16l4-5m6 10 4-5'],
  claws: ['M2 20 11 3 9 16Zm6 6L20 3l-3 15Zm8 3L29 5l-4 16Z', 'M6 15l2-4m6 7 2-5m5 7 2-5'],
  spikes: ['M16 29 3 8l9 7 4-13 4 13 9-7Z', 'M8 26l-4 2m20-2 4 2m-12-9v4'],
} as const;

const branches: Record<string, (keyof typeof sigils)[]> = {
  accuracy: ['eye', 'aim', 'arrow', 'bow', 'hawk'],
  volley: ['volley', 'shards', 'aim', 'time', 'meteor'],
  shadow: ['wing', 'bow', 'wind', 'lance', 'moon'],
  light: ['star', 'shield', 'mirror', 'wing', 'sun'],
  nature: ['heart', 'leaf', 'drop', 'wind', 'star'],
  dark: ['moon', 'time', 'sword', 'shield', 'drop'],
  shield: ['armor', 'heart', 'tower', 'helm', 'shield'],
  wrath: ['sword', 'mirror', 'bolt', 'lance', 'sun'],
  command: ['banner', 'wind', 'shield', 'bolt', 'crown'],
  guard: ['wing', 'drop', 'armor', 'heart', 'tower'],
  embers: ['star', 'meteor', 'eye', 'time', 'flame'],
  venom: ['vial', 'wind', 'bolt', 'drop', 'skull'],
  zara_control: ['shield', 'chain', 'shards', 'mirror', 'crown'],
  rage: ['bolt', 'sword', 'drop', 'flame', 'horns'],
  feral: ['heart', 'claws', 'horns', 'wind', 'spikes'],
  kaios_stalwart: ['armor', 'drop', 'shield', 'eye', 'tower'],
  grave: ['armor', 'star', 'eye', 'time', 'skull'],
  bone: ['skull', 'heart', 'helm', 'spikes', 'shield'],
  grim_bond: ['drop', 'chain', 'mirror', 'shield', 'crown'],
};

export function sigil(node: SkillNode) {
  const [outline, detail] = sigils[branches[node.branch]?.[node.depth - 1] ?? 'star'];
  return `<svg class="sg-sigil" viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor"
    stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
    <path d="${outline}" fill="currentColor" fill-opacity=".29"/>
    <path d="${detail}" stroke="#fff5da" stroke-width="1.45" fill="none"/>
  </svg>`;
}

export function compass() {
  const points = Array.from({ length: 48 }, (_, i) => {
    const length = i % 6 === 0 ? 136 : i % 3 === 0 ? 102 : 80;
    return `<path d="M-3 -69 0 -${length} 3 -69Z" transform="rotate(${i * 7.5})"/>`;
  });
  return `<g transform="translate(340 250)" fill="none" stroke="#f3d9a3">
    <g fill="#e1ae65" fill-opacity=".14" opacity=".54" stroke-width=".65">${points.join('')}</g>
    <g opacity=".18">
      <circle r="94"/><circle r="156"/><circle r="215"/>
      <circle r="222" stroke-dasharray="1 9" stroke-width="5"/>
      <circle r="286"/><circle r="289"/>
      <path d="M0 -216 216 0 0 216 -216 0Z"/>
    </g>
    <g opacity=".6"><circle r="68" stroke-dasharray="1 4" stroke-width="6"/><circle r="61"/></g>
  </g>`;
}
