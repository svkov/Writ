import { zoneName } from '../core/northSites';
import { speak, silence } from './voice';
import { roster } from '../core/roster';
import { campaignGoal, resumeJourney } from '../core/journey';
import { worldMap } from '../core/worldMap';
import { conversation } from '../content/campTalk';
import type { Camp } from './camp';
import './campMenu.css';
import { getBattleHotkeyHintCopy } from '../core/hotkeys';

const symbols = {
  new: 'M12 2l2 5v9h-4V7zM6 14l2 2h8l2-2m-6 2v6m-2-1h4',
  continue: 'M3 19V5l6-2 6 2 6-2v14l-6 2-6-2zM9 3v14m6-12v14M5 8l2 3m-2 0 2-3',
  workshop: 'M3 6h13l5 4-5 2H9l-2 5h5l3 3H3l3-4v-4L3 9zM3 6V3h10v3',
  merchant:
    'M3 10v10h18V10M8 20v-6h5v6M4 4h16l2 5c0 3-4 4-5 1-1 3-4 3-5 0-1 3-4 3-5 0-1 3-5 2-5-1zM8 4 7 9m5-5v5m4-5 1 5',
  talk: 'M3 4h18v13H11l-6 4v-4H3zM7 10h.3m4.5 0h.3m4.5 0h.3',
  coin: 'M12 2l8 9-8 11-8-11zM4 11h16M12 2l-3 9 3 11 3-11z',
  guide:
    'M12 6C8 3 6 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4 0-6-1-10 2v14M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  fullscreen: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  close: 'M5 5l14 14m-14 0L19 5',
  next: 'm9 6 6 6-6 6',
  feedback: 'M2 5h20v14H2zm1 1 9 7 9-7',
};
function symbol(key: keyof typeof symbols) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${symbols[key]}"/></svg>`;
}

const crest = `<svg class="crest" viewBox="0 0 260 78" fill="currentColor" aria-hidden="true">
  <g id="wing">
    <path d="M119 34 85 19 43 23 84 26 113 40zm-8 9L86 31 63 30l24 7 14 9zm-9 5-22-8 16 11zM92 54l22-8-6 6-14 4z"/>
    <path opacity=".6" d="M24 23 84 14l18 7-18-4zm-2 1-6-2-8 2 8 2zM106 14l4 1 1 5 2-5 4-1-4-1-2-5-1 5z"/>
  </g><use href="#wing" transform="translate(260 0) scale(-1 1)"/>
  <path d="M130 0l6 17-3 21h-6l-3-21zM109 31l21 11 21-11-3 7-15 9-3 26-3-26-15-9z"/>
  <path d="M130 8v27l-3-18z" fill="#79502f"/>
  <path d="m130 11 17 20-17 26-17-26z" fill="none" stroke="currentColor" stroke-width="1.7"/>
</svg>`;

export function feedbackIcon() {
  const button = document.querySelector<HTMLButtonElement>('[data-feedback-button]');
  if (!button || button.querySelector('svg')) return;
  button.title = button.textContent!.replace('✉', '').trim();
  button.setAttribute('aria-label', button.title);
  button.innerHTML = symbol('feedback');
}

type Destination = 'new' | 'continue' | { section: 'characters' | 'merchant' | 'equipment'; hero?: string };

