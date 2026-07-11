import { describe, expect, it } from 'vitest';
import {
  AnalyticsClient,
  normalizeFeedbackMessage,
  type FeedbackDraft,
} from '../analytics/track';
import type { BattleCompletedPayload } from '../analytics/battleTelemetry';

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

class TransportStub {
  public readonly beacons: Array<{ url: string; payload: Record<string, unknown> }> = [];
  public readonly requests: Array<{ url: string; keepalive: boolean; payload: Record<string, unknown> }> = [];

  constructor(
    private readonly fetchResults: boolean[] = [],
    private readonly beaconResults: boolean[] = [],
  ) {}

  sendBeacon = (url: string, body: string) => {
    const payload = JSON.parse(body) as Record<string, unknown>;
    this.beacons.push({ url, payload });
    return this.beaconResults.shift() ?? false;
  };

  fetch = async (url: string, body: string, keepalive: boolean) => {
    const payload = JSON.parse(body) as Record<string, unknown>;
    this.requests.push({ url, keepalive, payload });
    return this.fetchResults.shift() ?? true;
  };
}

function createClient(options?: {
  now?: () => number;
  storage?: MemoryStorage;
  transport?: TransportStub;
}) {
  return new AnalyticsClient({
    version: '1.2.3',
    storage: options?.storage,
    transport: options?.transport ?? new TransportStub(),
    now: options?.now,
    createId: () => 'anon-test',
  });
}

function makeFeedbackDraft(overrides: Partial<FeedbackDraft> = {}): FeedbackDraft {
  return {
    category: 'bug',
    levelId: 4,
    message: 'Сломался экран наград',
    screen: 'battle',
    ...overrides,
  };
}

function makeBattleCompletedPayload(overrides: Partial<BattleCompletedPayload> = {}): BattleCompletedPayload {
  return {
    type: 'battle_completed',
    runMode: 'story',
    levelId: 4,
    nodeId: 'main-4',
    battleLabel: 'Крепость',
    outcome: 'victory',
    elapsedSec: 24,
    skipped: false,
    partyHpCurrent: 90,
    partyHpMax: 120,
    partyHpPct: 0.75,
    manualInputUsed: false,
    wonWithoutInput: true,
    objectiveStatuses: [{ id: 'no_losses', status: 'completed' }],
    entityStats: [{
      slot: 0,
      damageDealt: 30,
      damageReceived: 5,
      healingDone: 0,
      scriptFirings: 2,
      scriptSilences: 0,
    }],
    combatTraceSummary: {
      traceCount: 1,
      damageTraceCount: 1,
      healTraceCount: 0,
      damageApplied: 30,
      healingApplied: 0,
      preventedAmount: 3,
      shieldAbsorbed: 0,
      cappedCount: 0,
    },
    partySnapshot: {
      participants: [{ charId: 'archer', level: 2 }],
      ownedRecruitIds: [],
      branchDepths: { archer: { accuracy: 1 } },
      branchAscension: {},
    },
    scriptSnapshot: {
      characters: [{
        charId: 'archer',
        activePresetHash: 'active',
        scriptHash: 'script',
        version: 3,
        ruleCount: 1,
        enabledRuleCount: 1,
        targetPriorityCount: 0,
        enabledTargetPriorityCount: 0,
        conditionFeatureCounts: { 'current_enemy.exists.none': 1 },
        actionFeatureCounts: { 'attack.none': 1 },
      }],
    },
    ...overrides,
  };
}

