import { beforeEach, describe, expect, it } from 'vitest';
import { ecs } from '../core/ecs';
import { CharIdComponent, FactionComponent } from '../core/components';
import { levelManager } from '../core/levelManager';
import { CHARACTER_DEFS, roster } from '../core/roster';
import { hasProceduralRenderer, SUPPORTED_CHAR_TYPES } from '../render/characterRenderer';
import {
  getGalleryVisualAssets,
  getVisualAssetDefinition,
  VISUAL_ANIMATION_STATES,
  VISUAL_ASSET_CATALOG,
  VISUAL_RENDER_KINDS,
} from '../render/visualCatalog';

beforeEach(() => {
  ecs.reset();
  roster.reset();
  levelManager.init({
    onBeforeLoad: () => {},
    onHeroCreated: () => {},
  });
});

describe('visualCatalog', () => {
  it('keeps one catalog entry per production visualId and render kind', () => {
    const visualIds = VISUAL_ASSET_CATALOG.map(definition => definition.visualId);
    const renderKinds = VISUAL_ASSET_CATALOG.map(definition => definition.renderKind);

    expect(new Set(visualIds).size).toBe(visualIds.length);
    expect(new Set(renderKinds).size).toBe(renderKinds.length);
    expect(SUPPORTED_CHAR_TYPES).toEqual(VISUAL_RENDER_KINDS);

    for (const definition of VISUAL_ASSET_CATALOG) {
      expect(hasProceduralRenderer(definition.visualId)).toBe(true);
      expect(definition.supportedStates.length).toBeGreaterThan(0);
      expect(definition.supportedStates.every(state => VISUAL_ANIMATION_STATES.includes(state))).toBe(true);
    }
  });

  it('covers all roster heroes and known summon visuals', () => {
    for (const hero of CHARACTER_DEFS) {
      expect(getVisualAssetDefinition(hero.id), hero.id).toMatchObject({
        visualId: hero.id,
        group: 'hero',
        side: 'player',
      });
    }

    for (const summonVisualId of ['cave_minion', 'bone_guard_minion']) {
      expect(getVisualAssetDefinition(summonVisualId), summonVisualId).toMatchObject({
        visualId: summonVisualId,
        group: 'summon',
      });
    }
  });

  it('keeps Sprint 79 polish targets routed to concrete non-fallback render kinds', () => {
    expect(getVisualAssetDefinition('kaios')).toMatchObject({
      visualId: 'kaios',
      renderKind: 'kaios',
      group: 'hero',
      side: 'player',
    });
    expect(getVisualAssetDefinition('cave_minion')).toMatchObject({
      visualId: 'cave_minion',
      renderKind: 'cave_minion',
      group: 'summon',
      side: 'enemy',
    });
    expect(getVisualAssetDefinition('bone_guard_minion')).toMatchObject({
      visualId: 'bone_guard_minion',
      renderKind: 'bone_guard_minion',
      group: 'summon',
      side: 'enemy',
    });
  });

  it('covers every story enemy charKind materialized by production level loading', () => {
    const seenEnemyVisualIds = new Set<string>();

    for (const levelId of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
      levelManager.loadLevel(levelId, ['archer'], `visual-catalog-${levelId}`, `visual-catalog-${levelId}`);
      for (const entity of ecs.getEntities()) {
        const side = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
        const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
        if (side === 'enemy' && charId) {
          seenEnemyVisualIds.add(charId);
          expect(getVisualAssetDefinition(charId), `${levelId}:${charId}`).not.toBeNull();
        }
      }
      ecs.reset();
    }

    expect([...seenEnemyVisualIds].sort()).toEqual([
      'armor_breaker',
      'cave_summoner',
      'chapter2_boss',
      'enemy_healer',
      'frost_archer',
      'frost_oracle',
      'frost_queen',
      'frost_reaver',
      'frost_warden',
      'guard',
      'shield_bearer',
      'swamp_shaman',
      'thug',
      'warlock',
    ]);
  });

  it('exposes gallery inventory for all catalog entries and preview variants', () => {
    const galleryAssets = getGalleryVisualAssets();
    expect(galleryAssets).toHaveLength(VISUAL_ASSET_CATALOG.length);
    expect(galleryAssets.flatMap(definition => definition.previewVariants ?? []).length).toBeGreaterThan(0);
  });
});
