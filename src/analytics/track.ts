import {
  ANALYTICS_ANON_ID_STORAGE_KEY,
  ANALYTICS_NO_TRACK_STORAGE_KEY,
  ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
} from '../core/storageRegistry';
import type { BattleCompletedPayload } from './battleTelemetry';

type FunnelEventName =
  | 'session_start'
  | 'editor_opened'
  | 'first_auto_win'
  | 'chapter1_complete'
  | 'session_end';

export type FeedbackCategory = 'confused' | 'bug' | 'boring' | 'other';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface BufferedRequest {
  id: string;
  kind: 'event' | 'feedback';
  url: '/e' | '/feedback';
  payload: Record<string, unknown>;
  keepalive: boolean;
}

interface DeliveryTransport {
  sendBeacon?: (url: string, body: string) => boolean;
  fetch: (url: string, body: string, keepalive: boolean) => boolean | Promise<boolean>;
}

interface AnalyticsClientOptions {
  version: string;
  storage?: StorageLike;
  transport: DeliveryTransport;
  now?: () => number;
  createId?: () => string;
}

export interface FeedbackDraft {
  category: FeedbackCategory;
  levelId: number | null;
  message: string;
  screen: string;
}

export interface QueueResult {
  accepted: boolean;
  buffered: boolean;
  delivered: boolean;
}

const ANON_ID_KEY = ANALYTICS_ANON_ID_STORAGE_KEY;
const BUFFER_KEY = ANALYTICS_TRACK_BUFFER_STORAGE_KEY;
const NO_TRACK_KEY = ANALYTICS_NO_TRACK_STORAGE_KEY;

function defaultNow() {
  return Date.now();
}

function defaultCreateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `anon-${Math.random().toString(36).slice(2, 10)}`;
}

function isNoTrackValue(value: string | null): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== '' && normalized !== '0' && normalized !== 'false' && normalized !== 'off';
}

export function normalizeFeedbackMessage(message: string): string {
  return message.trim();
}

export class AnalyticsClient {
  private anonId: string | null = null;
  private readonly now: () => number;
  private readonly createId: () => string;
  private sessionEnded = false;
  private sessionStartedAt: number | null = null;
  private seenThisSession = new Set<FunnelEventName>();
  private readonly sessionId: string;

  constructor(
    private readonly options: AnalyticsClientOptions,
  ) {
    this.now = options.now ?? defaultNow;
    this.createId = options.createId ?? defaultCreateId;
    this.sessionId = `session-${this.createId()}`;
  }

  getAnonId(): string {
    if (this.anonId) return this.anonId;

    const saved = this.options.storage?.getItem(ANON_ID_KEY);
    if (saved) {
      this.anonId = saved;
      return saved;
    }

    const created = this.createId();
    this.options.storage?.setItem(ANON_ID_KEY, created);
    this.anonId = created;
    return created;
  }

  async startSession(): Promise<QueueResult> {
    if (this.sessionStartedAt === null) {
      this.sessionStartedAt = this.now();
    }
    this.sessionEnded = false;
    await this.flush();
    return this.trackEvent('session_start', { version: this.options.version });
  }

  async trackEditorOpened(): Promise<QueueResult> {
    return this.trackEvent('editor_opened');
  }

  async trackFirstAutoWin(levelId: number): Promise<QueueResult> {
    return this.trackEvent('first_auto_win', { levelId });
  }

  async trackChapter1Complete(): Promise<QueueResult> {
    return this.trackEvent('chapter1_complete');
  }

  async trackSessionEnd(): Promise<QueueResult> {
    if (this.sessionEnded) {
      return { accepted: false, buffered: false, delivered: false };
    }

    this.sessionEnded = true;
    const durationMs = this.sessionStartedAt === null
      ? 0
      : Math.max(0, this.now() - this.sessionStartedAt);

    return this.trackEvent('session_end', { durationMs }, true);
  }

  async trackBattleCompleted(payload: BattleCompletedPayload): Promise<QueueResult> {
    if (this.isTrackingDisabled()) {
      return { accepted: false, buffered: false, delivered: false };
    }

    return this.enqueueRequest({
      kind: 'event',
      url: '/e',
      payload: {
        ...this.buildEventMetadata(),
        ...payload,
      },
      keepalive: true,
    });
  }

