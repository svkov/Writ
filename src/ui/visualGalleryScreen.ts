import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { CharacterRenderer } from '../render/characterRenderer';
import { EntityStatusLayer } from '../render/statusVisuals';
import {
  getGalleryVisualAssets,
  type CharacterRenderKind,
  type VisualAssetDefinition,
  type VisualPreviewVariant,
} from '../render/visualCatalog';

interface GalleryItem {
  definition: VisualAssetDefinition;
  variant: VisualPreviewVariant | null;
}

interface GalleryRuntimeItem {
  renderer: CharacterRenderer;
  statusLayer: EntityStatusLayer | null;
  statusTransform: { x: number; y: number; width: number; height: number; color: number };
  statusEffects: VisualPreviewVariant['statusEffects'];
}

export function isVisualGalleryRoute(location: Location = window.location): boolean {
  const params = new URLSearchParams(location.search);
  return params.get('gallery') === 'visuals' || location.pathname === '/visual-gallery';
}

function getPreviewFaction(definition: VisualAssetDefinition): 'player' | 'enemy' {
  return definition.side === 'player' ? 'player' : 'enemy';
}

function getGalleryItems(): GalleryItem[] {
  return getGalleryVisualAssets().flatMap(definition => [
    { definition, variant: null },
    ...(definition.previewVariants ?? []).map(variant => ({ definition, variant })),
  ]);
}

function createDomMarkers(root: HTMLElement, items: readonly GalleryItem[]) {
  const markers = document.createElement('div');
  markers.dataset.visualGalleryInventory = 'true';
  markers.hidden = true;
  for (const item of items) {
    const marker = document.createElement('span');
    marker.dataset.visualCard = item.definition.visualId;
    marker.dataset.visualVariant = item.variant?.id ?? 'base';
    marker.dataset.visualRenderKind = item.definition.renderKind;
    markers.appendChild(marker);
  }
  root.appendChild(markers);
}

function createLabel(text: string, style: TextStyle): Text {
  const label = new Text({ text, style });
  label.resolution = window.devicePixelRatio || 1;
  return label;
}

function addGalleryCard(
  app: Application,
  item: GalleryItem,
  x: number,
  y: number,
  textStyle: TextStyle,
  metaStyle: TextStyle,
): GalleryRuntimeItem {
  const { definition, variant } = item;
  const card = new Container();
  card.x = x;
  card.y = y;

  const background = new Graphics();
  background.roundRect(0, 0, 184, 236, 8)
    .fill({ color: 0x101923 })
    .stroke({ color: 0x32465c, width: 1 });
  background.roundRect(8, 8, 168, 156, 6)
    .fill({ color: 0x0b121b })
    .stroke({ color: 0x223548, width: 1 });
  background.circle(92, 70, 78).fill({ color: 0x436589, alpha: 0.22 });
  card.addChild(background);

  const renderWidth = 130;
  const renderHeight = 130;
  const renderX = 27;
  const renderY = 24;
  const renderer = new CharacterRenderer(
    renderWidth,
    renderHeight,
    definition.renderKind as CharacterRenderKind,
    getPreviewFaction(definition),
    variant?.equipmentVisual,
  );
  renderer.container.x = renderX;
  renderer.container.y = renderY;
  card.addChild(renderer.container);

  const title = createLabel(variant ? `${definition.visualId} / ${variant.id}` : definition.visualId, textStyle);
  title.x = 12;
  title.y = 174;
  card.addChild(title);

  const meta = createLabel(`${definition.group} / ${definition.side}`, metaStyle);
  meta.x = 12;
  meta.y = 196;
  card.addChild(meta);

  const states = createLabel(definition.supportedStates.join(' / ').toUpperCase(), metaStyle);
  states.x = 12;
  states.y = 214;
  card.addChild(states);

  app.stage.addChild(card);

  let statusLayer: EntityStatusLayer | null = null;
  const statusTransform = {
    x: x + renderX,
    y: y + renderY,
    width: renderWidth,
    height: renderHeight,
    color: 0xffffff,
  };
  if (variant?.statusEffects?.length) {
    statusLayer = new EntityStatusLayer();
    app.stage.addChild(statusLayer.container);
    statusLayer.update(statusTransform, variant.statusEffects, 0);
  }

  return {
    renderer,
    statusLayer,
    statusTransform,
    statusEffects: variant?.statusEffects,
  };
}

