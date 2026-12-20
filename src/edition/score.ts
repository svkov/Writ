export type Theme = 'camp' | 'siege' | 'battle';
export type Instrument = 'harp' | 'strings' | 'flute' | 'cellos' | 'drum' | 'snare' | 'shaker';
type Note = { instrument: Instrument; midi: number; level: number; pan: number; delay: number };

// Modal D minor. All arrangements share the four-note call, D–A–C–D.
const harmonies = [
  [38, 45, 50, 53, 57, 64],
  [34, 41, 46, 50, 53, 57],
  [41, 48, 53, 57, 60, 67],
  [36, 43, 48, 52, 55, 62],
  [38, 45, 50, 53, 57, 64],
  [31, 38, 43, 46, 50, 57],
  [34, 41, 46, 50, 53, 60],
  [33, 40, 45, 49, 52, 58],
];
const melody = [
  [74, 0, 0, 69, 0, 0, 72, 0],
  [74, 0, 0, 0, 77, 0, 76, 0],
  [72, 0, 69, 0, 0, 0, 0, 0],
  [67, 0, 0, 0, 0, 0, 0, 0],
  [65, 0, 0, 69, 0, 72, 74, 0],
  [70, 0, 0, 0, 69, 0, 67, 0],
  [65, 0, 0, 0, 62, 0, 0, 0],
  [64, 0, 0, 0, 61, 0, 0, 0],
];

export function beatLength(theme: Theme) {
  return 60 / (theme === 'camp' ? 66 : theme === 'siege' ? 94 : 128);
}

export function scoreStep(theme: Theme, step: number): Note[] {
  const notes: Note[] = [];
  const bar = Math.floor(step / 8) % 16;
  const pulse = step % 8;
  const variation = bar >= 8;
  const battle = theme === 'battle';
  const chord = harmonies[bar % 8];
  function add(instrument: Instrument, midi: number, level: number, pan = 0, delay = 0) {
    notes.push({ instrument, midi, level, pan, delay });
  }
  if (pulse === 0 || (theme === 'camp' && pulse === 4)) {
    add('strings', chord[0] + 12, 0.21, -0.22);
    add('strings', chord[3], 0.12, 0.38, 0.048);
    add('strings', chord[4], 0.085, -0.44, 0.064);
  }
  const lead = melody[bar % 8][pulse];
  if (theme === 'siege') {
    // A low call and answer leaves the upper register clear for the sling and impact.
    const response = bar % 2 === 1;
    if (pulse === 0 || pulse === 4 || pulse === (response ? 7 : 3)) {
      add('drum', pulse === 0 ? 54 : 58, pulse === 0 ? 0.48 : 0.29, response ? 0.23 : -0.23);
      add('cellos', chord[pulse === 0 ? 0 : 1], 0.32, -0.16);
    }
    if (pulse === 6 || (variation && pulse === 2)) {
      add('snare', 56, 0.15, 0.24);
      if (bar % 4 === 3) add('snare', 55, 0.11, -0.16, beatLength(theme) / 4);
    }
    if (lead && bar % 4 < 2) add('flute', lead - 12, 0.12, response ? 0.31 : -0.29);
    if (variation && pulse % 2 === 1) add('harp', chord[1 + Math.floor(pulse / 2)] + 12, 0.14, 0.12);
  } else if (!battle) {
    const picking = variation ? [0, 1, 4, 2, 3, 5, 2, 4] : [0, 1, 2, 4, 3, 1, 2, 4];
    if (pulse !== 7 || variation)
      add(
        'harp',
        chord[picking[pulse]] + 12,
        pulse === 0 ? 0.31 : 0.17,
        -0.34 + pulse * 0.06,
        (pulse % 2) * 0.028,
      );
    if (lead && (variation || bar < 3)) add('flute', lead, 0.13, 0.24);
    if (bar % 4 === 3 && pulse === 6) add('harp', 81, 0.1, 0.62);
  } else {
    const riff = [0, 0, 2, 1, 0, 2, 1, 3];
    add('cellos', chord[riff[pulse]], pulse % 2 ? 0.18 : 0.32, -0.16);
    if (pulse % 2 === 0 || variation) add('cellos', chord[2 + (pulse % 3)] + 12, 0.14, 0.32, 0.008);
    if ([0, 3, 4].includes(pulse) || (variation && pulse === 6)) add('drum', 60, pulse === 0 ? 0.58 : 0.37);
    if (pulse === 2 || pulse === 6 || (bar % 4 === 3 && pulse >= 5)) add('snare', 60, 0.22, 0.15);
    if (pulse % 2 || variation) add('shaker', 60, 0.105, pulse % 2 ? -0.42 : 0.48);
    if (lead && bar > 1) add('harp', lead, 0.28, 0.16);
    if (variation && lead) add('flute', lead - 12, 0.105, 0.18);
  }
  return notes;
}
