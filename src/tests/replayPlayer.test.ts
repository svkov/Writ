import { describe, expect, it } from 'vitest';
import { buildReplayMarks, buildReplayState } from '../core/replayPlayer';
import type { ReplayData } from '../core/replayRecorder';

const replay: ReplayData = {
  mode: 'story',
  battleLabel: 'Тестовый бой',
  resultLabel: 'Победа',
  startedAt: 0,
  durationMs: 12000,
  participants: [
    { entityId: 'hero_1', name: 'Лира', side: 'player', maxHp: 200, charId: 'archer' },
    { entityId: 'enemy_1', name: 'Громила', side: 'enemy', maxHp: 120, charId: 'thug' },
    { entityId: 'enemy_2', name: 'Миньон', side: 'enemy', maxHp: 60, charId: 'cave_minion', spawnTimeMs: 4000 },
  ],
  scriptsByCharId: {
    archer: { version: 1, rules: [] },
  },
  partyOrder: ['archer'],
  events: [
    { t: 0, type: 'wave_start', wave: 1 },
    { t: 500, type: 'rule_fired', charId: 'archer', ruleId: 'r1', ruleLabel: 'Тек. враг существует → Атаковать приоритетную цель' },
    { t: 600, type: 'attack', from: 'hero_1', to: 'enemy_1', dmg: 14 },
    { t: 600, type: 'hp_change', who: 'enemy_1', hp: 106, maxHp: 120, delta: 14, change: 'damage' },
    { t: 3000, type: 'death', who: 'enemy_1' },
  ],
};

describe('replayPlayer', () => {
  it('строит отметки таймлайна с читаемыми подписями', () => {
    const marks = buildReplayMarks(replay);

    expect(marks.map(mark => mark.kind)).toEqual(['wave', 'rule', 'death']);
    expect(marks[2].label).toContain('Громила');
  });

  it('восстанавливает hp, активное правило и активную волну на момент времени', () => {
    const mid = buildReplayState(replay, 1000);
    const enemy = mid.participants.find(participant => participant.entityId === 'enemy_1');
    const delayedEnemy = mid.participants.find(participant => participant.entityId === 'enemy_2');

    expect(enemy?.currentHp).toBe(106);
    expect(enemy?.alive).toBe(true);
    expect(delayedEnemy?.spawned).toBe(false);
    expect(delayedEnemy?.alive).toBe(false);
    expect(mid.activeRuleByCharId.archer).toBe('r1');
    expect(mid.activeWave).toBe(1);

    const end = buildReplayState(replay, replay.durationMs);
    expect(end.participants.find(participant => participant.entityId === 'enemy_1')?.alive).toBe(false);
    expect(end.participants.find(participant => participant.entityId === 'enemy_2')?.spawned).toBe(true);
  });
});
