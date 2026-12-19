import type { ReplayData, ReplayEvent } from './replayRecorder';
import type { EquipmentVisualComponent } from './components';
import { getSkillDisplayName } from './scriptEngine';
import { text } from '../content/texts';

interface ReplayParticipantState {
  entityId: string;
  name: string;
  side: 'player' | 'enemy';
  maxHp: number;
  currentHp: number;
  alive: boolean;
  spawned: boolean;
  charId?: string;
  equipmentVisual?: EquipmentVisualComponent;
}

interface ReplayTimelineMark {
  t: number;
  label: string;
  kind: 'death' | 'skill' | 'rule' | 'wave';
}

interface ReplayState {
  currentTimeMs: number;
  participants: ReplayParticipantState[];
  latestEvent: ReplayEvent | null;
  activeRuleByCharId: Record<string, string>;
  activeWave: number;
}

export function buildReplayMarks(replay: ReplayData): ReplayTimelineMark[] {
  const names = new Map(replay.participants.map(participant => [participant.entityId, participant.name]));
  const actorName = (entityId: string) => names.get(entityId) ?? text('battle.log.fallback.actor');

  return replay.events.flatMap<ReplayTimelineMark>(event => {
    switch (event.type) {
      case 'death':
        return [{ t: event.t, label: `💀 ${actorName(event.who)}`, kind: 'death' as const }];
      case 'skill':
        return [{ t: event.t, label: `✨ ${getSkillDisplayName(event.skill)}`, kind: 'skill' as const }];
      case 'rule_fired':
        return [{ t: event.t, label: `⚙️ ${event.ruleLabel}`, kind: 'rule' as const }];
      case 'wave_start':
        return [{ t: event.t, label: `🌊 ${text('replay.wave.label')} ${event.wave}`, kind: 'wave' as const }];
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
    equipmentVisual: participant.equipmentVisual,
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
