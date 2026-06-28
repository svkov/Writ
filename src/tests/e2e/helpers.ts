import { Page } from 'playwright/test';
import {
  ANALYTICS_ANON_ID_STORAGE_KEY,
  ANALYTICS_NO_TRACK_STORAGE_KEY,
  ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
  ENDLESS_RECORDS_STORAGE_KEY,
  PLAYER_SETTINGS_STORAGE_KEY,
  ROSTER_STORAGE_KEY,
  SCRIPT_LIBRARY_STORAGE_KEY,
  TOOLTIP_SEEN_STORAGE_PREFIX,
  WORLD_MAP_STORAGE_KEY,
} from '../../core/storageRegistry';

type E2ERosterSave = {
  states: Array<{
    id: string;
    level: number;
    xp: number;
    maxHp: number;
    atk: number;
    def: number;
    cd: number;
    unlocked: boolean;
    skillPoints: number;
    unlockedNodes: string[];
    equipment: { weapon: string | null; armor: string | null; relic: string | null };
  }>;
  inventory: string[];
  essence: number;
  automationUnlocked: boolean;
  firstAutoWinShown: boolean;
};

export const unlockedProfileSave: E2ERosterSave = {
  states: [
    {
      id: 'archer',
      level: 1,
      xp: 50,
      maxHp: 200,
      atk: 12,
      def: 8,
      cd: 1.2,
      unlocked: true,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'healer',
      level: 1,
      xp: 0,
      maxHp: 80,
      atk: 5,
      def: 3,
      cd: 2,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'paladin',
      level: 1,
      xp: 0,
      maxHp: 300,
      atk: 8,
      def: 20,
      cd: 1.8,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'zara',
      level: 1,
      xp: 0,
      maxHp: 110,
      atk: 18,
      def: 4,
      cd: 1.9,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'kaios',
      level: 1,
      xp: 0,
      maxHp: 240,
      atk: 20,
      def: 6,
      cd: 1.4,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'grim',
      level: 1,
      xp: 0,
      maxHp: 140,
      atk: 11,
      def: 8,
      cd: 1.8,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
  ],
  inventory: [],
  essence: 0,
  automationUnlocked: true,
  firstAutoWinShown: true,
};

export const e2eStorageKeys = {
  roster: ROSTER_STORAGE_KEY,
  worldMap: WORLD_MAP_STORAGE_KEY,
  scriptLibrary: SCRIPT_LIBRARY_STORAGE_KEY,
  playerSettings: PLAYER_SETTINGS_STORAGE_KEY,
  endlessRecords: ENDLESS_RECORDS_STORAGE_KEY,
  analyticsAnonId: ANALYTICS_ANON_ID_STORAGE_KEY,
  analyticsTrackBuffer: ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
  analyticsNoTrack: ANALYTICS_NO_TRACK_STORAGE_KEY,
  tooltipSeenPrefix: TOOLTIP_SEEN_STORAGE_PREFIX,
} as const;

type StorageSeedValue = unknown;

interface E2EStorageSeed {
  roster?: StorageSeedValue;
  worldMap?: StorageSeedValue;
  scriptLibrary?: StorageSeedValue;
  playerSettings?: StorageSeedValue;
  endlessRecords?: StorageSeedValue;
  analyticsAnonId?: string;
  analyticsTrackBuffer?: StorageSeedValue;
  noTrack?: boolean | string;
  tooltipSeenIds?: string[];
}

interface E2EStorageSeedOptions {
  clear?: boolean;
  sessionOnceKey?: string;
}

function serializeStorageSeedValue(value: StorageSeedValue): string {
  return typeof value === 'string' ? value : JSON.stringify(value) ?? 'null';
}

function buildE2EStorageSeed(seed: E2EStorageSeed): Record<string, string> {
  const entries: Record<string, string> = {};
  const assign = (key: string, value: StorageSeedValue | undefined) => {
    if (typeof value === 'undefined') return;
    entries[key] = serializeStorageSeedValue(value);
  };

  assign(e2eStorageKeys.roster, seed.roster);
  assign(e2eStorageKeys.worldMap, seed.worldMap);
  assign(e2eStorageKeys.scriptLibrary, seed.scriptLibrary);
  assign(e2eStorageKeys.playerSettings, seed.playerSettings);
  assign(e2eStorageKeys.endlessRecords, seed.endlessRecords);
  assign(e2eStorageKeys.analyticsAnonId, seed.analyticsAnonId);
  assign(e2eStorageKeys.analyticsTrackBuffer, seed.analyticsTrackBuffer);
  if (seed.noTrack) entries[e2eStorageKeys.analyticsNoTrack] = seed.noTrack === true ? '1' : String(seed.noTrack);
  for (const id of seed.tooltipSeenIds ?? []) {
    entries[`${e2eStorageKeys.tooltipSeenPrefix}${id}`] = '1';
  }
  return entries;
}

export async function addStorageInitScript(
  page: Page,
  seed: E2EStorageSeed,
  { clear = true, sessionOnceKey }: E2EStorageSeedOptions = {},
) {
  await page.addInitScript(({ entries, shouldClear, onceKey, noTrackKey }) => {
    if (onceKey && sessionStorage.getItem(onceKey) === '1') {
      if (entries[noTrackKey]) localStorage.setItem(noTrackKey, entries[noTrackKey]);
      return;
    }
    if (shouldClear) localStorage.clear();
    for (const [key, value] of Object.entries(entries)) {
      localStorage.setItem(key, value);
    }
    if (onceKey) sessionStorage.setItem(onceKey, '1');
  }, {
    entries: buildE2EStorageSeed(seed),
    shouldClear: clear,
    onceKey: sessionOnceKey ?? null,
    noTrackKey: e2eStorageKeys.analyticsNoTrack,
  });
}

type RuleLike = {
  id: string;
  enabled: boolean;
  condition: {
    subject: 'skill' | 'current_enemy' | 'any_enemy' | 'ally' | 'self';
    predicate: string;
    param: Record<string, unknown> | null;
  };
  action: {
    type: 'attack' | 'use_skill' | 'switch_target' | 'wait';
    param: Record<string, unknown> | null;
  };
};

type TargetPriorityLike = {
  id: string;
  enabled: boolean;
  selector: {
    type: 'enemy_class' | 'target_priority' | 'enemy_name' | 'applies_status' | 'attack_type' | 'status_effect' | 'skill_tag';
    value: string;
  };
  label?: string;
};

type ScriptLike =
  | RuleLike[]
  | {
    version: 1;
    rules: RuleLike[];
  }
  | {
    version: 2;
    targetPriorities: TargetPriorityLike[];
    rules: RuleLike[];
  }
  | {
    version: 3;
    targetPriorities: TargetPriorityLike[];
    rules: RuleLike[];
  };

const defaultAttackRules: RuleLike[] = [
  {
    id: 'target-support',
    enabled: true,
    condition: { subject: 'any_enemy', predicate: 'has_class', param: { type: 'enemy_class', value: 'support' } },
    action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
  },
  {
    id: 'attack',
    enabled: true,
    condition: { subject: 'current_enemy', predicate: 'exists', param: null },
    action: { type: 'attack', param: null },
  },
];

export async function fastGoto(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true,
    { timeout: 15000 },
  );
}

