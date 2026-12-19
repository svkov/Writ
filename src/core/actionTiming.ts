// Both the simulation and the pose sampler use game seconds, even in a skipped fight.
export const castSeconds = 0.5;
export const approachSeconds = 0.34;
export const swingSeconds = 0.32;
export const returnSeconds = 0.34;
export const meleeSeconds = approachSeconds + swingSeconds + returnSeconds;
export const releasePhase = 0.48;

export class ActionTimers {
  private remaining = new Map<string, { left: number; duration: number }>();

  start(id: string, duration: number) {
    this.remaining.set(id, { left: duration, duration });
  }

  fraction(id: string) {
    const action = this.remaining.get(id);
    return action ? action.left / action.duration : 0;
  }

  advance(seconds: number) {
    for (const [id, timer] of this.remaining) {
      timer.left -= seconds;
      if (timer.left < 1e-8) this.remaining.delete(id);
    }
  }

  clear() {
    this.remaining.clear();
  }
}
