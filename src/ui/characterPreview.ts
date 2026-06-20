import { Application } from 'pixi.js';
import { CharacterRenderer, hasProceduralRenderer } from '../render/characterRenderer';
import type { EquipmentVisualComponent } from '../core/components';

interface CharacterPreviewOptions {
  charId: string;
  width?: number;
  height?: number;
  equipmentVisual?: EquipmentVisualComponent;
}

export function createCharacterPreview(options: CharacterPreviewOptions): HTMLElement {
  const width = options.width ?? 220;
  const height = options.height ?? 220;
  const charType = hasProceduralRenderer(options.charId) ? options.charId : 'default';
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

  const app = new Application();
  let renderer: CharacterRenderer | null = null;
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

    renderer = new CharacterRenderer(width * 0.72, height * 0.72, charType, 'player', options.equipmentVisual);
    renderer.container.x = width * 0.14;
    renderer.container.y = height * 0.1;
    app.stage.addChild(renderer.container);
    app.ticker.add((ticker) => renderer?.update(ticker.deltaMS / 1000));
  });

  const observer = new MutationObserver(() => {
    if (document.body.contains(root)) return;
    destroyed = true;
    observer.disconnect();
    renderer?.destroy();
    app.destroy();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return root;
}
