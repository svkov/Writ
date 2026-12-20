import { isTextEntryTarget } from '../core/inputSystem';
import { playerSettings } from '../core/playerSettings';
import { sound } from './sound';
import './sound.css';

export function installSoundControls() {
  const button = document.createElement('button');
  button.className = 'writ-audio';
  button.title = 'Настройки звука · M';
  button.setAttribute('aria-label', 'Настройки звука');
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>
    <path class="waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5a10 10 0 0 1 0 14"/>
    <path class="silent" d="m16 9 6 6m-6 0 6-6"/></svg>`;
  const panel = document.createElement('section');
  panel.className = 'writ-mixer';
  panel.popover = 'auto';
  panel.id = 'writ-volume';
  panel.setAttribute('aria-label', 'Микшер');
  panel.innerHTML = `<header>Звук <button type="button" aria-label="Закрыть звук" popovertarget="writ-volume" popovertargetaction="hide">×</button></header>
    <label>Музыка<output></output><input aria-label="Музыка" type="range" min="0" max="100" step="1"></label>
    <label>Эффекты<output></output><input aria-label="Эффекты" type="range" min="0" max="100" step="1"></label>
    <label>Голоса<output></output><input aria-label="Голоса" type="range" min="0" max="100" step="1"></label>
    <button class="mute" type="button"></button>`;
  button.popoverTargetElement = panel;
  document.body.append(button, panel);
  const mute = panel.querySelector<HTMLButtonElement>('.mute')!;
  const sliders = [...panel.querySelectorAll('input')];
  const channels = ['music', 'effects', 'voice'] as const;

  function refresh() {
    const prefs = playerSettings.getAudio();
    button.dataset.muted = String(prefs.muted);
    mute.textContent = prefs.muted ? 'Включить звук · M' : 'Выключить звук · M';
    sliders.forEach((range, i) => {
      range.value = String(prefs[channels[i]]);
      range.previousElementSibling!.textContent = range.value + '%';
    });
    sound.volume();
  }
  mute.onclick = () => {
    const prefs = playerSettings.getAudio();
    playerSettings.setAudio({ ...prefs, muted: !prefs.muted });
    refresh();
  };
  sliders.forEach((range, i) => {
    range.oninput = () => {
      playerSettings.setAudio({
        ...playerSettings.getAudio(),
        [channels[i]]: range.valueAsNumber,
        muted: false,
      });
      refresh();
    };
    if (channels[i] === 'effects') range.onchange = () => sound.cue('learn');
  });
  const unlock = () => {
    try {
      sound.unlock();
    } catch {
      button.hidden = true;
    }
  };
  document.addEventListener('pointerdown', unlock, true);
  window.addEventListener(
    'keydown',
    (event) => {
      unlock();
      if (event.code === 'Escape' && panel.matches(':popover-open')) {
        panel.hidePopover();
        event.stopImmediatePropagation();
        return;
      }
      if (
        event.code === 'KeyM' &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTextEntryTarget(event.target)
      ) {
        event.preventDefault();
        mute.click();
      }
    },
    true,
  );
  document.addEventListener(
    'click',
    (event) => {
      const item = event.target instanceof Element && event.target.closest('button,[role=button]');
      if (!item || item.closest('.writ-mixer') || item.matches(':disabled')) return;
      if (item.matches('.writ-gear [data-item-card]:enabled,.writ-gear [data-equipped-slot]:enabled'))
        sound.cue('equip');
      else if (item.matches('[data-skill-learn],[data-branch-ascension-buy]')) sound.cue('learn');
      else sound.cue('click', 0.19);
    },
    true,
  );
  refresh();
}
