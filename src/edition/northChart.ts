import { fronts, regionNumber, seals, wonNorth, type North, type Zone } from '../core/north';
import { parts } from '../core/forging';
import './northChart.css';

type Destination = 'arden' | 'castle' | 'dragon' | 'front1' | 'front2' | 'front3' | 'front4';

const ink = '#102b3b';
const islands: Record<
  Destination,
  { x: number; y: number; name: string; rim: string; low: string; land: string; coast: string }
> = {
  front1: {
    x: 165,
    y: 210,
    name: fronts[0].name,
    rim: '#c6d682',
    low: '#3b7855',
    land: '#84a64e',
    coast:
      'M12 151 35 135 29 112 69 102 73 83 105 85 137 59 164 83 189 74 203 93 227 91 250 120 277 129 260 155 268 174 255 191 265 211 249 228 197 234 182 254 166 248 135 270 126 245 94 239 70 217 40 226 47 197 34 174 12 171Z',
  },
  front2: {
    x: 776,
    y: 442,
    name: fronts[1].name,
    rim: '#e3ae72',
    low: '#884d47',
    land: '#b9704a',
    coast:
      'M640 386 671 359 678 325 713 331 731 302 762 325 782 313 791 327 830 317 846 338 855 329 871 351 908 358 895 381 913 404 877 424 882 458 850 466 834 492 799 471 771 492 752 478 711 488 720 473 688 458 684 435 650 417 663 401Z',
  },
  front3: {
    x: 766,
    y: 178,
    name: fronts[2].name,
    rim: '#c2edff',
    low: '#6291ad',
    land: '#a6cfe0',
    coast:
      'M626 109 651 92 646 72 678 63 690 43 746 52 768 28 784 45 825 34 843 55 871 64 867 89 897 102 882 125 895 140 859 154 851 176 811 196 791 219 762 202 742 212 730 193 690 194 689 172 676 181 670 162 642 158 654 129Z',
  },
  front4: {
    x: 151,
    y: 487,
    name: fronts[3].name,
    rim: '#aca6db',
    low: '#525284',
    land: '#8182a3',
    coast:
      'M27 445 49 431 55 400 74 391 108 401 90 417 119 430 140 422 134 396 160 382 184 413 224 394 231 417 215 435 252 462 218 483 231 499 196 511 162 543 142 530 106 550 76 523 41 529 53 493 34 478Z M23 379 38 344 86 323 117 351 84 368 59 361 46 391Z M233 370 259 340 283 357 269 383Z M176 561 212 535 251 556 209 580Z',
  },
  dragon: {
    x: 451,
    y: 112,
    name: 'Гора Пепла',
    rim: '#dc8362',
    low: '#503941',
    land: '#784345',
    coast:
      'M342 77 367 55 362 37 401 40 434 15 472 30 496 24 516 48 552 54 542 70 574 88 549 104 553 118 492 121 462 138 444 127 402 138 386 122 355 128 366 100Z',
  },
  castle: {
    x: 462,
    y: 308,
    name: 'Кром',
    rim: '#dcc38c',
    low: '#637d63',
    land: '#a8a565',
    coast:
      'M312 256 329 232 317 216 361 217 397 183 417 188 450 163 474 182 531 169 544 199 573 203 580 228 615 249 582 269 599 295 558 297 568 334 541 347 520 328 496 345 473 331 448 351 421 332 391 341 378 314 347 318 354 294 327 283 341 267Z',
  },
  arden: {
    x: 461,
    y: 594,
    name: 'Арден',
    rim: '#ddc281',
    low: '#598764',
    land: '#94a65d',
    coast:
      'M268 602 288 576 315 584 328 547 354 549 366 508 401 494 416 514 452 504 490 528 512 509 548 534 581 517 618 539 605 566 640 577 625 601 665 615 638 637 622 631 586 659 550 633 521 660 462 644 403 657 370 638 338 652 331 630 294 641Z',
  },
};

