import { is3D } from '../editionMode';
import { getEquipmentVisual } from '../core/equipment';
import { roster } from '../core/roster';
import { Application } from 'pixi.js';
import { CharacterRenderer, resolveProceduralRendererKind } from '../render/characterRenderer';
import { EntityStatusLayer } from '../render/statusVisuals';
import type { EquipmentVisualComponent, StatusEffectInstance } from '../core/components';

interface CharacterPreviewOptions {
  charId: string;
  width?: number;
  height?: number;
  faction?: 'player' | 'enemy';
  equipmentVisual?: EquipmentVisualComponent;
  statusEffects?: StatusEffectInstance[];
}

export function createCharacterPreview(options: CharacterPreviewOptions): HTMLElement {
  const width = options.width ?? 220;
  const height = options.height ?? 220;
  const charType = resolveProceduralRendererKind(options.charId);
  const faction = options.faction ?? 'player';
  const root = document.createElement('div');
  root.dataset.characterPreview = options.charId;
  root.dataset.characterPreviewVariant = charType;
  if (charType === 'default' && options.charId !== 'default') {
    root.dataset.characterPreviewFallback = 'true';
  }
  root.style.cssText = [
    'width:100%',
    `min-height:${height}px`,
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'overflow:hidden',
  ].join(';');

  if (is3D) {
    const kit = options.equipmentVisual ?? getEquipmentVisual(roster.getState(options.charId)?.equipment);
    void import('../edition/portraits').then(({ portrait }) => portrait(root, { ...options, equipmentVisual: kit }, width, height));
    return root;
  }
  const app = new Application();
  let renderer: CharacterRenderer | null = null;
  let statusLayer: EntityStatusLayer | null = null;
  let destroyed = false;

  void app.init({
    width,
    height,
    backgroundAlpha: 0,
    antialias: true,
  }).then(() => {
    if (destroyed) {
      app.destroy();
      return;
    }

    app.canvas.style.width = '100%';
    app.canvas.style.maxWidth = `${width}px`;
    app.canvas.style.height = 'auto';
    root.appendChild(app.canvas);

    const renderWidth = width * 0.72;
    const renderHeight = height * 0.72;
    const renderX = width * 0.14;
    const renderY = height * 0.1;
    renderer = new CharacterRenderer(renderWidth, renderHeight, charType, faction, options.equipmentVisual);
    renderer.container.x = renderX;
    renderer.container.y = renderY;
    app.stage.addChild(renderer.container);
    if (options.statusEffects?.length) {
      statusLayer = new EntityStatusLayer();
      app.stage.addChild(statusLayer.container);
      statusLayer.update({
        x: renderX,
        y: renderY,
        width: renderWidth,
        height: renderHeight,
        color: 0xffffff,
      }, options.statusEffects, 0);
    }
    app.ticker.add((ticker) => {
      const delta = ticker.deltaMS / 1000;
      renderer?.update(delta);
      if (statusLayer && options.statusEffects?.length) {
        statusLayer.update({
          x: renderX,
          y: renderY,
          width: renderWidth,
          height: renderHeight,
          color: 0xffffff,
        }, options.statusEffects, delta);
      }
    });
    root.dataset.characterPreviewReady = 'true';
  });

  const observer = new MutationObserver(() => {
    if (document.body.contains(root)) return;
    destroyed = true;
    observer.disconnect();
    renderer?.destroy();
    statusLayer?.destroy();
    app.destroy();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return root;
}
