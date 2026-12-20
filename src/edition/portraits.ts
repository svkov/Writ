import { Scene, WebGLRenderer } from 'three';
import type { EquipmentVisualComponent } from '../core/components';
import type { buildReplayState } from '../core/replayPlayer';
import type { ReplayData } from '../core/replayRecorder';
import { Actor } from './actors';
import { bake, dispose, glow, group, lights, taper } from './geometry';
import { camera, shadow } from './scenery';

// One offscreen GL context for the whole roster, independent of the arena.
let renderer: WebGLRenderer | undefined;

function stage(parent: HTMLElement) {
  const scene = new Scene();
  lights(scene);
  const lens = camera(120, 120, 0.19, 51);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  parent.appendChild(canvas);

  function render() {
    const density = Math.min(2, window.devicePixelRatio);
    const w = Math.round(canvas.clientWidth * density);
    const h = Math.round(canvas.clientHeight * density);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    lens.right = Math.max(52, (60 * w) / h);
    lens.left = -lens.right;
    lens.top = (lens.right * h) / w;
    lens.bottom = -lens.top;
    lens.updateProjectionMatrix();

    renderer ??= new WebGLRenderer({ alpha: true, antialias: true });
    const target = renderer.domElement;
    if (target.width < w || target.height < h) {
      renderer.setSize(Math.max(w, target.width), Math.max(h, target.height), false);
    }
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, lens);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(target, 0, target.height - h, w, h, 0, 0, w, h);
  }
  return { scene, canvas, render };
}

interface PortraitOptions {
  charId: string;
  faction?: 'player' | 'enemy';
  equipmentVisual?: EquipmentVisualComponent;
}