const defs = `<defs>
 <radialGradient id="nc-water"><stop stop-color="#26737a"/><stop offset=".56" stop-color="#164856"/><stop offset="1" stop-color="#0b293e"/></radialGradient>
 <pattern id="nc-wave" width="79" height="43" patternUnits="userSpaceOnUse"><path d="M4 13q6-5 12 0t12 0m18 18q6-5 12 0t12 0" fill="none" stroke="#99ded6" opacity=".14" stroke-width="1.5"/></pattern>
 <pattern id="nc-grid" width="58" height="58" patternUnits="userSpaceOnUse"><path d="M58 0H0V58" stroke="#c1dfcd" stroke-width="1" fill="none" opacity=".13"/></pattern>
 <g id="nc-mt" stroke-linejoin="round"><path fill="#435a65" stroke="#334751" stroke-width="2" d="M-30 2 0-48 32 2 15-1 6 6-14 3Z"/><path fill="#738e94" d="M-30 2 0-48-4-16-16-6-14-12Z"/><path fill="#d4eff5" d="M-16-21 0-48 16-23 5-27 4-17-4-28Z"/></g>
 <g id="nc-pine"><path d="M-3-7v12h6V-7" fill="#50392e"/><path fill="#234e42" d="M0-32-11-12H-7L-14-2 0 1 14-2 7-12H11Z"/><path fill="#478457" d="M0-32-11-12H-7L-14-2 0-6Z"/></g>
 <g id="nc-tree"><path fill="#5b452c" d="M-2 2h4v-21h-4Z"/><path fill="#a24d29" d="M-14-10-12-24-3-31 6-30 13-21 11-11 0-5Z"/><path fill="#ffb940" d="M-13-15-12-24-3-31 5-26 4-16-5-11Z"/></g>
 <g id="nc-tower"><path fill="#b9ac92" d="M-10 0v-32h20V0"/><path fill="#786f72" d="M0 0v-32h10V0"/><path fill="#9c3531" d="M-15-31 0-52 15-31Z"/><path fill="#ffc066" d="M-4-24h6v10h-6Z"/></g>
 <g id="nc-sail" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round">
 <path fill="#ac6936" d="M-19-3 21-4 12 4H-12Z"/><path d="M1-4v-30h13l-2 3 2 3H1" fill="currentColor"/>
 <path fill="currentColor" d="M-1-26-16-7H-1ZM4-22 16-7H4Z"/>
 </g></defs>`;

