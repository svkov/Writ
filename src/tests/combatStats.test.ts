import { beforeEach, describe, expect, it } from 'vitest';
import { CombatStats, LevelObjective } from '../core/combatStats';

const objective = (criterion: LevelObjective['criterion'], xpBonus = 10): LevelObjective => ({
  id: criterion.type,
  description: criterion.type,
  reward: { xpBonus },
  criterion,
});

describe('CombatStats', () => {
  let stats: CombatStats;

  beforeEach(() => {
    stats = new CombatStats();
  });

  it('проваливает задачу без потерь после смерти союзника', () => {
    stats.start([objective({ type: 'no_ally_deaths' })], ['archer']);
    stats.recordDefeat('Лира', 'player');
    expect(stats.getStates()[0].status).toBe('failed');
  });

  it('проверяет первого убитого врага', () => {
    stats.start([objective({ type: 'first_enemy_kill', enemyName: 'Лекарь' })], ['archer']);
    stats.recordDefeat('Лекарь', 'enemy');
    expect(stats.getStates()[0].status).toBe('completed');
  });

  it('проваливает лимит времени сразу после превышения', () => {
    stats.start([objective({ type: 'time_limit', seconds: 10 })], ['archer']);
    stats.tick(10.1);
    expect(stats.getStates()[0].status).toBe('failed');
  });

  it('считает только применения скиллов игрока', () => {
    stats.start([objective({ type: 'skill_uses', skillId: 'volley', count: 2 })], ['archer']);
    stats.recordSkillUse('volley', 'enemy');
    stats.recordSkillUse('volley', 'player');
    stats.recordSkillUse('volley', 'player');
    expect(stats.getStates()[0].status).toBe('completed');
  });

  it('проваливает запрет лечения после лечения игроком', () => {
    stats.start([objective({ type: 'no_healing' })], ['healer']);
    stats.recordHeal('player');
    expect(stats.getStates()[0].status).toBe('failed');
  });

  it('проверяет состав и начисляет XP только за выполненные задачи', () => {
    stats.start([
      objective({ type: 'exclude_character', charId: 'paladin' }, 30),
      objective({ type: 'no_ally_deaths' }, 20),
    ], ['archer', 'healer']);
    stats.finish(true);
    expect(stats.getStates().map(state => state.status)).toEqual(['completed', 'completed']);
    expect(stats.getEarnedXpBonus()).toBe(50);
  });
});
