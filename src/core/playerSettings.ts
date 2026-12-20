import { PLAYER_SETTINGS_STORAGE_KEY } from './storageRegistry';

export type BattleSpeed = 0 | 1 | 2 | 4 | 8;

export const PREP_RIGHT_PANEL_WIDTH_DEFAULT = 380;
export const PREP_RIGHT_PANEL_WIDTH_MIN = 280;
export const PREP_RIGHT_PANEL_WIDTH_MAX = 600;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const STORAGE_KEY = PLAYER_SETTINGS_STORAGE_KEY;
const VALID_BATTLE_SPEEDS = new Set<BattleSpeed>([0, 1, 2, 4, 8]);

export interface AudioSettings {
  music: number;
  effects: number;
  voice: number;
  muted: boolean;
}

const defaultAudio: AudioSettings = { music: 42, effects: 62, voice: 85, muted: false };

function audioSettings(raw: Partial<AudioSettings>): AudioSettings {
  const volume = (v: unknown, fallback: number) => typeof v === 'number' && Number.isFinite(v)
    ? Math.max(0, Math.min(100, Math.round(v))) : fallback;
  return {
    music: volume(raw.music, defaultAudio.music),
    effects: volume(raw.effects, defaultAudio.effects),
    voice: volume(raw.voice, defaultAudio.voice),
    muted: raw.muted === true,
  };
}

interface PlayerSettingsData {
  audio?: AudioSettings;
  battleSpeed: BattleSpeed;
  prepRightPanelWidth: number;
}

function isBattleSpeed(value: unknown): value is BattleSpeed {
  return typeof value === 'number' && VALID_BATTLE_SPEEDS.has(value as BattleSpeed);
}

function clampPrepRightPanelWidth(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(
    PREP_RIGHT_PANEL_WIDTH_MIN,
    Math.min(PREP_RIGHT_PANEL_WIDTH_MAX, Math.round(value)),
  );
}

export class PlayerSettings {
  private data: PlayerSettingsData = {
    battleSpeed: 1,
    prepRightPanelWidth: PREP_RIGHT_PANEL_WIDTH_DEFAULT,
  };

  constructor(private storage?: StorageLike) {
    this.load();
  }

  getBattleSpeed(): BattleSpeed {
    return this.data.battleSpeed;
  }

  setBattleSpeed(speed: BattleSpeed) {
    this.data.battleSpeed = speed;
    this.save();
  }

  getPrepRightPanelWidth(): number {
    return this.data.prepRightPanelWidth;
  }

  setPrepRightPanelWidth(width: number) {
    const clamped = clampPrepRightPanelWidth(width);
    if (clamped === null) return;
    this.data.prepRightPanelWidth = clamped;
    this.save();
  }

  getAudio(): AudioSettings {
    return { ...(this.data.audio ?? defaultAudio) };
  }

  setAudio(audio: AudioSettings) {
    this.data.audio = audioSettings(audio);
    this.save();
  }

  reset() {
    const { audio } = this.data;
    this.data = {
      battleSpeed: 1,
      prepRightPanelWidth: PREP_RIGHT_PANEL_WIDTH_DEFAULT,
    };
    // Starting another campaign should not unexpectedly turn the speakers back on.
    if (audio) {
      this.data.audio = audio;
      this.save();
      return;
    }
    if (typeof this.storage?.removeItem === 'function') {
      this.storage.removeItem(STORAGE_KEY);
      return;
    }
    this.save();
  }

  private load() {
    const raw = this.storage?.getItem(STORAGE_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as Partial<PlayerSettingsData>;
      if (parsed.audio) this.data.audio = audioSettings(parsed.audio);
      if (isBattleSpeed(parsed.battleSpeed)) {
        this.data.battleSpeed = parsed.battleSpeed;
      }
      const clampedWidth = clampPrepRightPanelWidth(parsed.prepRightPanelWidth);
      if (clampedWidth !== null) {
        this.data.prepRightPanelWidth = clampedWidth;
      }
    } catch {
      this.data = {
        battleSpeed: 1,
        prepRightPanelWidth: PREP_RIGHT_PANEL_WIDTH_DEFAULT,
      };
    }
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
  }
}

export const playerSettings = new PlayerSettings(typeof localStorage === 'undefined' ? undefined : localStorage);
