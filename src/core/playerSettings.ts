export type BattleSpeed = 0 | 1 | 2 | 4 | 8;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const STORAGE_KEY = 'automate_rpg_player_settings_v1';
const VALID_BATTLE_SPEEDS = new Set<BattleSpeed>([0, 1, 2, 4, 8]);

interface PlayerSettingsData {
  battleSpeed: BattleSpeed;
}

function isBattleSpeed(value: unknown): value is BattleSpeed {
  return typeof value === 'number' && VALID_BATTLE_SPEEDS.has(value as BattleSpeed);
}

export class PlayerSettings {
  private data: PlayerSettingsData = { battleSpeed: 1 };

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

  reset() {
    this.data = { battleSpeed: 1 };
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
      if (isBattleSpeed(parsed.battleSpeed)) {
        this.data.battleSpeed = parsed.battleSpeed;
      }
    } catch {
      this.data = { battleSpeed: 1 };
    }
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
  }
}

export const playerSettings = new PlayerSettings(typeof localStorage === 'undefined' ? undefined : localStorage);
