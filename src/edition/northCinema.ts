import type { WebGLRenderer } from 'three';
import { voyage } from './northVoyage';
import { vision } from './northVision';
import { kromCinema } from './kromCinema';
import { sound } from './sound';
import { silence } from './voice';
import './arrival.css';

const stories = {
  sail: {
    title: 'Стылое море',
    duration: 12.4,
    stills: [0.85, 8.3],
    captions: [
      [0, 'Ян Вель', '«Догоняй»… Что ж, Верден Вейр. Ответ я доставлю лично.'],
      [5.9, 'Ян Вель', 'Вон там, за мысом! Вейр высаживает солдат. От берега дорога одна — к стенам Крома.'],
    ],
    cues: [
      [0.35, 'step', -9],
      [5.9, 'learn', 2],
    ],
  },
  siege: {
    title: 'На подступах к Крому',
    duration: 9.6,
    stills: [1.71, 4.93, 8.12],
    captions: [
      [0, 'Ян Вель', 'Первый отряд, к катапультам! Разбейте оба караула за стеной.'],
      [3.4, 'Ян Вель', 'Как возьмёте ворота, зажгите огонь на башне. Я буду ждать сигнала.'],
      [7, 'Ян Вель', 'Остальные, за мной. Идём к тайному ходу!'],
    ],
    cues: [
      [0, 'gust', -4],
      [2.91, 'blade', -6],
      [5.82, 'shield', -3],
      [6.8, 'step', -4],
      [7.2, 'step', -2],
      [7.72, 'step', 1],
      [8.14, 'step', -2],
      [8.65, 'step', -4],
    ],
  },
  passage: {
    title: 'Сигнал с башни',
    duration: 7.8,
    stills: [2.07, 6.62],
    captions: [
      [0, 'Штурмовой отряд', 'Ворота наши! Давай факел!'],
      [3.45, 'Ян Вель', 'Вижу сигнал. Идём! Тише… Под плитами что-то стучит.'],
    ],
    cues: [
      [0.56, 'draw', 2],
      [0.92, 'impact', -6],
      [1.08, 'embers', -1],
      [3.52, 'step', -9],
      [4.12, 'step', -11],
      [4.61, 'step', -8],
      [5.41, 'magic', -10],
      [6.26, 'impact', -12],
      [6.59, 'impact', -10],
    ],
  },
  vision: {
    title: 'Усыпальница Орена',
    duration: 19.4,
    stills: [3.58, 8.6, 13.5, 16.9],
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
  victory: {
    title: 'Над стенами Крома',
    duration: 9.7,
    stills: [3.56, 8.53],
    captions: [
      [0, 'Ян Вель', 'Вейр повержен. Поднимайте знамя Радана!'],
      [4.1, 'Ян Вель', 'Отряд, ко мне! Как же я рад снова видеть вас всех.'],
    ],
    cues: [
      [0, 'gust', 1],
      [0.68, 'clang', -7],
      [2.5, 'chime', 0],
      [4.53, 'step', -2],
      [4.92, 'step', -5],
      [5.5, 'step', 0],
      [6.1, 'step', -3],
      [7.38, 'learn', 3],
      [8.46, 'chime', 5],
    ],
  },
} as const;

export async function playNorthCinema(
  renderer: WebGLRenderer,
  scene: keyof typeof stories,
  party: string[],
  rear: string[] = [],
) {
  const film =
    scene === 'sail' ? voyage(party) : scene === 'vision' ? vision() : kromCinema(scene, party, rear);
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
            film.draw(renderer, reduced ? story.stills[index - 1] : time);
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