/**
 * Закрывает диалоговые оверлеи (#dialogue-overlay).
 */
export async function dismissDialogs(page: Page, maxAttempts = 15) {
  for (let i = 0; i < maxAttempts; i++) {
    const visible = await page.evaluate(() => {
      const o = document.getElementById('dialogue-overlay');
      return !!(o && window.getComputedStyle(o).display !== 'none');
    });
    if (!visible) break;
    await page.evaluate(() => (document.querySelector('#dialogue-overlay button') as HTMLElement)?.click());
    await page.waitForTimeout(60);
  }
}

export async function waitForAppReady(page: Page) {
  await page.addInitScript((noTrackKey) => {
    localStorage.setItem(noTrackKey, '1');
  }, e2eStorageKeys.analyticsNoTrack);
  await fastGoto(page);
}

export async function dismissTitleScreen(page: Page, preferredAction: 'continue' | 'new' = 'continue') {
  const titleScreen = page.locator('[data-title-screen="true"]');
  if (await titleScreen.count() === 0) return;

  const preferred = page.locator(`[data-title-action="${preferredAction}"]`);
  if (await preferred.count() > 0) {
    await page.evaluate((action: string) => {
      (document.querySelector(`[data-title-action="${action}"]`) as HTMLButtonElement | null)?.click();
    }, preferredAction);
    await titleScreen.waitFor({ state: 'detached', timeout: 10000 });
    return;
  }

  const fallback = page.locator('[data-title-action="new"]');
  if (await fallback.count() > 0) {
    await page.evaluate(() => {
      (document.querySelector('[data-title-action="new"]') as HTMLButtonElement | null)?.click();
    });
    await titleScreen.waitFor({ state: 'detached', timeout: 10000 });
  }
}

