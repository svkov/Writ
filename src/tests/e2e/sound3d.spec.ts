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
  await mixer.locator('input').first().fill('28');
  await mixer.locator('input').last().fill('49');
  await expect.poll(played).toContain(0.82);
  if (process.env.WRIT_SHOTS) await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-audio.png') });
  await mixer.locator('.mute').click();
  await expect(open).toHaveAttribute('data-muted', 'true');
  await page.reload();
  await expect(open).toHaveAttribute('data-muted', 'true');
  await open.click();
  await expect(mixer.locator('input').first()).toHaveValue('28');
  await expect(mixer.locator('input').last()).toHaveValue('49');
  expect(await played()).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(mixer).toBeHidden();
  await page.keyboard.press('KeyM');
  await expect(open).toHaveAttribute('data-muted', 'false');
  await expect.poll(played).toContain(3.4);
  expect(errors).toEqual([]);
});
