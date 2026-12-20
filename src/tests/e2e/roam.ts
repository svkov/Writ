import { expect, type Page } from 'playwright/test';
import { distance, places, roads } from '../../core/kingdom';
import type { Journey } from '../../core/journey';
import { e2eStorageKeys } from './helpers';

export const encounters = [
  's1', 's2', 'side1', 's3', 'farm1', 's4', 's4b', 'boss1',
  's5', 'side2', 's6', 'trial_lyra', 'side3', 's7', 's8',
  's9', 's10', 'trial_eitan', 's11', 's12', 's13', 's14', 's15', 's16',
];

function before(target: string) {
  const index = encounters.indexOf(target.replace(/^npc_/, ''));
  if (index < 0) throw new Error('Нет встречи ' + target);
  return encounters.slice(0, index).filter(id => !id.startsWith('trial_') && !id.startsWith('side') && id !== 'farm1');
}

// Start on the approach road, outside a patrol's sight until the player starts walking.
export function onRoad(track: string, quests: string[] = []): Journey {
  const place = places[track];
  const road = roads.find((points) => points.includes(place))!;
  const from = road[road.indexOf(place) - 1] ?? road[1];
  const offset = (track.startsWith('npc_') ? 4 : 11.5) / distance(place, from);
  const victories = before(track);
  const scenes = ['intro'];
  if (victories.includes('boss1')) scenes.push('boss1', 'king');
  if (victories.includes('s8')) scenes.push('s8');
  if (victories.includes('s12')) scenes.push('s12');
  return {
    position: { x: place.x + (from.x - place.x) * offset, z: place.z + (from.z - place.z) * offset },
    track,
    scenes,
    quests,
  };
}

export async function encounter(page: Page) {
  await page.locator('[data-world-map-start]').click();
  await expect(page.locator('[data-start-battle]')).toBeVisible({ timeout: 30000 });
}

export async function speakTo(page: Page, quest: string) {
  await page.locator(`[data-visit="npc_${quest}"]`).click();
  await expect(page.locator('[data-page-action]')).toBeVisible({ timeout: 20000 });
}

export async function loadBattleSave(page: Page, target: string) {
  const nodes = Object.fromEntries(before(target).map(id => [id, 'completed']));
  const npc = target === 'trial_lyra';
  const quest = target.startsWith('side') || target === 'trial_eitan';
  const journey = onRoad(npc ? 'npc_' + target : target, quest ? [target] : []);
  await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), {
    key: 'writ3d:' + e2eStorageKeys.worldMap,
    save: { nodes, journey },
  });
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  if (npc) {
    await speakTo(page, target);
    await page.locator('[data-page-action]').click();
    await expect(page.locator('[data-start-battle]')).toBeVisible({ timeout: 30000 });
  } else {
    await encounter(page);
  }
}