async function dismissStartOverlays(page: Page) {
  await page.evaluate(() => {
    document.getElementById('unlock-btn')?.click();
    (document.querySelector('#dialogue-overlay button') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(300);
}

export async function waitForWorldMap(page: Page, chapterHeading = 'ГЛАВА 1') {
  await dismissTitleScreen(page);
  if (chapterHeading === 'ГЛАВА') {
    await page.waitForSelector('[data-world-map-screen="true"]', { timeout: 30000 });
    return;
  }
  const chapter = chapterHeading.includes('2') ? '2' : '1';
  await page.waitForSelector(`[data-world-map-screen="true"][data-world-map-chapter="${chapter}"]`, { timeout: 30000 });
}

export async function openPreparation(page: Page, nodeName = 'Дорога') {
  await dismissTitleScreen(page);
  await page.waitForSelector('[data-world-map-screen="true"]', { timeout: 10000 });
  await dismissStartOverlays(page);

  let startVisible = false;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.evaluate((name: string) => {
      const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
      const exactNode = nodes.find(candidate => candidate.textContent?.includes(name));
      (exactNode ?? nodes[0])?.click();
    }, nodeName);
    await page.waitForTimeout(400);

    startVisible = await page.locator('[data-world-map-start="true"]').count().then(count => count > 0);
    if (startVisible) break;
  }

  if (!startVisible) {
    throw new Error(`Не удалось выбрать ноду карты мира: ${nodeName}`);
  }

  await page.evaluate(() => {
    (document.querySelector('[data-world-map-start="true"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(1200);
  await page.waitForFunction(() =>
    Boolean(
      document.querySelector('[data-arena-planning="true"]') ||
      document.querySelector('[data-prep-threats="true"]'),
    ),
  );
}

export async function startBattleFromPreparation(
  page: Page,
  { autoMode = false, ensureRules = false } = {},
) {
  if (ensureRules) {
    const hasRules = await page.evaluate(
      () => document.querySelectorAll('.rule-row').length > 0,
    );
    if (!hasRules) {
      await page.evaluate(() => document.getElementById('add-rule-btn')?.click());
      await page.waitForFunction(
        () => document.querySelectorAll('.rule-row').length > 0,
        { timeout: 2000 },
      );
    }
  }

  await page.evaluate((auto: boolean) => {
    if (auto) {
      const autoBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find(button => button.textContent?.includes('⚡ Скрипты'));
      autoBtn?.click();
    }
    const btn = [...document.querySelectorAll('button')]
      .find(button => button.textContent?.includes('В бой') || button.textContent?.includes('НАЧАТЬ БОЙ'));
    (btn as HTMLElement | undefined)?.click();
  }, autoMode);
  await page.waitForTimeout(1800);
  await dismissDialogs(page);
  await page.waitForTimeout(1200);
  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 12000 },
  );
}

export async function loadBattleDirect(
  page: Page,
  {
    autoMode = true,
    levelId = 1,
    nodeName = 'E2E бой',
    nodeId = 'e2e',
    selectedCharIds = ['archer'],
    saveData = unlockedProfileSave,
    rulesByCharId = { archer: defaultAttackRules },
  }: {
    autoMode?: boolean;
    levelId?: number;
    nodeName?: string;
    nodeId?: string;
    selectedCharIds?: string[];
    saveData?: E2ERosterSave | null;
    rulesByCharId?: Record<string, ScriptLike>;
  } = {},
) {
  await addStorageInitScript(page, {
    noTrack: true,
    ...(saveData ? { roster: saveData } : {}),
  });

  await fastGoto(page);

  await page.evaluate(async ({ autoMode, levelId, nodeName, nodeId, selectedCharIds, rulesByCharId }) => {
    const [{ levelManager }, { nodeEditor }, { scriptEngine }, { uiManager }, { ecs }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/levelManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/nodeEditor.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/scriptEngine.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/uiManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/ecs.ts'),
    ]);

    const overlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    overlay?.remove();
    document.querySelector('[data-title-screen="true"]')?.remove();
    document.getElementById('dialogue-overlay')?.remove();

    levelManager.configureSandbox(false);
    uiManager.setTimeScale(0, false);
    levelManager.loadLevel(levelId, selectedCharIds, nodeName, nodeId);
    type DirectPartyMember = {
      entityId: string;
      charId: string;
      name: string;
      side: string;
    };
    const party = ecs.getEntities()
      .map((entity: { id: string; components: Map<string, { charId?: string; name?: string; side?: string }> }): DirectPartyMember => ({
        entityId: entity.id,
        charId: entity.components.get('charId')?.charId ?? '',
        name: entity.components.get('name')?.name ?? entity.components.get('charId')?.charId ?? 'Hero',
        side: entity.components.get('faction')?.side ?? '',
      }))
      .filter((member: DirectPartyMember) => member.side === 'player' && selectedCharIds.includes(member.charId))
      .map(({ entityId, charId, name }: DirectPartyMember) => ({ entityId, charId, name }));
    nodeEditor.setParty(party);
    const primary = party.find((member: { charId: string }) => member.charId === 'archer') ?? party[0];
    if (primary) {
      uiManager.switchToCharacter(primary.charId, primary.entityId);
    }
    nodeEditor.setCharScripts(new Map(Object.entries(rulesByCharId)));
    uiManager.setScriptPanelContent(rulesByCharId[selectedCharIds[0] ?? 'archer'] ?? [], selectedCharIds[0] ?? 'archer');

    if (autoMode) {
      scriptEngine.start();
      nodeEditor.syncUI();
    } else {
      scriptEngine.stop();
    }
  }, { autoMode, levelId, nodeName, nodeId, selectedCharIds, rulesByCharId });

  await page.waitForFunction(
    (expectedName: string) => document.body.innerText.includes(expectedName),
    nodeName,
    { timeout: 12000 },
  );
  await page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { uiManager } = await import('/src/ui/uiManager.ts');
    // @ts-expect-error browser-side Vite source import
    const { levelManager } = await import('/src/core/levelManager.ts');
    uiManager.enterBattleMode(
      () => undefined,
      () => undefined,
      levelManager.canSkipBattle() ? () => { levelManager.skipCurrentBattle(); } : null,
    );
  });
  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 12000 },
  );
  await page.evaluate(async ({ selectedCharIds, rulesByCharId }) => {
    const charId = selectedCharIds[0] ?? 'archer';
    // @ts-expect-error browser-side Vite source import
    const { nodeEditor } = await import('/src/ui/nodeEditor.ts');
    // @ts-expect-error browser-side Vite source import
    const { uiManager } = await import('/src/ui/uiManager.ts');
    nodeEditor.syncUI();
    uiManager.setScriptPanelContent(rulesByCharId[charId] ?? [], charId);
  }, { selectedCharIds, rulesByCharId });
  await page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { uiManager } = await import('/src/ui/uiManager.ts');
    uiManager.setTimeScale(1, false);
  });
}