describe('AnalyticsClient', () => {
  it('создаёт anonId один раз и переиспользует его между сессиями', async () => {
    const storage = new MemoryStorage();
    const transport = new TransportStub();
    const first = createClient({ storage, transport });
    const second = createClient({ storage, transport: new TransportStub() });

    await first.startSession();

    expect(first.getAnonId()).toBe('anon-test');
    expect(second.getAnonId()).toBe('anon-test');
    expect(transport.requests[0]?.payload).toMatchObject({
      type: 'session_start',
      anonId: 'anon-test',
      version: '1.2.3',
    });
  });

  it('дедуплицирует editor_opened в пределах одной сессии', async () => {
    const transport = new TransportStub();
    const client = createClient({ storage: new MemoryStorage(), transport });

    await client.trackEditorOpened();
    await client.trackEditorOpened();

    expect(transport.requests).toHaveLength(1);
    expect(transport.requests[0]?.payload.type).toBe('editor_opened');
  });

  it('шлёт session_end через sendBeacon и считает длительность сессии', async () => {
    const timestamps = [1000, 4000, 6100];
    const transport = new TransportStub([], [true]);
    const client = createClient({
      storage: new MemoryStorage(),
      transport,
      now: () => timestamps.shift() ?? 6100,
    });

    await client.startSession();
    await client.trackSessionEnd();

    expect(transport.beacons).toHaveLength(1);
    expect(transport.beacons[0]?.payload).toMatchObject({
      type: 'session_end',
      durationMs: 5100,
    });
  });

  it('сохраняет событие в буфере и отправляет его при следующем старте', async () => {
    const storage = new MemoryStorage();
    const offlineTransport = new TransportStub([false]);
    const firstClient = createClient({ storage, transport: offlineTransport });

    const firstAttempt = await firstClient.trackEditorOpened();
    expect(firstAttempt).toEqual({
      accepted: true,
      buffered: true,
      delivered: false,
    });

    const onlineTransport = new TransportStub([true, true]);
    const secondClient = createClient({ storage, transport: onlineTransport });
    await secondClient.startSession();

    expect(onlineTransport.requests).toHaveLength(2);
    expect(onlineTransport.requests[0]?.payload.type).toBe('editor_opened');
    expect(onlineTransport.requests[1]?.payload.type).toBe('session_start');
  });

  it('не отправляет события при __noTrack', async () => {
    const storage = new MemoryStorage();
    storage.setItem('__noTrack', '1');
    const transport = new TransportStub();
    const client = createClient({ storage, transport });

    const result = await client.trackChapter1Complete();

    expect(result).toEqual({
      accepted: false,
      buffered: false,
      delivered: false,
    });
    expect(transport.requests).toHaveLength(0);
  });

  it('не дедуплицирует repeatable battle_completed и добавляет session metadata', async () => {
    const transport = new TransportStub();
    const client = createClient({ storage: new MemoryStorage(), transport });

    await client.trackBattleCompleted(makeBattleCompletedPayload({ elapsedSec: 10 }));
    await client.trackBattleCompleted(makeBattleCompletedPayload({ elapsedSec: 20 }));

    expect(transport.requests).toHaveLength(2);
    expect(transport.requests[0]?.payload).toMatchObject({
      type: 'battle_completed',
      anonId: 'anon-test',
      sessionId: 'session-anon-test',
      version: '1.2.3',
      elapsedSec: 10,
    });
    expect(transport.requests[1]?.payload).toMatchObject({
      type: 'battle_completed',
      sessionId: 'session-anon-test',
      elapsedSec: 20,
    });
  });

  it('не отправляет battle_completed при __noTrack', async () => {
    const storage = new MemoryStorage();
    storage.setItem('__noTrack', '1');
    const transport = new TransportStub();
    const client = createClient({ storage, transport });

    const result = await client.trackBattleCompleted(makeBattleCompletedPayload());

    expect(result).toEqual({
      accepted: false,
      buffered: false,
      delivered: false,
    });
    expect(transport.requests).toHaveLength(0);
  });

  it('фидбек использует тот же anonId и обрезает пустые сообщения', async () => {
    const storage = new MemoryStorage();
    const transport = new TransportStub();
    const client = createClient({ storage, transport });

    await client.startSession();
    const empty = await client.submitFeedback(makeFeedbackDraft({ message: '   ' }));
    const sent = await client.submitFeedback(makeFeedbackDraft({ message: '  Нода неочевидна  ' }));

    expect(empty.accepted).toBe(false);
    expect(sent).toEqual({
      accepted: true,
      buffered: false,
      delivered: true,
    });
    expect(transport.requests[1]?.payload).toMatchObject({
      anonId: 'anon-test',
      message: 'Нода неочевидна',
      version: '1.2.3',
      screen: 'battle',
      levelId: 4,
    });
  });
});

describe('normalizeFeedbackMessage', () => {
  it('обрезает пробелы по краям', () => {
    expect(normalizeFeedbackMessage('  привет  ')).toBe('привет');
  });
});
