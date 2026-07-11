interface TutorialSpotlightOptions {
  target: HTMLElement | null;
  overlayDataset: string;
  dimDataset: string;
  pointerDataset: string;
  cardDataset: string;
  zIndex?: number;
  padding?: number;
  cardWidth?: number;
}

export interface TutorialSpotlight {
  overlay: HTMLElement;
  card: HTMLElement;
  pointer: HTMLElement;
  update(target: HTMLElement | null): void;
  dispose(): void;
}

function setRect(el: HTMLElement, left: number, top: number, width: number, height: number) {
  el.style.left = `${Math.max(0, left)}px`;
  el.style.top = `${Math.max(0, top)}px`;
  el.style.width = `${Math.max(0, width)}px`;
  el.style.height = `${Math.max(0, height)}px`;
}

export function createTutorialSpotlight(options: TutorialSpotlightOptions): TutorialSpotlight {
  const {
    overlayDataset,
    dimDataset,
    pointerDataset,
    cardDataset,
    zIndex = 700,
    padding = 8,
    cardWidth = 340,
  } = options;
  let currentTarget: HTMLElement | null = null;

  const overlay = document.createElement('div');
  overlay.dataset[overlayDataset] = 'true';
  overlay.dataset.tutorialSpotlight = 'true';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    `z-index:${zIndex}`,
    'pointer-events:none',
    'font-family:system-ui,-apple-system,sans-serif',
  ].join(';');

  const dimEls = Array.from({ length: 4 }, () => {
    const dim = document.createElement('div');
    dim.dataset[dimDataset] = 'true';
    dim.style.cssText = [
      'position:absolute',
      'background:rgba(0,0,0,0.58)',
      'pointer-events:none',
    ].join(';');
    overlay.appendChild(dim);
    return dim;
  });

  const pointer = document.createElement('div');
  pointer.dataset[pointerDataset] = 'true';
  pointer.style.cssText = [
    'position:absolute',
    'border:2px solid #f0c36a',
    'border-radius:10px',
    'box-shadow:0 0 0 4px rgba(240,195,106,0.18),0 0 24px rgba(240,195,106,0.5)',
    'pointer-events:none',
  ].join(';');
  overlay.appendChild(pointer);

  const card = document.createElement('div');
  card.dataset[cardDataset] = 'true';
  card.style.cssText = [
    'position:absolute',
    `max-width:${cardWidth}px`,
    'padding:13px 15px',
    'border-radius:13px',
    'background:#101722',
    'border:1px solid #4f92d5',
    'color:#d7eaff',
    'box-shadow:0 18px 52px rgba(0,0,0,0.48)',
    'font-size:13px',
    'line-height:1.45',
    'pointer-events:auto',
  ].join(';');
  overlay.appendChild(card);

  const update = (target: HTMLElement | null) => {
    currentTarget?.classList.remove('tutorial-spotlight-target');
    currentTarget = target;
    currentTarget?.classList.add('tutorial-spotlight-target');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });

    const rect = target?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      dimEls.forEach(dim => setRect(dim, 0, 0, window.innerWidth, window.innerHeight));
      pointer.style.display = 'none';
      card.style.left = '50%';
      card.style.top = '50%';
      card.style.transform = 'translate(-50%, -50%)';
      return;
    }

    const left = Math.max(4, rect.left - padding);
    const top = Math.max(4, rect.top - padding);
    const right = Math.min(window.innerWidth - 4, rect.right + padding);
    const bottom = Math.min(window.innerHeight - 4, rect.bottom + padding);
    const width = right - left;
    const height = bottom - top;

    setRect(dimEls[0], 0, 0, window.innerWidth, top);
    setRect(dimEls[1], 0, bottom, window.innerWidth, window.innerHeight - bottom);
    setRect(dimEls[2], 0, top, left, height);
    setRect(dimEls[3], right, top, window.innerWidth - right, height);

    pointer.style.display = 'block';
    setRect(pointer, left, top, width, height);

    const cardLeft = Math.min(window.innerWidth - cardWidth - 16, Math.max(12, rect.left));
    const above = rect.top > 190;
    card.style.left = `${cardLeft}px`;
    card.style.top = above
      ? `${Math.max(12, top - 154)}px`
      : `${Math.min(window.innerHeight - 170, bottom + 14)}px`;
    card.style.transform = '';
  };

  update(options.target);

  return {
    overlay,
    card,
    pointer,
    update,
    dispose: () => {
      currentTarget?.classList.remove('tutorial-spotlight-target');
      overlay.remove();
    },
  };
}