export async function waitForResultOverlay(page: Page) {
  await page.waitForFunction(() => {
    const el = document.getElementById('result-overlay');
    return el ? window.getComputedStyle(el).display !== 'none' : false;
  }, { timeout: 120000 });
}

export async function forceVictory(page: Page) {
  await page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { battleSystem } = await import('/src/core/battleSystem.ts');
    void battleSystem.onVictory?.();
  });
  await waitForResultOverlay(page);
}

export async function advancePostBattleToSlide(page: Page, slideId: 'growth' | 'loot' | 'summary') {
  await waitForResultOverlay(page);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const currentSlide = await page.locator('#result-detail').getAttribute('data-postbattle-slide');
    if (currentSlide === slideId) return;
    await page.locator('#result-btn').click({ force: true });
    await page.waitForFunction(
      ({ expected, previous }) => {
        const overlay = document.getElementById('result-overlay');
        const detail = document.getElementById('result-detail');
        const overlayVisible = !!overlay && window.getComputedStyle(overlay).display !== 'none';
        const slide = detail?.dataset.postbattleSlide ?? null;
        return !overlayVisible || slide === expected || slide !== previous;
      },
      { expected: slideId, previous: currentSlide },
      { timeout: 1000 },
    ).catch(() => undefined);
  }
  await page.locator(`#result-detail[data-postbattle-slide="${slideId}"]`).waitFor({ state: 'visible', timeout: 5000 });
}

