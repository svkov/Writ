const cycle = 20 * 60;
const morning = 150; // 09:00

// Use real seconds of visible play, even in a paused or accelerated battle.
export class WorldClock {
  private offset: number;
  private started: number | null;

  constructor(saved: string | null, now: number, visible: boolean) {
    const seconds = Number(saved);
    this.offset = saved?.trim() && seconds >= 0 && seconds < cycle ? seconds : morning;
    this.started = visible ? now : null;
  }

  seconds(now: number) {
    const elapsed = this.started === null ? 0 : Math.max(0, now - this.started) / 1000;
    return (this.offset + elapsed) % cycle;
  }

  setVisible(visible: boolean, now: number) {
    this.offset = this.seconds(now);
    this.started = visible ? now : null;
  }
}

export function timeLabel(seconds: number) {
  const minutes = (360 + Math.floor((seconds * 1440) / cycle)) % 1440;
  const h = Math.floor(minutes / 60);
  const phase = h < 5 || h >= 19 ? 'Ночь' : h < 7 ? 'Рассвет' : h >= 17 ? 'Закат' : 'День';
  return phase + ' · ' + String(h).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

export function sunPosition(seconds: number) {
  const angle = (seconds * 2 * Math.PI) / cycle;
  const height = Math.sin(angle);
  const fraction = Math.min(1, Math.abs(height) / 0.41);
  const blend = fraction * fraction * (3 - 2 * fraction);
  return {
    day: height > 0 ? blend : 0,
    night: height < 0 ? blend : 0,
    height,
    east: Math.cos(angle),
  };
}
