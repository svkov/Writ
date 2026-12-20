import * as T from 'three';
import { arrivalStory } from '../content/arrivals';
import { getCharacterDisplayName } from '../content/texts';
import { Actor } from './actors';
import { plateau, valley } from './camp';
import { bake, box, dispose, glow, group, rock, rod, taper } from './geometry';
import { daylight } from './daylight';
import { camera, dust, fire, shadow } from './scenery';
import { sound } from './sound';
import { speak, silence } from './voice';
import './arrival.css';

function setPiece(scene: T.Scene, id: string) {
  const prop = group(scene);
  if (id === 'paladin') {
    prop.position.set(123, 0, 68);
    for (let n = -3; n <= 3; n++) box(prop, '#536782', n * 32, 127, 0, 6, 254, 7);
    for (const y of [19, 173, 235]) {
      box(prop, '#3c4059', 0, y, 0, 216, 12, 12);
      for (let n = -3; n <= 3; n++) rock(prop, '#f4c578', n * 32, y, 7, 3, 3, 3);
    }
  } else if (id === 'healer') {
    prop.position.set(-235, 32, -132);
    prop.rotation.z = -0.2;
    for (let i = 0; i < 4; i++) box(prop, '#784432', 0, i * 14, 0, 154, 12, 65);
    for (const x of [-43, 43]) {
      const wheel = new T.Mesh(new T.TorusGeometry(32, 5, 6, 12),new T.MeshStandardMaterial({ color: '#432734' }));
      wheel.position.set(x, 0, 46);
      prop.add(wheel);
      for (let i = 0; i < 4; i++) box(prop, '#bb7455', x, 0, 46, 61, 4, 4).rotation.z = i * Math.PI / 4;
    }
  } else if (id === 'kaios') {
    prop.position.set(21, 0, 24);
    taper(prop, '#58362a', 0, 19, 0, 37, 32, 38, 9);
    taper(prop, '#fec583', 0, 39, 0, 31, 31, 3, 9);
  } else if (id === 'grim') {
    for (const x of [-19, 16]) {
      taper(prop, '#d98544', x, 11, 75, 9, 12, 21, 9);
      taper(prop, '#4e2319', x, 22, 75, 10, 10, 2, 9);
      rod(prop, '#efb86a', [x + 10, 7, 75], [x + 17, 15, 75], 3);
      rod(prop, '#efb86a', [x + 16, 15, 75], [x + 10, 18, 75], 3);
    }
  } else {
    for (const x of [-13, 14]) {
      rock(prop, '!#ff8293', x, 15, 28, 13, 16, 13);
      taper(prop, '#ffc579', x, 31, 28, 6, 6, 14, 8);
    }
  }
  bake(prop);
  return prop;
}