function marks(kind: string, placements: number[][]) {
  return placements
    .map(([x, y, k]) => `<use href="#nc-${kind}" transform="translate(${x} ${y}) scale(${k})"/>`)
    .join('');
}
function volcano(x: number, y: number, k: number) {
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <path d="M-46 1-27-15-11-49 10-49 29-17 49 2 15 5-2 10Z" fill="#3c3544"/>
    <path d="M-46 1-27-15-11-49-2-36-14-9-17-14Z" fill="#905052"/>
    <path fill="#ff772f" d="M-20-32-11-49 10-49 29-17 14-30 20-7 4-37-4-29-4-41Z"/>
    <ellipse cy="-49" rx="11" ry="3" fill="#ffdf70"/>
    <path stroke="#ffca5c" stroke-width="3" d="M-5-56-8-64M5-59l4-7M1-55v-5"/></g>`;
}
const illustrations: Record<Destination, string> = {
  front1:
    marks('mt', [
      [112, 131, 0.78],
      [142, 129, 1.04],
      [171, 131, 0.63],
    ]) +
    marks('tree', [
      [75, 155, 1.25],
      [104, 165, 0.85],
      [188, 145, 1.1],
      [217, 169, 1.28],
      [146, 171, 1.45],
      [118, 182, 0.82],
    ]) +
    marks('pine', [
      [88, 179, 1.05],
      [122, 150, 0.7],
      [171, 171, 0.86],
      [193, 184, 0.91],
      [227, 142, 0.76],
    ]),
  front2:
    `<path stroke="#ffb053" stroke-width="3" d="M722 369 709 397 670 410M799 389l46 14 29-15" fill="none"/>` +
    volcano(732, 393, 0.84) +
    volcano(816, 383, 0.72) +
    volcano(775, 408, 1.1),
  front3: marks('mt', [
    [710, 118, 1.02],
    [750, 111, 1.28],
    [809, 132, 1.45],
    [778, 139, 1.02],
    [712, 146, 0.79],
    [740, 134, 0.8],
  ]),
  front4:
    marks('mt', [
      [75, 357, 0.55],
      [77, 465, 0.87],
      [178, 454, 1.1],
      [203, 459, 0.65],
    ]) +
    `<g transform="translate(137 363)"><path fill="#536679" stroke="#baced5" stroke-width="2" d="M-37 0a16 16 0 0 1 17-17 20 21 0 0 1 40-3 16 17 0 0 1 17 20Z"/><path d="M-4-8-18 17H-3L-9 37 17 9H3L15-8Z" fill="#ffdc72"/></g>`,
  arden:
    marks('mt', [
      [555, 578, 1.14],
      [584, 575, 0.72],
    ]) +
    marks('pine', [
      [365, 598, 1],
      [336, 609, 1.08],
      [351, 617, 0.82],
      [539, 624, 0.8],
      [572, 620, 1.1],
    ]) +
    `<g transform="translate(395 535)"><path d="M-7 0-4-27H5L9 0" fill="#f3d9ab"/><path fill="#873934" d="M-6-17H6L7-9H-6Z M-10-37 0-45 10-37Z"/><path fill="#ffd579" d="M-5-37H5V-27H-5Z"/></g>`,
  castle:
    marks('mt', [
      [395, 244, 0.9],
      [527, 235, 1.1],
      [552, 245, 0.75],
    ]) +
    marks('pine', [
      [371, 271, 0.84],
      [392, 266, 1.17],
      [533, 268, 0.93],
      [559, 271, 0.76],
    ]) +
    `<g transform="translate(460 267)">
    <path fill="#c0ac8d" d="M-40 0v-34h18v-29h44v29h18V0Z"/>
    <path d="M0-66v-33l26 7-26 7" fill="#d34737" stroke="#602d2f" stroke-width="2"/>
    <path fill="#93403b" d="M-24-60 0-81 24-60Z"/>
    <path fill="#46323c" d="M-10 0v-12a10 10 0 1 1 20 0V0Z"/><path fill="#fbe39f" d="M-4-52H4V-37H-4Z"/>
    ${marks('tower', [
      [-35, 0, 1.12],
      [35, 0, 1.12],
    ])}
    </g>`,
  dragon: volcano(430, 80, 0.72) + volcano(475, 77, 0.9),
};

const compass = `<g transform="translate(825 588)" stroke="#d3c591" opacity=".94">
 <circle r="42" stroke-dasharray="1 3" stroke-width="5" fill="none"/><circle r="31" fill="#123548"/>
 ${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45}) scale(${i % 2 ? 0.54 : 1})"><path d="M-8 0 0-51 8 0Z" fill="#eddaa1"/><path d="M0 0V-51L8 0Z" fill="#173c4b"/></g>`).join('')}
 <circle r="8" fill="#155462" stroke-width="3"/><text y="-57" fill="#ffdf9a" stroke="none" font-size="17">С</text></g>`;

function course(d: string, color: string, duration: number) {
  const end = d.slice(d.lastIndexOf(' ') + 1);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return `<path d="${d}" stroke="${ink}" stroke-width="5" fill="none" opacity=".6"/>
  <path class="nc-current" d="${d}" stroke="${color}" stroke-width="3.5" stroke-linecap="round" fill="none" stroke-dasharray="3 9"/>
  <g color="${color}" ${reduce ? `transform="translate(${end})"` : ''}>${reduce ? '' : `<animateMotion path="${d}" dur="${duration}s" fill="freeze"/>`}
    <use href="#nc-sail"/></g>`;
}

function geography(n?: North) {
  const here = n?.zone;
  const volcanoOpen = n && seals(n) === 4;
  const shapes = (Object.keys(islands) as Destination[])
    .map((id) => {
      const { x, y, name, rim, low, land, coast } = islands[id];
      const current = here === id;
      const locked = id === 'dragon' && !volcanoOpen;
      const done = n && wonNorth(n, id === 'dragon' ? id : id + '_5');
      const label = !n && id === 'dragon' ? 'Земли за туманом' : name;
      return `<g ${n && !locked && !(done && id === 'dragon') ? 'data-passage="' + id + '"' : ''} class="nc-island ${locked ? 'nc-fog' : ''} ${current ? 'nc-here' : ''}">
      <path d="${coast}" fill="#296277" stroke="#7ab6ac" stroke-width="15" opacity=".18" stroke-linejoin="round"/>
      <path d="${coast}" fill="${low}" stroke="#0f303b" stroke-width="4" transform="translate(0 7)" stroke-linejoin="round"/>
      <path class="nc-shore" d="${coast}" fill="${land}" stroke="${rim}" stroke-width="3" stroke-linejoin="round"/>
      <path d="${coast}" transform="translate(${x * 0.12} ${(y - 33) * 0.12}) scale(.88)" fill="${low}" opacity=".28"/>
      ${illustrations[id]}
      <text x="${x}" y="${y}" class="nc-label">${label}</text>
      ${current ? `<text class="nc-mark" x="${x}" y="${y + 23}">Вы здесь</text>` : ''}
      ${done ? `<g transform="translate(${x} ${y - 76})"><circle r="16" stroke="#8befc5" fill="#143e48" stroke-width="2"/><path d="M-8 0-3 6 8-7" stroke-width="4" stroke="#8befc5" fill="none"/></g>` : ''}
    </g>`;
    })
    .join('');
  const route = n
    ? ''
    : course('M414,484 C300,417 349,382 409,357', '#ff956e', 2.45) +
      course('M476,490 C513,448 445,417 508,373', '#91ffe3', 4.2);
  return `<svg class="nc-map" role="img" aria-label="Арден к югу от Крома, за Стылым морем" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 930 680" text-anchor="middle" font-family="Georgia,serif">
  ${defs}<rect width="930" height="680" fill="url(#nc-water)"/><rect width="930" height="680" fill="url(#nc-grid)"/><rect width="930" height="680" fill="url(#nc-wave)"/>
  <path d="M-30 8 925 617M130 690 833 2M0 476 918 150M40 1 890 680M832 681 822 0" opacity=".16" fill="none" stroke="#ffe0a2"/>
  ${shapes}
  <text x="572" y="472" class="nc-ocean" transform="rotate(-12 572 472)">Стылое море</text>
  ${compass}${route}
  <rect x="7" y="7" width="916" height="666" stroke="#f4d18e" opacity=".45" fill="none" pointer-events="none"/>
 </svg>`;
}

function show(markup: string, onPick: (element: HTMLElement) => string | undefined) {
  const dialog = document.createElement('dialog');
  dialog.className = 'north-chart';
  dialog.setAttribute('aria-labelledby', 'nc-heading');
  dialog.innerHTML = markup;
  document.body.append(dialog);
  return new Promise<string | undefined>((resolve) => {
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue || undefined);
    };
    dialog.onclick = (e) => {
      const element = (e.target as Element).closest<HTMLElement>('[data-passage],button');
      if (!element) return;
      const result = onPick(element);
      if (result !== undefined) dialog.close(result);
    };
    dialog.showModal();
  });
}

export async function seaChart(): Promise<void> {
  await show(
    `${geography()}<section class="nc-crossing">
    <small>Чёрный маяк · Северный берег</small>
    <h2 id="nc-heading">Через Стылое море</h2>
    <p>Вейр высадил войска в бухте Крома. Пока его полки идут к замку, мы пройдём через отмели и догоним их на тракте.</p>
    <div class="nc-key"><span>Флот Вейра</span><span>Корабль Яна</span></div>
    <button autofocus class="nc-gold" data-sea-continue>Высадиться на берег <span aria-hidden="true">→</span></button>
  </section>`,
    () => 'continue',
  );
}

export async function worldChart(n: North): Promise<Zone | 'arden' | undefined> {
  const count = seals(n);
  const dead = wonNorth(n, 'dragon');
  const locations: Destination[] = ['castle', 'front1', 'front2', 'front3', 'front4', 'dragon', 'arden'];
  const destinations = locations
    .map((id) => {
      const front = id === 'arden' ? undefined : fronts[regionNumber(id) - 1];
      const locked = id === 'dragon' && (count < 4 || dead);
      const current = n.zone === id;
      const done = front && wonNorth(n, id + '_5');
      const won = front ? [1, 2, 3, 4].filter((i) => wonNorth(n, id + '_' + i)).length : 0;
      const status = current
        ? 'Вы здесь'
        : front
          ? done
            ? 'Печать восстановлена'
            : won === 4
              ? front.boss + ' ждёт боя'
              : 'Отряды · ' + won + ' из 4'
          : id === 'dragon'
            ? dead
              ? 'Аркат повержен'
              : count < 4
                ? 'Собери четыре печати'
                : 'Последний бой'
            : id === 'castle'
              ? 'Замок и мастерская'
              : 'Вернуться за море';
      const color = front ? parts[front.seal][2] : islands[id].rim;
      return `<button data-zone="${id}" style="--region:${color}" ${locked ? 'disabled' : ''} ${current ? 'aria-current="location"' : ''}>
        <i></i><span>${islands[id].name}<small>${status}</small></span>
        ${done || (dead && id === 'dragon') ? '<b>✓</b>' : locked ? '<b>' + count + '/4</b>' : '<b>›</b>'}
      </button>`;
    })
    .join('');
  const chosen = await show(
    `${geography(n)}
  <section class="nc-routes">
    <button class="nc-close" data-chart-close aria-label="Закрыть карту">×</button>
    <small>Восстановлено печатей · ${count} из 4</small>
    <h2 id="nc-heading">Карта мира</h2>
    <nav>${destinations}</nav>
  </section>`,
    (el) => {
      if (el.hasAttribute('data-chart-close')) return '';
      const id = el.dataset.zone || el.dataset.passage;
      if (id === 'dragon' && (count !== 4 || dead)) return;
      if (!id || id === n.zone) return '';
      return id;
    },
  );
  return chosen as Destination | undefined;
}