async function renderGalleryCanvas(root: HTMLElement, items: readonly GalleryItem[]) {
  const width = Math.max(720, Math.min(1360, window.innerWidth - 48));
  const columns = Math.max(2, Math.floor((width + 12) / 196));
  const rows = Math.ceil(items.length / columns);
  const height = 28 + rows * 252;

  const app = new Application();
  await app.init({
    width,
    height,
    backgroundColor: 0x071018,
    antialias: true,
  });
  app.canvas.dataset.visualGalleryCanvas = 'true';
  app.canvas.style.width = '100%';
  app.canvas.style.height = `${height}px`;
  app.canvas.style.display = 'block';
  app.canvas.style.border = '1px solid rgba(138,164,194,0.22)';
  app.canvas.style.borderRadius = '8px';
  root.appendChild(app.canvas);

  const titleStyle = new TextStyle({
    fontFamily: 'Arial',
    fontSize: 13,
    fill: '#f5f8fb',
    fontWeight: 'bold',
    wordWrap: true,
    wordWrapWidth: 160,
  });
  const metaStyle = new TextStyle({
    fontFamily: 'Arial',
    fontSize: 10,
    fill: '#92a8bd',
    wordWrap: true,
    wordWrapWidth: 160,
  });

  const runtimeItems = items.map((item, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return addGalleryCard(
      app,
      item,
      12 + column * 196,
      14 + row * 252,
      titleStyle,
      metaStyle,
    );
  });

  app.ticker.add((ticker) => {
    const delta = ticker.deltaMS / 1000;
    for (const item of runtimeItems) {
      item.renderer.update(delta);
      if (item.statusLayer && item.statusEffects?.length) {
        item.statusLayer.update(item.statusTransform, item.statusEffects, delta);
      }
    }
  });
}

export async function showVisualGalleryScreen(): Promise<void> {
  document.body.style.overflow = 'auto';
  document.body.style.userSelect = 'text';
  document.getElementById('app')?.remove();

  const items = getGalleryItems();
  const root = document.createElement('main');
  root.dataset.visualGallery = 'true';
  root.style.cssText = [
    'min-height:100vh',
    'box-sizing:border-box',
    'padding:24px',
    'background:#071018',
    'color:#ffffff',
    'font-family:system-ui,-apple-system,sans-serif',
  ].join(';');

  const header = document.createElement('header');
  header.style.cssText = 'display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin:0 0 22px;';

  const titleBlock = document.createElement('div');
  const title = document.createElement('h1');
  title.textContent = 'Visual catalog';
  title.style.cssText = 'font-size:28px;line-height:1.1;margin:0;color:#f6fbff;';
  const subtitle = document.createElement('div');
  subtitle.textContent = 'production CharacterRenderer path';
  subtitle.style.cssText = 'font-size:12px;color:#8aa4c2;margin-top:6px;';
  titleBlock.append(title, subtitle);
  header.appendChild(titleBlock);

  const count = document.createElement('div');
  count.textContent = `${getGalleryVisualAssets().length} assets / ${items.length - getGalleryVisualAssets().length} variants`;
  count.style.cssText = 'font-size:12px;color:#9fb7d1;';
  header.appendChild(count);
  root.appendChild(header);

  createDomMarkers(root, items);
  document.body.appendChild(root);
  await renderGalleryCanvas(root, items);
  await new Promise(resolve => window.requestAnimationFrame(resolve));
  root.dataset.visualGalleryReady = 'true';
}
