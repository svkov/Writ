export type CombatLogEntryType = 'attack' | 'skill' | 'death' | 'script' | 'target';

export interface CombatLogEntry {
  timestamp: number;
  type: CombatLogEntryType;
  text: string;
}

class CombatLog {
  private entries: CombatLogEntry[] = [];
  private battleStartTime = 0;
  private readonly MAX = 200;

  clear() {
    this.entries = [];
    this.battleStartTime = performance.now() / 1000;
  }

  add(type: CombatLogEntryType, text: string) {
    const t = Math.max(0, performance.now() / 1000 - this.battleStartTime);
    this.entries.push({ timestamp: t, type, text });
    if (this.entries.length > this.MAX) this.entries.shift();
  }

  getAll(): CombatLogEntry[] { return this.entries; }
  getRecent(n: number): CombatLogEntry[] { return this.entries.slice(-n); }
}

export const combatLog = new CombatLog();
