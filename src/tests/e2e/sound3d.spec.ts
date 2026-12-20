/// <reference types="node" />
import { join } from 'node:path';
import { test, expect } from 'playwright/test';
import { e2eStorageKeys } from './helpers';

test('3D · музыка после жеста, эффекты, выключение и настройки после перезапуска', async ({ page }) => {
  test.setTimeout(80000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((key) => {
    localStorage.setItem(key, '1');
    const start = AudioBufferSourceNode.prototype.start;
    const log: number[] = [];
    Object.assign(window, { samplesStarted: log });
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.getChannelData(0).some((v) => Math.abs(v) > 0.1))
        log.push(this.buffer.duration);
      return start.apply(this, args);
    };
  }, e2eStorageKeys.analyticsNoTrack);
  const played = () =>
    page.evaluate(() => (window as Window & { samplesStarted?: number[] }).samplesStarted ?? []);
  await page.goto('/3d/');
  const mixer = page.locator('.writ-mixer');
  const open = page.getByRole('button', { name: 'Настройки звука' });
  await expect(open).toBeVisible();
  expect(await played()).toEqual([]);
  await open.click();
  await expect(mixer).toBeVisible();
  await expect.poll(played).toContain(3.4);
  await mixer.getByRole('slider', { name: 'Музыка' }).fill('28');
  await mixer.getByRole('slider', { name: 'Эффекты' }).fill('49');
  await mixer.getByRole('slider', { name: 'Голоса' }).fill('67');
  await expect.poll(played).toContain(0.82);
  if (process.env.WRIT_SHOTS) await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-audio.png') });
  await mixer.locator('.mute').click();
  await expect(open).toHaveAttribute('data-muted', 'true');
  await page.reload();
  await expect(open).toHaveAttribute('data-muted', 'true');
  await open.click();
  await expect(mixer.getByRole('slider', { name: 'Музыка' })).toHaveValue('28');
  await expect(mixer.getByRole('slider', { name: 'Эффекты' })).toHaveValue('49');
  await expect(mixer.getByRole('slider', { name: 'Голоса' })).toHaveValue('67');
  expect(await played()).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(mixer).toBeHidden();
  await page.keyboard.press('KeyM');
  await expect(open).toHaveAttribute('data-muted', 'false');
  await expect.poll(played).toContain(3.4);
  expect(errors).toEqual([]);
});

test('3D · Лира говорит в лагере и замолкает при смене темы или уходе', async ({ page }) => {
  test.setTimeout(80000);
  await page.addInitScript((key) => {
    localStorage.setItem(key, '1');
    const start = AudioBufferSourceNode.prototype.start;
    const voices: AudioBufferSourceNode[] = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      // The score and effects use short mono samples synthesized at 24 kHz.
      if (this.buffer && this.buffer.sampleRate === this.context.sampleRate && this.buffer.duration > 2) {
        voices.push(this);
        this.addEventListener('ended', () => voices.splice(voices.indexOf(this), 1));
      }
      return start.apply(this, args);
    };
    Object.assign(window, { voices });
  }, e2eStorageKeys.analyticsNoTrack);
  const playing = () => page.evaluate(() =>
    (window as Window & { voices?: AudioBufferSourceNode[] }).voices?.map((node) => node.buffer?.duration));
  const requests: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/voice/')) requests.push(r.url()); });
  await page.goto('/3d/');
  const archer = page.locator('[data-camp-person=archer]');
  await archer.click();
  await expect.poll(playing).toHaveLength(1);
  const greeting = await playing();
  await page.locator('.camp-topics button').first().click();
  await expect.poll(async () => {
    const active = await playing();
    return active?.length === 1 && active[0] !== greeting?.[0];
  }).toBe(true);
  await page.locator('[data-camp-leave]').click();
  await expect.poll(playing).toEqual([]);
  await page.getByRole('button', { name: 'Настройки звука' }).click();
  await page.locator('.writ-mixer').getByRole('slider', { name: 'Голоса' }).fill('0');
  await page.keyboard.press('Escape');
  await archer.click();
  await page.locator('.camp-topics button').last().click();
  await page.locator('[data-camp-leave]').click();
  expect(requests).toHaveLength(2);
  expect(requests.every((url) => url.includes('/voice/archer-'))).toBe(true);
  expect(await playing()).toEqual([]);
});
