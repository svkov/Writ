import { describe, expect, it } from 'vitest';
import { sunPosition, timeLabel, WorldClock } from '../edition/solarTime';

describe('Арден · сутки', () => {
  it('проводит по десять минут между восходом и закатом, включая переход через полночь', () => {
    const clock = new WorldClock('0', 350, true);
    const label = (minutes: number) => timeLabel(clock.seconds(350 + minutes * 60_000));
    expect([0, 5, 10, 15, 20, 45].map(label)).toEqual([
      'Рассвет · 06:00',
      'День · 12:00',
      'Закат · 18:00',
      'Ночь · 00:00',
      'Рассвет · 06:00',
      'День · 12:00',
    ]);
  });

  it('время не идёт в скрытой вкладке и восстанавливается после перезапуска', () => {
    const clock = new WorldClock('892', 0, true);
    clock.setVisible(false, 7500);
    expect(clock.seconds(200_000)).toBe(899.5);
    clock.setVisible(true, 200_000);
    const persisted = String(clock.seconds(200_500));
    const restored = new WorldClock(persisted, 0, false);
    expect(restored.seconds(80_000)).toBe(900);
    restored.setVisible(true, 80_000);
    expect(restored.seconds(81_000)).toBe(901);
  });

  it.each([null, '', '  ', 'not-a-number', '-1', '1200', 'Infinity'])(
    'начинает утром при значении %s',
    (raw) => {
      expect(timeLabel(new WorldClock(raw, 0, true).seconds(0))).toBe('День · 09:00');
    },
  );

  it('свет плавно переходит через сумерки и границу суток', () => {
    expect(sunPosition(300)).toMatchObject({ day: 1, night: 0 });
    expect(sunPosition(900)).toMatchObject({ day: 0, night: 1 });
    for (const boundary of [600, 1200]) {
      const before = sunPosition(boundary - 0.1);
      const after = sunPosition((boundary + 0.1) % 1200);
      expect(before.day + before.night).toBeLessThan(0.001);
      expect(after.day + after.night).toBeLessThan(0.001);
      expect(before.east).toBeCloseTo(after.east);
    }
    expect(sunPosition(20).day).toBeLessThan(sunPosition(40).day);
    expect(sunPosition(620).night).toBeLessThan(sunPosition(640).night);
  });
});