export async function closeResultOverlay(page: Page, chapterHeading = 'ГЛАВА 1') {
  let workshopVisible = false;
  const chapter = chapterHeading.includes('2') ? '2' : '1';
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const overlayVisible = await page.evaluate(() => {
      const el = document.getElementById('result-overlay');
      return !!el && window.getComputedStyle(el).display !== 'none';
    });
    if (overlayVisible) {
      await page.locator('#result-btn').click();
      await page.waitForTimeout(80);
    }
    workshopVisible = await page.evaluate(() =>
      document.body.innerText.includes('МАСТЕРСКАЯ'),
    );
    const worldMapVisible = await page.locator(`[data-world-map-screen="true"][data-world-map-chapter="${chapter}"]`).count()
      .then(count => count > 0);
    if (workshopVisible || worldMapVisible) break;
    await page.waitForTimeout(100);
  }
  if (workshopVisible) {
    await page.evaluate(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) =>
          candidate.textContent?.includes('следующему бою') ||
          candidate.textContent?.includes('На карту'),
        );
      button?.click();
    });
  }
  await waitForWorldMap(page, chapterHeading);
}

/**
 * Полный путь от загрузки страницы до активного боя.
 *
 * Флоу: карта мира → выбор ноды → НАЧАТЬ (сайд-панель)
 *       → арена-планирование → В бой → закрыть нарративы → бой запущен.
 *
 * @param autoMode     включить автоматический режим скрипта (default: true)
 * @param nodeName     подстрока имени ноды на карте (default: 'Дорога')
 * @param ensureRules  добавить правило через «+ Добавить правило» если правил нет (default: false)
 */
export async function navigateToBattle(
  page: Page,
  {
    autoMode = true,
    nodeName = 'Дорога',
    ensureRules = false,
    saveData = autoMode ? unlockedProfileSave : null,
  }: {
    autoMode?: boolean;
    nodeName?: string;
    ensureRules?: boolean;
    saveData?: typeof unlockedProfileSave | null;
  } = {},
) {
  await addStorageInitScript(page, {
    noTrack: true,
    ...(saveData ? { roster: saveData } : {}),
  });

  await waitForAppReady(page);
  await openPreparation(page, nodeName);
  await startBattleFromPreparation(page, { autoMode, ensureRules });
}
