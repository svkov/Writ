import { describe, expect, it } from 'vitest';
import { PlayerSettings } from '../core/playerSettings';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

describe('PlayerSettings', () => {
  it('сохраняет выбранную скорость боя между инстансами', () => {
    const storage = new MemoryStorage();
    const first = new PlayerSettings(storage);
    first.setBattleSpeed(4);

    const second = new PlayerSettings(storage);
    expect(second.getBattleSpeed()).toBe(4);
  });

  it('reset возвращает скорость к 1x и чистит storage', () => {
    const storage = new MemoryStorage();
    const settings = new PlayerSettings(storage);
    settings.setBattleSpeed(8);

    settings.reset();

    expect(settings.getBattleSpeed()).toBe(1);
    expect(storage.getItem('automate_rpg_player_settings_v1')).toBeNull();
  });

  it('игнорирует невалидную сохранённую скорость', () => {
    const storage = new MemoryStorage();
    storage.setItem('automate_rpg_player_settings_v1', JSON.stringify({ battleSpeed: 3 }));

    expect(new PlayerSettings(storage).getBattleSpeed()).toBe(1);
  });
});
