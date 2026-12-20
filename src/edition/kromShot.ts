import { MathUtils, Vector3, type OrthographicCamera } from 'three';
import { accurate, batteries, sight } from '../core/krom';
import { catapultImpact, catapultPose, catapultRelease, wallTarget } from './catapultMotion';
import { icon } from './expeditionGuide';
import { sound } from './sound';
import './kromShot.css';

const { lerp, smootherstep } = MathUtils;
const duration = 1.86;
const landing = 1.65;
const letters = ['I', 'II', 'III'];

export function catapultSequence(root: HTMLElement, index: number, onImpact: (offset: number) => void) {
  const { x, target, limit } = batteries[index];
  const dialog = document.createElement('dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  dialog.className = 'krom-shot';
  dialog.dataset.battery = String(index);
  dialog.dataset.stage = 'aim';
  dialog.setAttribute('aria-label', 'Катапульта · ' + target);
  dialog.innerHTML = `<header><small>Катапульта · ${letters[index]}</small><h2>${target}</h2></header>
   <button class="dismiss" aria-label="Отойти от катапульты" data-withdraw>${icon('close')}</button>
   <div class="ks-arc" aria-hidden="true">${'<i></i>'.repeat(15)}<b></b></div>
   <div class="ks-salvo">
     <section>
      <label for="ks-sight">Стреляй, когда метка в центре</label>
      <div class="ks-meter" style="--width:${(100 * limit) / 2.45}%">
       <i></i><b></b>
       <input id="ks-sight" aria-label="Прицел катапульты" type="range" min="-245" max="245" value="0" step="1">
      </div>
      <span class="ks-advice">Перетащи метку для ручной наводки</span>
     </section>
     <button autofocus class="gold" data-launch>${icon('battle')}Огонь <kbd>Пробел</kbd></button>
   </div>
   <div class="ks-report" role="status" hidden></div>`;
  const fire = dialog.querySelector<HTMLButtonElement>('[data-launch]')!;
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-withdraw]')!;
  const dial = dialog.querySelector<HTMLInputElement>('input')!;
  const arrow = dialog.querySelector<HTMLElement>('.ks-meter b')!;
  const report = dialog.querySelector<HTMLElement>('.ks-report')!;
  const advice = dialog.querySelector<HTMLElement>('.ks-advice')!;
  const points = [...dialog.querySelectorAll<HTMLElement>('.ks-arc>*')];
  let result!: (hit: boolean) => void;
  const finished = new Promise<boolean>((resolve) => (result = resolve));
  root.classList.add('reading');
  root.append(dialog);
  let started = false,
    done = false,
    manual = reduced,
    trigger = false;
  let elapsed = 0,
    flight = 0,
    offset = reduced ? 0 : sight(index, 0),
    hit = false;
  function leave(landed: boolean) {
    if (done) return;
    done = true;
    root.classList.remove('reading');
    dialog.close();
    dialog.remove();
    result(landed);
  }
  function release() {
    if (trigger || done) return;
    trigger = true;
    dialog.dataset.stage = 'flying';
  }
  function mark() {
    const perfect = accurate(index, offset);
    dialog.dataset.accurate = String(perfect);
    arrow.style.left = 50 + (offset * 50) / 2.45 + '%';
    dial.value = String(Math.round(offset * 100));
    dial.setAttribute('aria-valuetext', perfect ? 'В центре' : offset > 0 ? 'Правее цели' : 'Левее цели');
    if (manual)
      advice.textContent = perfect ? 'Точно в цель · вымпел для Крома' : 'Сдвинь метку в золотой сектор';
  }
  dial.oninput = () => {
    if (trigger) return;
    manual = true;
    offset = Number(dial.value) / 100;
    mark();
  };
  fire.onclick = release;
  cancel.onclick = () => {
    if (!trigger) leave(false);
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (!trigger) leave(false);
  };
  dialog.onkeydown = (e) => {
    if (e.code === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      if (!trigger) leave(false);
    } else if ((e.code === 'Space' || e.code === 'Enter') && e.target !== cancel) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) release();
    } else if (!trigger && (e.code === 'ArrowLeft' || e.code === 'ArrowRight') && e.target !== dial) {
      e.preventDefault();
      manual = true;
      offset = MathUtils.clamp(offset + (e.code === 'ArrowLeft' ? -0.2 : 0.2), -2.45, 2.45);
      mark();
    }
  };
  mark();
  dialog.showModal();
  const world = new Vector3();
  const impactPoint = new Vector3(0, wallTarget.y, wallTarget.z);
  function project(camera: OrthographicCamera) {
    if (trigger || done) return;
    impactPoint.x = offset;
    points.forEach((point, i) => {
      const pos = catapultPose(
        catapultRelease + ((catapultImpact - catapultRelease) * i) / (points.length - 1),
        impactPoint,
      ).position;
      world.set(x + pos.x, pos.y, 68 + pos.z).project(camera);
      point.style.transform = `translate3d(${(1 + world.x) * innerWidth * 0.5}px,${(1 - world.y) * innerHeight * 0.5}px,0) translate(-50%,-50%)`;
    });
  }
  function step(delta: number) {
    const dt = document.hidden ? 0 : Math.min(reduced ? 1 : 0.21, delta);
    if (!trigger) {
      elapsed += dt;
      if (!manual) {
        offset = sight(index, elapsed - 0.48);
        mark();
      }
    } else if (!started) {
      started = true;
      elapsed = Math.max(elapsed, 0.5);
    } else flight += dt;
    // The engine, debris and camera use the same local clock, including on slow devices.
    const since = flight - duration;
    const arrived = trigger && (reduced || since >= 0);
    if (arrived && !hit) {
      hit = true;
      onImpact(offset);
      dialog.dataset.stage = 'impact';
      const perfect = accurate(index, offset);
      report.innerHTML = perfect
        ? `${icon('crown')} Точно в цель · Вымпел для Крома`
        : `${icon('completed')} ${index === 1 ? 'Ворота разбиты' : 'Стена пробита'}`;
      report.hidden = false;
      if (perfect) sound.cue('learn', 0.42, (index - 1) * 0.23, -4);
    }
    if (hit && (reduced ? flight > 0.65 : since >= landing)) leave(true);
  }
  function frame(focus: Vector3, span: number, tilt: number) {
    const aspect = innerWidth / innerHeight;
    const since = flight - duration;
    const pan = reduced ? 1 : smootherstep(elapsed, 0, 0.49) * (1 - smootherstep(since, 1.04, landing));
    const close = reduced ? 0 : smootherstep(flight, 0.59, duration + 0.18);
    const roll = reduced || since < 0 ? 0 : Math.exp(-5 * since);
    const dir = index === 2 ? -1 : 1;
    const yaw = pan * dir * Math.min(0.44, aspect * 0.36) * (1 - close * 0.44);
    const pitch = lerp(tilt, 0.45 - close * 0.16, pan);
    focus.x = lerp(focus.x, x + offset * close * 0.66 + roll * 0.21 * Math.sin(since * 36), pan);
    focus.y = lerp(focus.y, 2.35 + close * 0.77 + roll * 0.29 * Math.cos(since * 45), pan);
    focus.z = lerp(focus.z, 60 - close * 9.3, pan);
    const height = lerp(span, lerp(Math.max(24, 12 / aspect), Math.max(14.4, 11.8 / aspect), close), pan);
    return { span: height, yaw, pitch };
  }
  return {
    finished,
    index,
    step,
    frame,
    project,
    get launched() {
      return trigger && started;
    },
    get offset() {
      return offset;
    },
    get time() {
      return reduced
        ? 0
        : 1 + (Math.min(flight, duration) * catapultImpact) / duration + Math.max(0, flight - duration);
    },
  };
}
export type KromShot = ReturnType<typeof catapultSequence>;