export function portrait(root: HTMLElement, options: PortraitOptions, width: number, height: number) {
  if (!root.isConnected) return;
  const { scene, canvas, render } = stage(root);
  canvas.style.cssText = `width:100%;max-width:${width}px;aspect-ratio:${width}/${height};height:auto;`;
  const actor = new Actor(options.charId, options.faction === 'enemy', options.equipmentVisual);
  scene.add(actor.root);
  const pedestal = group(scene);
  taper(pedestal, '#344252', 0, -3, 0, 44, 41, 5, 16);
  taper(pedestal, '#dfb765', 0, -4, 0, 44, 44, 1, 16);
  bake(pedestal);
  shadow(pedestal, 31);
  glow(scene, '#118c86', 0, 42, -40, 160, 0.52);

  let yaw = -0.28;
  actor.root.rotation.y = yaw;
  canvas.addEventListener('pointermove', (event) => {
    yaw = 2 * (event.offsetX / canvas.clientWidth - 0.5);
  });
  canvas.addEventListener('pointerleave', () => {
    yaw = -0.28;
  });
  let visible = true;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  observer.observe(canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let last = -Infinity;
  function tick(now: number) {
    if (!canvas.isConnected) {
      observer.disconnect();
      dispose(scene);
      return;
    }
    if (visible && now - last >= 40) {
      last = now;
      actor.root.rotation.y = reduced.matches ? yaw : actor.root.rotation.y + (yaw - actor.root.rotation.y) * 0.28;
      actor.animate(reduced.matches ? 0 : now / 1000, null, 0, false);
      render();
      root.dataset.characterPreviewReady = 'true';
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

type Frame = ReturnType<typeof buildReplayState>;

function replayActor(scene: Scene, unit: Frame['participants'][number]) {
  const enemy = unit.side === 'enemy';
  const base = group(scene);
  const actor = new Actor(unit.charId ?? (enemy ? 'thug' : 'archer'), enemy, unit.equipmentVisual);
  base.add(actor.root);
  actor.root.rotation.y = enemy ? -0.8 : 0.8;
  shadow(base, 32);
  const aura = glow(base, '#fff', 0, 42, 19, 108);
  return { base, actor, aura };
}

export function replayStage(parent: HTMLElement, replay: ReplayData) {
  const { scene, canvas, render } = stage(parent);
  canvas.dataset.replayStage = 'true';
  canvas.style.cssText = [
    'width:100%',
    'height:clamp(90px,18vh,145px)',
    'flex:none',
    'margin-bottom:12px',
    'border-radius:8px',
    'background:linear-gradient(180deg,#0c1727,#344453 77%,#272f3a 77%,#17212b)',
  ].join(';');
  const actors = new Map<string, ReturnType<typeof replayActor>>();
  const waves = new Map<number, number>();
  const deaths = new Map<string, number>();
  for (const e of replay.events) {
    if (e.type === 'wave_start') waves.set(e.wave, e.t);
    if (e.type === 'death') deaths.set(e.who, e.t);
  }

  let last: Frame | undefined;
  function draw(state: Frame) {
    last = state;
    const time = state.currentTimeMs;
    const start = waves.get(state.activeWave) ?? 0;
    const units = state.participants.filter(
      (unit) =>
        unit.spawned && (unit.side === 'player' || unit.alive || (deaths.get(unit.entityId) ?? 0) >= start),
    );
    for (const [id, model] of actors) {
      if (units.some((unit) => unit.entityId === id)) continue;
      dispose(model.base);
      actors.delete(id);
    }

    // Rebuild cues at each cursor position so seeking backwards restores the same pose.
    const cues = new Map<string, { action: 'attack' | 'spell'; progress: number }>();
    const impacts = new Map<string, 'damage' | 'heal'>();
    for (const event of replay.events) {
      const elapsed = time - event.t;
      if (elapsed < 0) break;
      if (elapsed >= 480) continue;
      const progress = elapsed / 480;
      if (event.type === 'attack') cues.set(event.from, { action: 'attack', progress });
      if (event.type === 'skill') cues.set(event.who, { action: 'spell', progress });
      if (event.type === 'hp_change' && elapsed < 180) impacts.set(event.who, event.change);
    }
    const half = (60 * canvas.clientWidth) / Math.max(1, canvas.clientHeight);
    const allies = units.filter((unit) => unit.side === 'player');
    const foes = units.filter((unit) => unit.side === 'enemy');
    const scale = Math.min(0.95, half / (14 + 75 * Math.max(allies.length, foes.length)));
    for (const row of [allies, foes]) {
      row.forEach((unit, i) => {
        const id = unit.entityId;
        const model = actors.get(id) ?? replayActor(scene, unit);
        actors.set(id, model);
        const { base, actor, aura } = model;
        const direction = unit.side === 'enemy' ? 1 : -1;
        const x = half * 0.49 + (i - (row.length - 1) / 2) * 75 * scale;
        base.position.set(direction * x, 0, i % 2 ? -42 : 0);
        const fallenFor = time - (deaths.get(id) ?? time - 320);
        const fall = unit.alive ? 0 : Math.min(1, 0.32 + Math.max(0, fallenFor) / 320);
        base.scale.setScalar(scale * (1 - fall * 0.61));
        actor.root.rotation.z = direction * fall * 1.28;
        const impact = impacts.get(id);
        const cue = cues.get(id);
        actor.animate(time / 1000, cue?.action ?? null, cue?.progress ?? 0, impact === 'damage');
        aura.material.color.set(impact === 'damage' ? '#ff673b' : '#59f8cd');
        aura.material.opacity = impact ? 0.92 : cue?.action === 'spell' ? 0.6 : 0;
      });
    }
    render();
  }

  const observer = new ResizeObserver(() => {
    if (last) draw(last);
  });
  observer.observe(canvas);
  return {
    draw,
    destroy() {
      observer.disconnect();
      dispose(scene);
    },
  };
}

// A single render per hero. No extra animation loops while the battlefield is live.
export function battlePortrait(parent: HTMLElement, options: PortraitOptions) {
  const { scene, render } = stage(parent);
  const actor = new Actor(options.charId, false, options.equipmentVisual);
  actor.root.rotation.y = 0.28;
  actor.root.scale.setScalar(1.78);
  actor.root.position.y = -75;
  scene.add(actor.root);
  render();
  dispose(scene);
}
