import { describe, expect, it } from 'vitest';
import {
  buildBattleReport,
  parseBattleReportArgs,
} from './battle-report.mjs';

function battle(overrides = {}) {
  return {
    type: 'battle_completed',
    anonId: 'anon-1',
    sessionId: 'session-1',
    ts: Date.parse('2026-06-29T10:00:00.000Z'),
    version: '1.2.3',
    runMode: 'story',
    levelId: 7,
    nodeId: 's5',
    battleLabel: 'Болотная засада',
    outcome: 'victory',
    elapsedSec: 24,
    skipped: false,
    partyHpPct: 0.82,
    manualInputUsed: false,
    wonWithoutInput: true,
    partySnapshot: {
      participants: [
        { charId: 'archer', level: 6 },
        { charId: 'healer', level: 5 },
        { charId: 'paladin', level: 5 },
        { charId: 'zara', level: 4 },
        { charId: 'kaios', level: 4 },
        { charId: 'grim', level: 4 },
      ],
    },
    ...overrides,
  };
}

describe('battle telemetry report', () => {
  it('flags high-win short Chapter 2 levels as too_easy', () => {
    const rows = buildBattleReport([
      battle({ anonId: 'p1', elapsedSec: 20, partyHpPct: 0.9 }),
      battle({ anonId: 'p2', elapsedSec: 24, partyHpPct: 0.8 }),
      battle({ anonId: 'p3', elapsedSec: 28, partyHpPct: 0.75 }),
      battle({ anonId: 'p4', elapsedSec: 31, partyHpPct: 0.72 }),
      battle({ anonId: 'p5', elapsedSec: 34, partyHpPct: 0.78 }),
    ], { chapter: 2 });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      levelId: 7,
      nodeId: 's5',
      attempts: 5,
      uniquePlayers: 5,
      winRate: 1,
      medianDurationSec: 28,
      medianPartyHpPct: 0.78,
      manualInputRate: 0,
      autoWinRate: 1,
      retryRate: 0,
      dominantPartyShape: 'archer+grim+healer+kaios+paladin+zara',
      notes: ['too_easy'],
    });
  });

  it('marks low samples without overclaiming too_easy', () => {
    const rows = buildBattleReport([
      battle({ anonId: 'p1' }),
      battle({ anonId: 'p2' }),
    ], { chapter: 2 });

    expect(rows[0].notes).toEqual(['low_sample']);
  });

  it('excludes sandbox, endless and skipped fights from default story report', () => {
    const rows = buildBattleReport([
      battle({ runMode: 'sandbox', levelId: 7, nodeId: 'sandbox-7' }),
      battle({ runMode: 'endless', levelId: 999, nodeId: 'endless1' }),
      battle({ skipped: true, levelId: 7, nodeId: 's5' }),
      battle({ levelId: 8, nodeId: 's6' }),
    ], { chapter: 2 });

    expect(rows).toEqual([
      expect.objectContaining({ levelId: 8, nodeId: 's6', attempts: 1 }),
    ]);
  });

  it('marks skip_noise when skipped fights are explicitly included', () => {
    const rows = buildBattleReport([
      battle({ skipped: true, levelId: 7, nodeId: 's5' }),
      battle({ levelId: 7, nodeId: 's5' }),
    ], { chapter: 2, includeSkipped: true });

    expect(rows[0]).toMatchObject({
      attempts: 2,
      notes: ['low_sample', 'skip_noise'],
    });
  });

  it('computes retry and wall flags from repeated defeats', () => {
    const rows = buildBattleReport([
      battle({ anonId: 'p1', outcome: 'defeat', wonWithoutInput: false, partyHpPct: 0, elapsedSec: 12 }),
      battle({ anonId: 'p1', outcome: 'defeat', wonWithoutInput: false, partyHpPct: 0, elapsedSec: 14 }),
      battle({ anonId: 'p2', outcome: 'defeat', wonWithoutInput: false, partyHpPct: 0, elapsedSec: 16 }),
      battle({ anonId: 'p2', outcome: 'victory', wonWithoutInput: false, manualInputUsed: true, partyHpPct: 0.1, elapsedSec: 40 }),
      battle({ anonId: 'p3', outcome: 'defeat', wonWithoutInput: false, partyHpPct: 0, elapsedSec: 18 }),
    ], { chapter: 2 });

    expect(rows[0]).toMatchObject({
      attempts: 5,
      uniquePlayers: 3,
      winRate: 0.2,
      manualInputRate: 0.2,
      autoWinRate: 0,
      retryRate: 0.667,
      notes: ['wall'],
    });
  });

  it('filters full-roster cohort and CLI args', () => {
    const starter = battle({
      anonId: 'starter',
      partySnapshot: { participants: [{ charId: 'archer', level: 2 }] },
    });
    const fullRoster = battle({ anonId: 'full' });

    expect(buildBattleReport([starter, fullRoster], { chapter: 2, cohort: 'full-roster' }))
      .toEqual([expect.objectContaining({ uniquePlayers: 1 })]);

    expect(parseBattleReportArgs(['--chapter', '2', '--cohort', 'full-roster', '--json'])).toMatchObject({
      chapter: 2,
      cohort: 'full-roster',
      json: true,
      storyOnly: true,
    });
  });
});
