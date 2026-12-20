import type { WebGLRenderer } from 'three';
import { voyage } from './northVoyage';
import { vision } from './northVision';
import { sound } from './sound';
import { silence } from './voice';
import './arrival.css';

const stories = {
  sail: {
    title: 'Стылое море',
    duration: 12.4,
    captions: [
      [0, 'Ян Вель', '«Догоняй»… Что ж, Верден Вейр. Ответ я доставлю лично.'],
      [5.9, 'Ян Вель', 'Вон там, за мысом! Вейр высаживает солдат. От берега дорога одна — к стенам Крома.'],
    ],
    cues: [
      [0.35, 'step', -9],
      [5.9, 'learn', 2],
    ],
  },
  vision: {
    title: 'Усыпальница Орена',
    duration: 19.4,
    captions: [
      [0, 'Ян Вель', 'Кто здесь? Я слышу, как бьётся сердце. Но гробница запечатана.'],
      [
        5.6,
        'Орен, первый король',
        'Ты слышишь их все, Ян. Каждое железное сердце. Потому они и избрали тебя.',
      ],
      [11.5, 'Орен, первый король', 'Аркат пробудился. Четыре печати держат его в узде.'],
      [15.7, 'Орен, первый король', 'Верни им силу, пока дракон не вырвался на волю.'],
    ],
    cues: [
      [0.52, 'magic', -10],
      [5.83, 'learn', -1],
      [11.26, 'impact', -10],
      [16.4, 'shield', 4],
    ],
  },
} as const;

export async function playNorthCinema(renderer: WebGLRenderer, scene: 'sail' | 'vision', party: string[]) {
  const film = scene === 'sail' ? voyage(party) : vision();
  const story = stories[scene];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dialog = document.createElement('dialog');
  dialog.className = 'writ-arrival';
  dialog.dataset.cinema = scene;
  dialog.setAttribute('aria-label', story.title);
  dialog.innerHTML = `<header><span></span><button autofocus>Пропустить</button></header>
    <section aria-live="polite"><strong></strong><p></p></section><i></i>`;
  dialog.querySelector('span')!.textContent = story.title;
  const speaker = dialog.querySelector('strong')!;
  const caption = dialog.querySelector('p')!;
  const bar = dialog.querySelector('i')!;
  const button = dialog.querySelector('button')!;
  const canvas = renderer.domElement;
  const parent = canvas.parentElement!;
  const next = canvas.nextSibling;
  document.body.append(dialog);
  dialog.prepend(canvas);
  silence();
  let time = 0,
    last = performance.now(),
    frame = 0,
    index = 0,
    cue = 0;
  let resized = true;
  const resize = () => {
    resized = true;
  };
  window.addEventListener('resize', resize);
  try {
    dialog.showModal();
    await new Promise<void>((resolve, reject) => {
      dialog.onclose = () => resolve();
      button.onclick = () => dialog.close();
      dialog.onkeydown = (event) => {
        if (event.code === 'Space' || event.code === 'Enter' || event.code === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          dialog.close();
        }
      };
      function draw(now: number) {
        try {
          if (!dialog.open) return;
          if (!document.hidden) time += Math.max(0, Math.min(0.25, (now - last) * 0.001));
          last = now;
          if (time >= story.duration) {
            dialog.close();
            return;
          }
          let changed = false;
          while (index < story.captions.length && time >= story.captions[index][0]) {
            const [, who, line] = story.captions[index++];
            speaker.textContent = who;
            caption.textContent = line;
            if (index === story.captions.length) button.textContent = 'Продолжить';
            changed = true;
          }
          while (cue < story.cues.length && time >= story.cues[cue][0]) {
            const [, effect, pitch] = story.cues[cue++];
            sound.cue(effect, 0.46, 0, pitch);
          }
          bar.style.transform = 'scaleX(' + time / story.duration + ')';
          if (!reduced || changed || resized) {
            const still = scene === 'sail' ? [0.85, 8.3] : [3.58, 8.6, 13.5, 16.9];
            film.draw(renderer, reduced ? still[index - 1] : time);
            resized = false;
          }
          frame = requestAnimationFrame(draw);
        } catch (error) {
          reject(error);
        }
      }
      draw(last);
    });
  } finally {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    parent.insertBefore(canvas, next?.parentElement === parent ? next : null);
    dialog.remove();
    film.destroy();
  }
}
