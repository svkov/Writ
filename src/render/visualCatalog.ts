import type { EquipmentVisualComponent, StatusEffectInstance } from '../core/components';

export const VISUAL_ANIMATION_STATES = ['idle', 'attack', 'spell'] as const;
export type VisualAnimationState = (typeof VISUAL_ANIMATION_STATES)[number];

export type VisualAssetGroup = 'hero' | 'enemy' | 'summon' | 'fallback';
export type VisualSide = 'player' | 'enemy' | 'both';

export interface VisualPreviewVariant {
  id: string;
  label: string;
  equipmentVisual?: EquipmentVisualComponent;
  statusEffects?: StatusEffectInstance[];
}

export interface VisualAssetDefinition {
  visualId: string;
  renderKind: string;
  side: VisualSide;
  group: VisualAssetGroup;
  displayLabel: string;
  supportedStates: readonly VisualAnimationState[];
  preview: {
    width: number;
    height: number;
    scale: number;
  };
  previewVariants?: readonly VisualPreviewVariant[];
}

const BASE_STATES = VISUAL_ANIMATION_STATES;
const STANDARD_PREVIEW = { width: 180, height: 180, scale: 0.72 };

export const VISUAL_ASSET_CATALOG = [
  {
    visualId: 'archer',
    renderKind: 'archer',
    side: 'player',
    group: 'hero',
    displayLabel: 'hero.archer',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'bow', label: 'weapon.bow', equipmentVisual: { weaponStyle: 'bow' } },
      { id: 'crossbow', label: 'weapon.crossbow', equipmentVisual: { weaponStyle: 'crossbow' } },
      { id: 'marked', label: 'status.marked', statusEffects: [{ type: 'marked', duration: 8 }] },
    ],
  },
  {
    visualId: 'healer',
    renderKind: 'healer',
    side: 'player',
    group: 'hero',
    displayLabel: 'hero.healer',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'staff', label: 'weapon.staff', equipmentVisual: { weaponStyle: 'staff' } },
      { id: 'regeneration', label: 'status.regeneration', statusEffects: [{ type: 'regeneration', duration: 8, power: 6 }] },
    ],
  },
  {
    visualId: 'paladin',
    renderKind: 'paladin',
    side: 'player',
    group: 'hero',
    displayLabel: 'hero.paladin',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'shield-blade', label: 'weapon.shield_blade', equipmentVisual: { weaponStyle: 'shield_blade' } },
      { id: 'heavy-armor', label: 'armor.heavy', equipmentVisual: { armorWeight: 'heavy' } },
      { id: 'shield', label: 'status.shield', statusEffects: [{ type: 'shield', duration: 12, power: 40 }] },
    ],
  },
  {
    visualId: 'zara',
    renderKind: 'zara',
    side: 'player',
    group: 'hero',
    displayLabel: 'hero.zara',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'wand', label: 'weapon.wand', equipmentVisual: { weaponStyle: 'wand' } },
      { id: 'burn-poison', label: 'status.burn_poison', statusEffects: [{ type: 'burn', duration: 6, power: 5 }, { type: 'poison', duration: 6, power: 4 }] },
    ],
  },
  {
    visualId: 'kaios',
    renderKind: 'kaios',
    side: 'player',
    group: 'hero',
    displayLabel: 'hero.kaios',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'medium-armor', label: 'armor.medium', equipmentVisual: { armorWeight: 'medium' } },
      { id: 'rallied', label: 'status.rallied', statusEffects: [{ type: 'rallied', duration: 8 }] },
    ],
  },
  {
    visualId: 'grim',
    renderKind: 'grim',
    side: 'player',
    group: 'hero',
    displayLabel: 'hero.grim',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'staff', label: 'weapon.staff', equipmentVisual: { weaponStyle: 'staff' } },
      { id: 'weakened', label: 'status.weakened', statusEffects: [{ type: 'weakened', duration: 8, power: 0.2 }] },
    ],
  },
  {
    visualId: 'thug',
    renderKind: 'thug',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.thug',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'guard',
    renderKind: 'guard',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.guard',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
    previewVariants: [
      { id: 'stun', label: 'status.stun', statusEffects: [{ type: 'stun', duration: 4 }] },
    ],
  },
  {
    visualId: 'enemy_healer',
    renderKind: 'enemy_healer',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.enemy_healer',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'warlock',
    renderKind: 'warlock',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.warlock',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'swamp_shaman',
    renderKind: 'swamp_shaman',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.swamp_shaman',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'cave_summoner',
    renderKind: 'cave_summoner',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.cave_summoner',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'armor_breaker',
    renderKind: 'armor_breaker',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.armor_breaker',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'shield_bearer',
    renderKind: 'shield_bearer',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.shield_bearer',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'chapter2_boss',
    renderKind: 'chapter2_boss',
    side: 'enemy',
    group: 'enemy',
    displayLabel: 'enemy.chapter2_boss',
    supportedStates: BASE_STATES,
    preview: { width: 196, height: 196, scale: 0.72 },
  },
  ...(['frost_archer', 'frost_reaver', 'frost_oracle', 'frost_warden', 'frost_queen'] as const).map(visualId => ({
    visualId,
    renderKind: visualId,
    side: 'enemy' as const,
    group: 'enemy' as const,
    displayLabel: `enemy.${visualId}`,
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  })),
  {
    visualId: 'cave_minion',
    renderKind: 'cave_minion',
    side: 'enemy',
    group: 'summon',
    displayLabel: 'summon.cave_minion',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'bone_guard_minion',
    renderKind: 'bone_guard_minion',
    side: 'enemy',
    group: 'summon',
    displayLabel: 'summon.bone_guard_minion',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
  {
    visualId: 'default',
    renderKind: 'default',
    side: 'both',
    group: 'fallback',
    displayLabel: 'fallback.default',
    supportedStates: BASE_STATES,
    preview: STANDARD_PREVIEW,
  },
] as const satisfies readonly VisualAssetDefinition[];

export type VisualId = (typeof VISUAL_ASSET_CATALOG)[number]['visualId'];
export type CharacterRenderKind = (typeof VISUAL_ASSET_CATALOG)[number]['renderKind'];

const VISUAL_ASSET_BY_ID = new Map<string, VisualAssetDefinition>(
  VISUAL_ASSET_CATALOG.map(definition => [definition.visualId, definition]),
);

export const VISUAL_RENDER_KINDS = VISUAL_ASSET_CATALOG.map(definition => definition.renderKind) as CharacterRenderKind[];

export function getVisualAssetDefinition(visualId: string): VisualAssetDefinition | null {
  return VISUAL_ASSET_BY_ID.get(visualId) ?? null;
}

export function resolveCharacterRenderKind(visualId: string | null | undefined): CharacterRenderKind {
  if (!visualId) return 'default';
  return VISUAL_ASSET_CATALOG.find(definition => definition.visualId === visualId)?.renderKind ?? 'default';
}

export function getGalleryVisualAssets(): readonly VisualAssetDefinition[] {
  return VISUAL_ASSET_CATALOG;
}
