import { graphView, type Point } from './skillGraphLayout';

export function graphControls(surface: HTMLElement, world: HTMLElement) {
  const toolbar = document.createElement('div');
  toolbar.className = 'sg-controls';
  toolbar.innerHTML = `<button aria-label="Уменьшить" title="Уменьшить">−</button>
    <button aria-label="Показать весь граф" title="Показать весь граф">100%</button>
    <button aria-label="Увеличить" title="Увеличить">+</button>`;
  const [out, reset, zoomIn] = toolbar.querySelectorAll('button');
  let view = { x: 0, y: 0, zoom: 1 };

  function update(zoom: number, anchor?: Point) {
    view = graphView(view, zoom, world.offsetWidth, world.offsetHeight, anchor);
    const dx = (100 * view.x) / (world.offsetWidth || 1);
    const dy = (100 * view.y) / (world.offsetHeight || 1);
    world.style.transform = `translate(${dx - 50}%, ${dy - 50}%) scale(${view.zoom})`;
    reset.textContent = Math.round(view.zoom * 100) + '%';
    out.disabled = view.zoom <= 1;
    zoomIn.disabled = view.zoom >= 3;
    surface.dataset.zoomed = String(view.zoom > 1);
  }
  update(1);
  out.onclick = () => update(view.zoom - 0.4);
  reset.onclick = () => update(1);
  zoomIn.onclick = () => update(view.zoom + 0.4);

  function local(clientX: number, clientY: number) {
    const rect = surface.getBoundingClientRect();
    return { x: clientX - rect.x - rect.width / 2, y: clientY - rect.y - rect.height / 2 };
  }
  surface.addEventListener(
    'wheel',
    (event) => {
      const step = event.deltaMode ? 0.08 : event.ctrlKey ? 0.009 : 0.0025;
      const zoom = Math.max(1, Math.min(3, view.zoom * Math.exp(-event.deltaY * step)));
      if (zoom === view.zoom && !event.ctrlKey) return;
      event.preventDefault();
      update(zoom, local(event.clientX, event.clientY));
    },
    { passive: false },
  );

  const pointers = new Map<number, Point>();
  let dragging = false;
  function gesture() {
    const [a, b] = pointers.values();
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }
      : { ...a, distance: 0 };
  }
  surface.onpointerdown = (event) => {
    if (event.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) dragging = false;
    pointers.set(event.pointerId, local(event.clientX, event.clientY));
    if (pointers.size > 1) dragging = true;
    (event.target as Element).setPointerCapture(event.pointerId);
  };
  surface.onpointermove = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const before = gesture();
    const point = local(event.clientX, event.clientY);
    if (!dragging && Math.hypot(point.x - before.x, point.y - before.y) < 6) return;
    dragging = true;
    pointers.set(event.pointerId, point);
    const after = gesture();
    surface.classList.add('sg-dragging');
    view.x += after.x - before.x;
    view.y += after.y - before.y;
    update(before.distance ? (view.zoom * after.distance) / before.distance : view.zoom, after);
  };
  surface.onlostpointercapture =
    surface.onpointercancel =
    surface.onpointerup =
      (event: PointerEvent) => {
        pointers.delete(event.pointerId);
        if (!pointers.size) surface.classList.remove('sg-dragging');
      };
  surface.addEventListener(
    'click',
    (event) => {
      if (dragging && event.detail) event.stopPropagation();
    },
    true,
  );
  surface.onkeydown = (event) => {
    if (event.ctrlKey || event.metaKey) return;
    const keys: Record<string, HTMLButtonElement> = {
      Home: reset,
      Equal: zoomIn,
      NumpadAdd: zoomIn,
      Minus: out,
      NumpadSubtract: out,
    };
    if (!keys[event.code]) return;
    event.preventDefault();
    keys[event.code].click();
  };

  function reveal(element: HTMLElement) {
    if (view.zoom === 1) return;
    const rect = element.getBoundingClientRect();
    const center = local(rect.x + rect.width / 2, rect.y + rect.height / 2);
    if (
      Math.abs(center.x) + rect.width / 2 < surface.clientWidth / 2 &&
      Math.abs(center.y) + rect.height / 2 < surface.clientHeight / 2
    )
      return;
    view.x -= center.x;
    view.y -= center.y;
    update(view.zoom);
  }

  return { toolbar, reveal };
}
