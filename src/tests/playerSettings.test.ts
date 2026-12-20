import { describe, expect, it } from 'vitest';
import { PLAYER_SETTINGS_STORAGE_KEY } from '../core/storageRegistry';
import {
  PlayerSettings,
  PREP_RIGHT_PANEL_WIDTH_DEFAULT,
  PREP_RIGHT_PANEL_WIDTH_MAX,
  PREP_RIGHT_PANEL_WIDTH_MIN,
} from '../core/playerSettings';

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

  it('сохраняет ширину правой панели prep между инстансами', () => {
    const storage = new MemoryStorage();
    const first = new PlayerSettings(storage);
    first.setPrepRightPanelWidth(450);

    const second = new PlayerSettings(storage);
    expect(second.getPrepRightPanelWidth()).toBe(450);
  });

  it('claмпит ширину правой панели в [min, max]', () => {
    const storage = new MemoryStorage();
    const settings = new PlayerSettings(storage);

    settings.setPrepRightPanelWidth(100);
    expect(settings.getPrepRightPanelWidth()).toBe(PREP_RIGHT_PANEL_WIDTH_MIN);

    settings.setPrepRightPanelWidth(9999);
    expect(settings.getPrepRightPanelWidth()).toBe(PREP_RIGHT_PANEL_WIDTH_MAX);
  });

  it('reset возвращает ширину панели к default', () => {
    const storage = new MemoryStorage();
    const settings = new PlayerSettings(storage);
    settings.setPrepRightPanelWidth(560);
    expect(settings.getPrepRightPanelWidth()).toBe(560);

    settings.reset();
    expect(settings.getPrepRightPanelWidth()).toBe(PREP_RIGHT_PANEL_WIDTH_DEFAULT);
  });

  it('игнорирует невалидное сохранённое значение ширины', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'automate_rpg_player_settings_v1',
      JSON.stringify({ prepRightPanelWidth: 'wide' }),
    );

    expect(new PlayerSettings(storage).getPrepRightPanelWidth()).toBe(PREP_RIGHT_PANEL_WIDTH_DEFAULT);
  });
});

it('keeps sound preferences when restarting a campaign and bounds imported volumes', () => {
  const storage = new MemoryStorage();
  const settings = new PlayerSettings(storage);
  settings.setAudio({ music: -5, effects: 144, voice: 0, muted: true });
  settings.reset();
  expect(new PlayerSettings(storage).getAudio()).toEqual({ music: 0, effects: 100, voice: 0, muted: true });
});

it('keeps existing channel levels when loading audio settings saved before voice-over', () => {
  const storage = new MemoryStorage();
  storage.setItem(PLAYER_SETTINGS_STORAGE_KEY, JSON.stringify({ audio: { music: 5, effects: 9, muted: true } }));
  expect(new PlayerSettings(storage).getAudio()).toEqual({ music: 5, effects: 9, voice: 85, muted: true });
});
