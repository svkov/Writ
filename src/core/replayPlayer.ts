import type { ReplayData, ReplayEvent } from './replayRecorder';

export interface ReplayParticipantState {
  entityId: string;
  name: string;
  side: 'player' | 'enemy';
  maxHp: number;
  currentHp: number;
  alive: boolean;
  spawned: boolean;
  charId?: string;
}

export interface ReplayTimelineMark {
  t: number;
  label: string;
  kind: 'death' | 'skill' | 'rule' | 'wave';
}

export interface ReplayState {
  currentTimeMs: number;
  participants: ReplayParticipantState[];
  latestEvent: ReplayEvent | null;
  activeRuleByCharId: Record<string, string>;
  activeWave: number;
}

export function buildReplayMarks(replay: ReplayData): ReplayTimelineMark[] {
  const names = new Map(replay.participants.map(participant => [participant.entityId, participant.name]));
  return replay.events.flatMap<ReplayTimelineMark>(event => {
    switch (event.type) {
      case 'death':
        return [{ t: event.t, label: `💀 ${names.get(event.who) ?? event.who}`, kind: 'death' as const }];
      case 'skill':
        return [{ t: event.t, label: `✨ ${event.skill}`, kind: 'skill' as const }];
      case 'rule_fired':
        return [{ t: event.t, label: `⚙️ ${event.ruleLabel}`, kind: 'rule' as const }];
      case 'wave_start':
        return [{ t: event.t, label: `🌊 Волна ${event.wave}`, kind: 'wave' as const }];
      default:
        return [];
    }
  });
}

export function buildReplayState(replay: ReplayData, timeMs: number): ReplayState {
  const clampedTime = Math.max(0, Math.min(timeMs, replay.durationMs));
  const participants = replay.participants.map<ReplayParticipantState>(participant => ({
    entityId: participant.entityId,
    name: participant.name,
    side: participant.side,
    maxHp: participant.maxHp,
    currentHp: (participant.spawnTimeMs ?? 0) <= clampedTime ? participant.maxHp : 0,
    alive: (participant.spawnTimeMs ?? 0) <= clampedTime,
    spawned: (participant.spawnTimeMs ?? 0) <= clampedTime,
    charId: participant.charId,
  }));
  const byId = new Map(participants.map(participant => [participant.entityId, participant]));
  const activeRuleByCharId: Record<string, string> = {};
  let latestEvent: ReplayEvent | null = null;
  let activeWave = 1;

  for (const event of replay.events) {
    if (event.t > clampedTime) break;
    latestEvent = event;

    if (event.type === 'hp_change') {
      const target = byId.get(event.who);
      if (target) {
        target.spawned = true;
        target.maxHp = event.maxHp;
        target.currentHp = Math.max(0, Math.min(event.hp, event.maxHp));
        target.alive = target.currentHp > 0;
      }
      continue;
    }

    if (event.type === 'death') {
      const target = byId.get(event.who);
      if (target) {
        target.spawned = true;
        target.currentHp = 0;
        target.alive = false;
      }
      continue;
    }

    if (event.type === 'rule_fired') {
      activeRuleByCharId[event.charId] = event.ruleId;
      continue;
    }

    if (event.type === 'wave_start') {
      activeWave = event.wave;
    }
  }

  return {
    currentTimeMs: clampedTime,
    participants,
    latestEvent,
    activeRuleByCharId,
    activeWave,
  };
}
