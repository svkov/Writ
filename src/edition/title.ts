import { getTitleMenuActions, type TitleAction } from '../core/titleFlow';
import { getBattleHotkeyHintCopy } from '../core/hotkeys';

const symbols = {
  new: 'M12 2l2 5v9h-4V7zM6 14l2 2h8l2-2m-6 2v6m-2-1h4',
  continue: 'M3 19V5l6-2 6 2 6-2v14l-6 2-6-2zM9 3v14m6-12v14M5 8l2 3m-2 0 2-3',
  sandbox: 'M3 3l4 1 11 11-3 3L4 7zM13 20l7-7m0 7-3-3M21 3l-4 1-4 4 3 3 4-4zM4 13l7 7m-7 0 5-5',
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

export function showMenu(saved: boolean): Promise<TitleAction> {
  const root = document.createElement('main');
  root.className = 'writ-title';
  root.dataset.titleScreen = 'true';
  root.innerHTML = `
    <div class="writ-brand">
      ${crest}
      <h1 data-title-logo>WRIT</h1>
      <div class="writ-kicker">Тактическая RPG</div>
      <nav aria-label="Главное меню"></nav>
    </div>
    <button class="full" aria-label="Полноэкранный режим" title="Полноэкранный режим">${symbol('fullscreen')}</button>
    <footer><span>WRIT</span> &nbsp; / &nbsp; 3D &nbsp; · &nbsp; v${__APP_VERSION__}</footer>
    <dialog><button class="close" aria-label="Закрыть">${symbol('close')}</button><article></article></dialog>`;
  const dialog = root.querySelector('dialog')!;
  const article = root.querySelector('article')!;
  const nav = root.querySelector('nav')!;
  root.querySelector<HTMLButtonElement>('.close')!.onclick = () => dialog.close();
  const full = root.querySelector<HTMLButtonElement>('.full')!;
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  function row(id: TitleAction | 'guide', label: string, primary = false) {
    const button = document.createElement('button');
    if (id !== 'guide') button.dataset.titleAction = id;
    button.className = primary ? 'gold' : '';
    button.innerHTML = symbol(id) + '<span>' + label + '</span>' + symbol('next');
    nav.appendChild(button);
    return button;
  }
  return new Promise((resolve) => {
    function choose(action: TitleAction) {
      root.remove();
      resolve(action);
    }
    for (const action of getTitleMenuActions(saved)) {
      row(action.id, action.label, action.primary).onclick = () => {
        if (action.id !== 'new' || !saved) return choose(action.id);
        article.innerHTML = `<h2>Начать заново?</h2>
          <p>Ты потеряешь прогресс 3D-кампании, героев, предметы и приказы. Отменить это нельзя.</p>
          <button class="gold">Начать новую игру</button><button>Отмена</button>`;
        article.querySelector('button')!.onclick = () => choose('new');
        article.querySelectorAll('button')[1].onclick = () => dialog.close();
        dialog.showModal();
      };
    }
    row('guide', 'Как играть').onclick = () => {
      article.innerHTML = `<h2>Командование отрядом</h2>
        <p><b>Кампания</b> · Выбери бой на карте. На подготовке нажми на врага, чтобы узнать его тактику. Состав меняется во вкладке «Отряд».</p>
        <p><b>Первый приказ</b> · Сделай первый выстрел за Лиру и нажми «Записать приказ». Дальше задай героям цели и условия во вкладке «Скрипт».</p>
        <p><b>Свободный бой</b> · Испытай отряд без наград и продвижения по карте.</p>
        <div>${getBattleHotkeyHintCopy()
          .split(' | ')
          .map((s) => '<span>' + s + '</span>')
          .join('')}</div>`;
      dialog.showModal();
    };
    document.body.appendChild(root);
  });
}