  async submitFeedback(draft: FeedbackDraft): Promise<QueueResult> {
    const message = normalizeFeedbackMessage(draft.message);
    if (!message) {
      return { accepted: false, buffered: false, delivered: false };
    }

    return this.enqueueRequest({
      kind: 'feedback',
      url: '/feedback',
      payload: {
        anonId: this.getAnonId(),
        category: draft.category,
        levelId: draft.levelId,
        message,
        screen: draft.screen,
        ts: this.now(),
        version: this.options.version,
      },
      keepalive: true,
    });
  }

  async flush(): Promise<boolean> {
    const queue = this.readQueue();
    if (queue.length === 0) return true;

    const remaining: BufferedRequest[] = [];

    for (const item of queue) {
      if (item.kind === 'event' && this.isTrackingDisabled()) {
        remaining.push(item);
        continue;
      }

      const delivered = await this.deliver(item);
      if (!delivered) {
        remaining.push(item, ...queue.slice(queue.indexOf(item) + 1));
        this.writeQueue(remaining);
        return false;
      }
    }

    this.writeQueue(remaining);
    return remaining.length === 0;
  }

  private async trackEvent(
    type: FunnelEventName,
    extra: Record<string, unknown> = {},
    keepalive = false,
  ): Promise<QueueResult> {
    if (this.seenThisSession.has(type)) {
      return { accepted: false, buffered: false, delivered: false };
    }

    this.seenThisSession.add(type);

    if (this.isTrackingDisabled()) {
      return { accepted: false, buffered: false, delivered: false };
    }

    return this.enqueueRequest({
      kind: 'event',
      url: '/e',
      payload: {
        ...this.buildEventMetadata(),
        type,
        ...extra,
      },
      keepalive,
    });
  }

  private buildEventMetadata(): { anonId: string; sessionId: string; ts: number; version: string } {
    return {
      anonId: this.getAnonId(),
      sessionId: this.sessionId,
      ts: this.now(),
      version: this.options.version,
    };
  }

  private async enqueueRequest(item: Omit<BufferedRequest, 'id'>): Promise<QueueResult> {
    const queue = this.readQueue();
    const buffered: BufferedRequest = {
      ...item,
      id: `${item.kind}-${this.now()}-${queue.length + 1}`,
    };
    queue.push(buffered);
    this.writeQueue(queue);

    const delivered = await this.flush();
    return {
      accepted: true,
      buffered: !delivered,
      delivered,
    };
  }

  private async deliver(item: BufferedRequest): Promise<boolean> {
    const body = JSON.stringify(item.payload);

    if (item.keepalive && this.options.transport.sendBeacon) {
      try {
        if (this.options.transport.sendBeacon(item.url, body)) {
          return true;
        }
      } catch {
        // Fallback to fetch below.
      }
    }

    try {
      return await this.options.transport.fetch(item.url, body, item.keepalive);
    } catch {
      return false;
    }
  }

  private isTrackingDisabled(): boolean {
    return isNoTrackValue(this.options.storage?.getItem(NO_TRACK_KEY) ?? null);
  }

  private readQueue(): BufferedRequest[] {
    const raw = this.options.storage?.getItem(BUFFER_KEY);
    if (!raw) return [];

    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed as BufferedRequest[] : [];
    } catch {
      return [];
    }
  }

  private writeQueue(queue: BufferedRequest[]) {
    if (!this.options.storage) return;
    this.options.storage.setItem(BUFFER_KEY, JSON.stringify(queue));
  }
}

function createBrowserTransport(): DeliveryTransport {
  return {
    sendBeacon: (url, body) => {
      if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
        return false;
      }

      return navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    },
    fetch: async (url, body, keepalive) => {
      if (typeof fetch !== 'function') return false;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body,
        keepalive,
      });
      return response.ok;
    },
  };
}

export const analyticsTracker = new AnalyticsClient({
  version: __APP_VERSION__,
  storage: typeof localStorage === 'undefined' ? undefined : localStorage,
  transport: createBrowserTransport(),
});
