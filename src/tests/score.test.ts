import { describe, expect, it } from 'vitest';
import { scoreStep, beatLength } from '../edition/score';
import { synthesize, type Sample } from '../edition/soundBank';

describe('WRIT sound', () => {
  it('shares the melodic mode but adds a faster rhythmic section in battle', () => {
    const score = (theme: 'camp' | 'siege' | 'battle') =>
      Array.from({ length: 128 }, (_, step) => scoreStep(theme, step)).flat();
    expect(beatLength('siege')).toBeLessThan(beatLength('camp'));
    expect(beatLength('battle')).toBeLessThan(beatLength('siege'));
    const drums = (theme: 'battle' | 'siege') => score(theme).filter((n) => n.instrument === 'drum').length;
    expect(drums('siege')).toBeGreaterThan(0);
    expect(drums('siege')).toBeLessThan(drums('battle'));
    expect(score('camp').some((n) => n.instrument === 'drum')).toBe(false);
    expect(score('battle').some((n) => n.instrument === 'drum')).toBe(true);
    for (const theme of ['camp', 'siege', 'battle'] as const) {
      expect(scoreStep(theme, 0)).toEqual(scoreStep(theme, 128));
      expect(score(theme).every((n) => Number.isFinite(n.midi) && n.level > 0 && n.level < 1)).toBe(true);
    }
  });
  it('every instrument and cue produces a finite signal with quiet endpoints', () => {
    const names: Sample[] = [
      'harp',
      'strings',
      'flute',
      'cellos',
      'drum',
      'snare',
      'shaker',
      'surf',
      'gust',
      'bird',
      'page',
      'embers',
      'chime',
      'draw',
      'arrow',
      'blade',
      'axe',
      'magic',
      'vial',
      'heal',
      'shield',
      'impact',
      'clang',
      'step',
      'click',
      'equip',
      'learn',
    ];
    for (const name of names) {
      const samples = synthesize(name);
      expect(samples.every((n) => Number.isFinite(n) && Math.abs(n) <= 1)).toBe(true);
      expect(samples.some((n) => Math.abs(n) > 0.1)).toBe(true);
      expect(Math.abs(samples[0])).toBe(0);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.005);
    }
  });
});
