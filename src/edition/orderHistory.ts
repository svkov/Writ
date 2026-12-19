import type { CharacterScript } from '../core/scriptEngine';

// Each entry represents one gesture, even if it adds several actions.
export class OrderHistory {
  private entries: CharacterScript[] = [];
  private index = -1;

  get canUndo() {
    return this.index > 0;
  }
  get canRedo() {
    return this.index + 1 < this.entries.length;
  }

  sync(script: CharacterScript) {
    // A change in the advanced editor or the active preset starts a new timeline.
    if (JSON.stringify(this.entries[this.index]) !== JSON.stringify(script)) {
      this.entries = [structuredClone(script)];
      this.index = 0;
    }
  }

  push(script: CharacterScript) {
    if (JSON.stringify(this.entries[this.index]) === JSON.stringify(script)) return;
    this.entries.splice(this.index + 1);
    this.entries.push(structuredClone(script));
    if (this.entries.length > 40) this.entries.shift();
    this.index = this.entries.length - 1;
  }

  move(delta: 1 | -1) {
    const next = this.entries[this.index + delta];
    if (!next) return;
    this.index += delta;
    return structuredClone(next);
  }
}
