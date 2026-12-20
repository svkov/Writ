import { roster } from '../core/roster';
import { sound } from './sound';
import { installSoundControls } from './soundControls';
import { installDaylight, resetDaylight } from './daylight';
import { WebGLRenderer } from 'three';
import type { UIScreenId } from '../ui/uiManager';
import { navigation, confirmBattle, acceptsBattleKeys } from './navigation';
import { Arena } from './arena';
import { Camp } from './camp';
import { playArrival } from './arrival';
import { feedbackIcon, showMenu } from './title';
import { createAtlas } from './atlas';
import { createBattleHud } from './battleHud';
import { installHud } from './hud';
import { planPanel } from './planPanel';
import { createQuickEditor } from './quickEditor';
import { quickLesson } from './quickLesson';
import '@fontsource-variable/manrope';
import '@fontsource/cinzel/600.css';
import './stage.css';

export function createStage() {
  installDaylight();
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  const view = renderer.domElement;
  view.className = 'writ-view';
  view.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  const resize = () => renderer.setSize(window.innerWidth, window.innerHeight, false);
  resize();
  window.addEventListener('resize', resize);
  document.body.appendChild(view);
  const arena = new Arena(renderer);
  const hud = createBattleHud();
  let camp: Camp | undefined;
  let frame = 0;
  let telling = false;
  let current: UIScreenId = 'boot';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function drawCamp(ms: number) {
    if (!camp) return;
    if (!telling) camp.draw(renderer, reduced.matches ? 0 : ms * 0.001);
    frame = requestAnimationFrame(drawCamp);
  }
  function setScreen(screen: UIScreenId) {
    document.body.classList.toggle('workshop-news', roster.hasWorkshopNews());
    if (screen === current) return;
    if (current === 'battle') hud.end();
    document.body.dataset.scene = screen;
    sound.scene(screen === 'battle' ? 'battle' : 'camp');
    if (screen === 'title') {
      camp = new Camp();
      drawCamp(performance.now());
    } else if (camp) {
      cancelAnimationFrame(frame);
      camp.destroy();
      camp = undefined;
    }
    if (screen === 'workshop') renderer.clear();
    if (screen === 'world_map') arena.reset();
    if (!(screen === 'battle' && current === 'preparation') && !reduced.matches)
      view.animate([{ opacity: 0.36 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    current = screen;
  }
  installHud();
  installSoundControls();
  navigation();
  const { quickEditor, clearHistory, rememberOrder } = createQuickEditor();
  document.title = 'WRIT · 3D';
  return {
    arena,
    hud,
    async arrival(id: string) {
      if (telling) return;
      telling = true;
      try {
        await playArrival(renderer, id, reduced.matches);
      } finally {
        telling = false;
      }
    },
    playResult: (won: boolean) => sound.result(won),
    setScreen,
    planPanel,
    quickEditor,
    clearHistory() {
      clearHistory();
      resetDaylight();
    },
    rememberOrder,
    quickLesson,
    confirmBattle,
    acceptsBattleKeys,
    title: (saved: boolean) => {
      feedbackIcon();
      return showMenu(saved, camp!);
    },
    map: createAtlas(renderer),
    north: async () => (await import('./northAdventure')).northAdventure(renderer),
  };
}
