import type { Rule } from './scriptEngine';

export type ReplayEvent =
  | { t: number; type: 'attack'; from: string; to: string; dmg: number }
  | { t: number; type: 'skill'; who: string; skill: string; target?: string }
  | { t: number; type: 'death'; who: string }
  | { t: number; type: 'rule_fired'; charId: string; ruleId: string; ruleLabel: string }
  | { t: number; type: 'hp_change'; who: string; hp: number; maxHp: number; delta: number; change: 'damage' | 'heal' }
  | { t: number; type: 'wave_start'; wave: number };

export type ReplayEventPayload = ReplayEvent extends infer Event
  ? Event extends { t: number }
    ? Omit<Event, 't'>
    : never
  : never;

export interface ReplayParticipant {
  entityId: string;
  name: string;
  side: 'player' | 'enemy';
  maxHp: number;
  charId?: string;
  spawnTimeMs?: number;
}

export interface ReplayData {
  mode: 'story' | 'sandbox' | 'endless';
  battleLabel: string;
  resultLabel: string;
  startedAt: number;
  durationMs: number;
  participants: ReplayParticipant[];
  scriptsByCharId: Record<string, Rule[]>;
  partyOrder: string[];
  events: ReplayEvent[];
}

export interface ReplayStartPayload {
  mode: ReplayData['mode'];
  battleLabel: string;
  participants: ReplayParticipant[];
  scriptsByCharId: Record<string, Rule[]>;
  partyOrder: string[];
}

export interface ReplayFinishPayload {
  resultLabel: string;
}

function cloneRules(rules: Rule[]): Rule[] {
  return rules.map(rule => ({
    ...rule,
    condition: {
      ...rule.condition,
      param: rule.condition.param ? { ...rule.condition.param } : null,
    },
    conditions: rule.conditions?.map(condition => ({
      ...condition,
      param: condition.param ? { ...condition.param } : null,
    })),
    action: {
      ...rule.action,
      param: rule.action.param ? { ...rule.action.param } : null,
    },
  }));
}

function cloneReplayEvent(event: ReplayEvent): ReplayEvent {
  return { ...event };
}

class ReplayRecorder {
  private current: { base: ReplayData; startedAtMs: number } | null = null;
  private lastBattle: ReplayData | null = null;

  clearLastBattle() {
    this.lastBattle = null;
  }

  startRecording(payload: ReplayStartPayload) {
    this.lastBattle = null;
    this.current = {
      startedAtMs: performance.now(),
      base: {
        mode: payload.mode,
        battleLabel: payload.battleLabel,
        resultLabel: '',
        startedAt: Date.now(),
        durationMs: 0,
        participants: payload.participants.map(participant => ({
          ...participant,
          spawnTimeMs: participant.spawnTimeMs ?? 0,
        })),
        scriptsByCharId: Object.fromEntries(
          Object.entries(payload.scriptsByCharId).map(([charId, rules]) => [charId, cloneRules(rules)]),
        ),
        partyOrder: [...payload.partyOrder],
        events: [],
      },
    };
  }

  registerParticipants(participants: ReplayParticipant[]) {
    if (!this.current || participants.length === 0) return;
    const knownIds = new Set(this.current.base.participants.map(participant => participant.entityId));
    participants.forEach(participant => {
      if (knownIds.has(participant.entityId)) return;
      this.current?.base.participants.push({
        ...participant,
        spawnTimeMs: participant.spawnTimeMs ?? Math.max(0, performance.now() - this.current!.startedAtMs),
      });
      knownIds.add(participant.entityId);
    });
  }

  isRecording(): boolean {
    return this.current !== null;
  }

  record(event: ReplayEventPayload) {
    if (!this.current) return;
    this.current.base.events.push({
      ...event,
      t: Math.max(0, performance.now() - this.current.startedAtMs),
    } as ReplayEvent);
  }

  finishRecording(payload: ReplayFinishPayload) {
    if (!this.current) return;
    const durationMs = Math.max(0, performance.now() - this.current.startedAtMs);
    this.lastBattle = {
      ...this.current.base,
      resultLabel: payload.resultLabel,
      durationMs,
      events: this.current.base.events.map(cloneReplayEvent),
    };
    this.current = null;
  }

  getLastBattle(): ReplayData | null {
    if (!this.lastBattle) return null;
    return {
      ...this.lastBattle,
      participants: this.lastBattle.participants.map(participant => ({ ...participant })),
      scriptsByCharId: Object.fromEntries(
        Object.entries(this.lastBattle.scriptsByCharId).map(([charId, rules]) => [charId, cloneRules(rules)]),
      ),
      partyOrder: [...this.lastBattle.partyOrder],
      events: this.lastBattle.events.map(cloneReplayEvent),
    };
  }
}

export const replayRecorder = new ReplayRecorder();
