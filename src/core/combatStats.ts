export type ObjectiveCriterion =
  | { type: 'no_ally_deaths' }
  | { type: 'first_enemy_kill'; enemyName: string }
  | { type: 'time_limit'; seconds: number }
  | { type: 'skill_uses'; skillId: string; count: number }
  | { type: 'no_healing' }
  | { type: 'exclude_character'; charId: string };

export interface ObjectiveReward {
  xpBonus?: number;
  gold?: number;
  guaranteedDrop?: boolean;
}

export interface LevelObjective {
  id: string;
  description: string;
  reward: ObjectiveReward;
  criterion: ObjectiveCriterion;
}

export type ObjectiveStatus = 'pending' | 'completed' | 'failed';

export interface ObjectiveState {
  objective: LevelObjective;
  status: ObjectiveStatus;
}

export class CombatStats {
  private objectives: LevelObjective[] = [];
  private partyCharIds = new Set<string>();
  private enemyKillOrder: string[] = [];
  private skillUses = new Map<string, number>();
  private allyDeaths = 0;
  private playerHeals = 0;
  private elapsedSec = 0;
  private ended = false;
  private victory = false;

  start(objectives: LevelObjective[], partyCharIds: string[]) {
    this.objectives = objectives;
    this.partyCharIds = new Set(partyCharIds);
    this.enemyKillOrder = [];
    this.skillUses.clear();
    this.allyDeaths = 0;
    this.playerHeals = 0;
    this.elapsedSec = 0;
    this.ended = false;
    this.victory = false;
  }

  reset() {
    this.start([], []);
  }

  tick(deltaTime: number) {
    if (!this.ended) this.elapsedSec += deltaTime;
  }

  recordDefeat(name: string, side: 'player' | 'enemy') {
    if (side === 'player') this.allyDeaths++;
    else this.enemyKillOrder.push(name);
  }

  recordSkillUse(skillId: string, side: 'player' | 'enemy') {
    if (side !== 'player') return;
    this.skillUses.set(skillId, (this.skillUses.get(skillId) ?? 0) + 1);
  }

  recordHeal(side: 'player' | 'enemy') {
    if (side === 'player') this.playerHeals++;
  }

  finish(victory: boolean) {
    this.ended = true;
    this.victory = victory;
  }

  getStates(): ObjectiveState[] {
    return this.objectives.map(objective => ({ objective, status: this.evaluate(objective.criterion) }));
  }

  getEarnedXpBonus(): number {
    return this.getStates()
      .filter(state => state.status === 'completed')
      .reduce((sum, state) => sum + (state.objective.reward.xpBonus ?? 0), 0);
  }

  private evaluate(criterion: ObjectiveCriterion): ObjectiveStatus {
    switch (criterion.type) {
      case 'no_ally_deaths':
        if (this.allyDeaths > 0) return 'failed';
        return this.victory ? 'completed' : 'pending';
      case 'first_enemy_kill':
        if (this.enemyKillOrder.length === 0) return this.ended ? 'failed' : 'pending';
        return this.enemyKillOrder[0] === criterion.enemyName ? 'completed' : 'failed';
      case 'time_limit':
        if (this.elapsedSec > criterion.seconds) return 'failed';
        return this.victory ? 'completed' : 'pending';
      case 'skill_uses':
        if ((this.skillUses.get(criterion.skillId) ?? 0) >= criterion.count) return 'completed';
        return this.ended ? 'failed' : 'pending';
      case 'no_healing':
        if (this.playerHeals > 0) return 'failed';
        return this.victory ? 'completed' : 'pending';
      case 'exclude_character':
        if (this.partyCharIds.has(criterion.charId)) return 'failed';
        return this.victory ? 'completed' : 'pending';
    }
  }
}

export const combatStats = new CombatStats();