function build(id: string) {
  const scene = new T.Scene();
  const tilt = 0.21;
  const eye = camera(680, 430, tilt);
  const range = valley(scene);
  const stars = dust(scene, 1600, 490, 180, '#fff6d8');
  stars.position.set(0, -235, -1850);
  const lighting = daylight(scene, { range, stars });
  plateau(scene);
  const flame = fire(scene, 0, 0, -170, 1.12);
  const embers = dust(scene, 650, 310, 52, '#ffb483');
  const prop = setPiece(scene, id);
  const person = (charId: string, scale: number) => {
    const actor = new Actor(charId, false);
    const base = group(scene);
    actor.root.scale.setScalar(scale);
    base.add(actor.root);
    shadow(base, scale * 36);
    return { base, actor };
  };
  const host = person('archer', 1.86);
  const guest = person(id, 2.08);
  const guard = id === 'grim' ? person('bone_guard_minion', 1.45) : null;
  const spark = group(scene);
  const color = guest.actor.tint;
  glow(spark, color, 0, 0, 0, 190);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    rock(spark, '!' + color, 49 * Math.cos(angle), 49 * Math.sin(angle), 0, 3, 8, 3, true).rotation.z = angle - Math.PI / 2;
  }
  bake(spark);
  const chips = group(scene, 23, 40, 24);
  if (id === 'kaios') for (const side of [-1, 1]) {
    const half = group(chips, side * 8);
    box(half, '#bd764b', 0, 22, 0, 16, 44, 26);
    box(half, '#ffcd83', 0, 44, 0, 15, 2, 26);
  }
  const cue = { healer: 'heal', paladin: 'clang', zara: 'magic', kaios: 'axe', grim: 'shield' } as const;
  let struck = false;

  function draw(renderer: T.WebGLRenderer, t: number) {
    const ease = T.MathUtils.smoothstep;
    const walk = ease(t, 0, 2.25);
    const swing = ease(t, 2.12, 3.35);
    const hit = Math.max(0, t - 2.72);
    const zoom = ease(t, 0.15, 6.9);
    const width = Math.max(595 - zoom * 100, innerWidth / innerHeight * (430 - zoom * 86));
    const height = width * innerHeight / innerWidth;
    eye.left = -width / 2;
    eye.right = width / 2;
    eye.top = height / 2;
    eye.bottom = -height / 2;
    eye.updateProjectionMatrix();
    const center = 91 - height * 0.07;
    eye.position.set(zoom * 37, 4500 * Math.sin(tilt) + center * Math.cos(tilt), 4500 * Math.cos(tilt) - center * Math.sin(tilt));
    host.base.position.set(-110, 0, 8);
    host.actor.root.rotation.y = 0.91;
    host.actor.animate(t, null, 0, false);
    guest.base.position.set(103 + (id === 'paladin' ? 0 : (1 - walk) * 144), 0, -34 * (1 - walk));
    guest.actor.root.rotation.y = -1.12 + 0.72 * ease(t, 2.8, 5.2);
    const weapon = id === 'kaios' || id === 'paladin';
    guest.actor.animate(t, swing > 0 && swing < 1 ? (weapon ? 'attack' : 'spell') : null, swing, false,
      undefined, walk * Math.PI * 4, id === 'paladin' ? 0 : Math.sin(walk * Math.PI) * 0.76);
    if (id === 'paladin') prop.position.y = ease(t, 1.1, 2.62) * 540;
    if (guard) {
      guard.base.visible = hit > 0;
      guard.base.position.set(206, 0, -87);
      guard.base.scale.setScalar(Math.max(0.001, ease(hit, 0, 1.1)));
      guard.actor.root.rotation.y = -0.65;
      guard.actor.animate(t, null, 0, false);
    }
    chips.children.forEach((half,i) => {
      const side = i ? 1 : -1;
      const flight = Math.min(1, hit / 0.7);
      half.position.set(side * (8 + 65 * flight), Math.sin(flight * Math.PI) * 26 - flight * 31, flight * 26);
      half.rotation.z = -side * flight * 1.61;
    });
    if (hit && !struck) {
      sound.cue(cue[id as keyof typeof cue], 0.58);
      struck = true;
    }
    const progress = Math.min(1, hit / 1.48);
    spark.position.set(id === 'healer' ? 64 - ease(progress, 0, 0.43) * 174 : guard ? 200 : 20,
      (weapon ? 76 : 108) + progress * (weapon ? 22 : 61), guard ? -54 : 51);
    spark.rotation.z = hit * 2;
    spark.visible = progress > 0 && progress < 1;
    spark.scale.setScalar(Math.sin(Math.PI * progress) * (weapon ? 0.48 : 1.16));
    embers.position.set(0, Math.sin(t) * 14, 108);
    flame(t);
    lighting(renderer.domElement);
    renderer.render(scene, eye);
  }
  return { draw, destroy: () => dispose(scene) };
}

export async function playArrival(renderer: T.WebGLRenderer, id: string, reduced: boolean) {
  const story = arrivalStory(id);
  if (!story) return;
  const { line } = story;
  const stage = build(id);
  const dialog = document.createElement('dialog');
  dialog.className = 'writ-arrival';
  dialog.dataset.arrival = id;
  dialog.setAttribute('aria-label', story.title);
  dialog.innerHTML = `<header><span></span><button autofocus>Пропустить</button></header>
    <section aria-live="polite"><strong></strong><p></p></section><i></i>`;
  dialog.querySelector('span')!.textContent = story.title;
  const button = dialog.querySelector('button')!;
  const caption = dialog.querySelector('p')!;
  const bar = dialog.querySelector('i')!;
  caption.textContent = story.opening;
  document.body.append(dialog);
  const canvas = renderer.domElement;
  const parent = canvas.parentElement!;
  dialog.prepend(canvas);
  dialog.showModal();
  let frame = 0;
  let elapsed = 0;
  let spoken = false;
  const subtitleAt = 2600;
  const duration = Math.max(8500, subtitleAt + line.length * 90);
  let last = performance.now();
  function draw(now: number) {
    if (!document.hidden) elapsed += Math.max(0, Math.min(150, now - last));
    last = now;
    if (elapsed >= subtitleAt && !dialog.dataset.spoken) {
      dialog.dataset.spoken = 'true';
      dialog.querySelector('strong')!.textContent = getCharacterDisplayName(id);
      caption.textContent = line;
      void speak(id, line).then(() => { spoken = true; });
      button.textContent = 'Продолжить';
    }
    // Let long lines finish, but never block the game on a stalled audio stream.
    if (elapsed >= duration && (spoken || elapsed >= 14000)) {
      dialog.close();
      return;
    }
    bar.style.transform = 'scaleX(' + Math.min(1, elapsed / duration) + ')';
    stage.draw(renderer, reduced ? 5 : elapsed / 1000);
    frame = requestAnimationFrame(draw);
  }
  try {
    await new Promise<void>(resolve => {
      dialog.onclose = () => resolve();
      button.onclick = () => dialog.close();
      dialog.onkeydown = event => {
        if (event.code === 'Space' || event.code === 'Enter') {
          event.preventDefault();
          dialog.close();
        }
      };
      draw(last);
    });
  } finally {
    silence();
    cancelAnimationFrame(frame);
    parent.append(canvas);
    dialog.remove();
    stage.destroy();
  }
}
