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

  private elapsed?: () => number;

  clear(elapsed?: () => number) {
    this.elapsed = elapsed;
    this.entries = [];
    this.battleStartTime = performance.now() / 1000;
  }

  add(type: CombatLogEntryType, text: string) {
    const t = this.elapsed?.() ?? Math.max(0, performance.now() / 1000 - this.battleStartTime);
    this.entries.push({ timestamp: t, type, text });
    if (this.entries.length > this.MAX) this.entries.shift();
  }

  getAll(): CombatLogEntry[] { return this.entries; }
  getRecent(n: number): CombatLogEntry[] { return this.entries.slice(-n); }
}

export const combatLog = new CombatLog();

export function clockLabel(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':');
}