export function showMenu(saved: boolean, camp: Camp): Promise<Destination> {
  const root = document.createElement('main');
  root.className = 'writ-title';
  root.dataset.titleScreen = 'true';
  const won = (id: string) => worldMap.getState(id) === 'completed';
  const next = campaignGoal(won, resumeJourney(worldMap.getJourney(),won).scenes.includes('king'));
  const chapter = won('s12') ? 4 : won('s8') ? 3 : won('boss1') ? 2 : 1;
  const north = worldMap.north;
  const route = next === 'king' ? 'Найти лагерь Радана'
    : next ? worldMap.getNodeById(next)?.name ?? ''
    : north.active ? zoneName(north.zone)
    : north.wins.includes('veir') ? 'Вернуться в Кром'
    : north.flags.includes('sailed') ? 'Продолжить погоню' : 'Вейр ушёл на север';
  const play = saved ? 'continue' : 'new';
  root.innerHTML = `
    <header>
      <div class="camp-brand">${crest}<h1 data-title-logo>WRIT</h1></div>
      <div class="camp-tools">
        <span class="camp-balance" title="Эссенция">${symbol('coin')}${roster.getEssence()}</span>
        ${saved ? '<button data-title-action="new">Новая игра</button>' : ''}
        <button data-help aria-label="Как играть">${symbol('guide')}<span>Как играть</span></button>
        <button data-full aria-label="Полноэкранный режим" title="Полноэкранный режим">${symbol('fullscreen')}</button>
      </div>
    </header>
    <div class="camp-people"></div>
    <nav aria-label="Лагерь">
      <button data-camp-action="workshop">${symbol('workshop')}Мастерская</button>
      <button data-title-action="${play}" class="gold">${symbol(play)}
        <span>${saved ? 'Продолжить путь' : 'Новая игра'}<small></small></span>${symbol('next')}
      </button>
      <button data-camp-action="merchant">${symbol('merchant')}Торговец</button>
    </nav>
    <dialog aria-labelledby="camp-heading"><button class="close" aria-label="Закрыть">${symbol('close')}</button><article></article></dialog>`;
  const button = (selector: string) => root.querySelector<HTMLButtonElement>(selector)!;
  root.querySelector('nav small')!.textContent = saved ? route : 'Начать поход';
  const dialog = root.querySelector('dialog')!;
  const article = root.querySelector('article')!;
  button('.close').onclick = () => dialog.close();
  dialog.onclose = () => {
    silence();
    root.classList.remove('in-talk');
    dialog.classList.remove('camp-conversation');
    camp.focus('');
  };
  const full = button('[data-full]');
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  button('[data-help]').onclick = () => {
    article.innerHTML = `<h2 id="camp-heading">Как играть</h2>
      <p>Нажми на бойца у костра, чтобы поговорить. В мастерской можно сменить снаряжение и отдать приказы, у торговца — купить и продать вещи. За новыми миньонами отправляйся к механику Левону на Зелёном тракте.</p>
      <p>Веди Яна по Ардену мышью, касанием или клавишами WASD. Дозор бросится в погоню, если подойти близко. Можешь убежать или принять бой.</p>
      <p>Ян не сражается. Он отдаёт приказы миньонам. Сделай первый выстрел за Лиру и нажми «Записать приказ».</p>
      <p>В испытаниях и четвёртой главе выводи героев из красных кругов. Клавиша F прерывает ближайший удар.</p>
      <div class="camp-keys">${getBattleHotkeyHintCopy()
        .split(' | ')
        .map((s) => '<span>' + s + '</span>')
        .join('')}</div>`;
    dialog.showModal();
  };
  return new Promise((resolve) => {
    function choose(action: Destination) {
      silence();
      camp.bind();
      root.remove();
      resolve(action);
    }
    button('nav .gold').onclick = () => choose(play);
    button('[data-camp-action=workshop]').onclick = () => choose({ section: 'characters' });
    button('[data-camp-action=merchant]').onclick = () => choose({ section: 'merchant' });
    if (saved)
      button('[data-title-action=new]').onclick = () => {
        article.innerHTML = `<h2 id="camp-heading">Начать заново?</h2>
        <p>Ты потеряешь прогресс 3D-кампании, героев, предметы и приказы. Отменить это нельзя.</p>
        <button class="gold">Начать новую игру</button><button autofocus>Отмена</button>`;
        button('article .gold').onclick = () => choose('new');
        button('article [autofocus]').onclick = () => dialog.close();
        dialog.showModal();
      };
    for (const id of [...roster.getUnlocked().map((s) => s.id), 'merchant']) {
      const shop = id === 'merchant';
      const talk = conversation(id, chapter);
      if (!talk) continue;
      const name = shop ? 'Мирон' : roster.getDef(id)!.name;
      const label = document.createElement('button');
      label.dataset.campPerson = id;
      label.setAttribute('aria-label', 'Поговорить · ' + name);
      label.innerHTML = symbol('talk') + name;
      root.querySelector('.camp-people')!.append(label);
      label.onclick = () => {
        camp.focus(id);
        root.classList.add('in-talk');
        dialog.classList.add('camp-conversation');
        article.innerHTML = `<small>${talk.role}</small><h2 id="camp-heading">${name}</h2>
          <p aria-live="polite"></p><div class="camp-topics"></div>
          <button class="gold" data-camp-open>${symbol(shop ? 'merchant' : 'workshop')} ${shop ? 'Посмотреть товары' : 'Снаряжение'}</button>
          <button data-camp-leave>К костру</button>`;
        const line = article.querySelector('p')!;
        line.textContent = talk.greeting;
        speak(id, talk.greeting);
        for (const [question, answer] of talk.topics) {
          const topic = document.createElement('button');
          topic.innerHTML = symbol('next') + question;
          topic.onclick = () => {
            line.textContent = answer;
            speak(id, answer);
            for (const option of article.querySelectorAll('.camp-topics button'))
              option.setAttribute('aria-pressed', String(option === topic));
          };
          article.querySelector('.camp-topics')!.append(topic);
        }
        button('[data-camp-leave]').onclick = () => dialog.close();
        button('[data-camp-open]').onclick = () =>
          choose(shop ? { section: 'merchant' } : { section: 'equipment', hero: id });
        dialog.showModal();
      };
    }
    document.body.appendChild(root);
    camp.bind(root);
  });
}
