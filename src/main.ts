import { Application } from 'pixi.js';
import { ecs } from './core/ecs';
import { ActiveSkillsComponent } from './core/components';
import { battleSystem } from './core/battleSystem';
import { RenderSystem } from './render/renderSystem';
import { uiManager } from './ui/uiManager';
import { inputSystem } from './core/inputSystem';
import { levelManager } from './core/levelManager';
import { nodeEditor } from './ui/nodeEditor';

const app = new Application();

let renderSystem: RenderSystem;
let heroId: string | null = null;

async function init() {
  await app.init({
    resizeTo: window,
    backgroundColor: 0x222222,
    antialias: true
  });

  const gameContainer = document.getElementById('game-container');
  if (gameContainer) {
    gameContainer.appendChild(app.canvas);
  }

  renderSystem = new RenderSystem(app);

  // Настраиваем ввод (один раз — слушатели не пересоздаются между уровнями)
  inputSystem.init(app.canvas, '');

  // Инициализируем нодовый редактор
  nodeEditor.init();

  // Инициализируем менеджер уровней
  levelManager.init({
    onBeforeLoad: () => {
      renderSystem.reset();
      uiManager.resetAllCooldowns();
      battleSystem.reset();
    },
    onHeroCreated: (id) => {
      heroId = id;
    },
  });

  // Игровой цикл
  app.ticker.add((ticker) => {
    if (uiManager.timeScale === 0 || levelManager.battleEnded) return;

    const deltaTime = (ticker.deltaMS / 1000) * uiManager.timeScale;
    const currentTime = performance.now() / 1000;

    battleSystem.update(deltaTime, currentTime);
    renderSystem.update(deltaTime);
    updateSkillUI();
    nodeEditor.update();
  });

  // Стартуем с уровня 1
  levelManager.loadLevel(1);

  console.log('💡 Tab / клик — цель | 1 — Точный выстрел | 2 — Залп');
}

function updateSkillUI() {
  if (!heroId) return;
  const heroEntity = ecs.getEntity(heroId);
  if (!heroEntity) return;

  const activeSkills = ecs.getComponent<ActiveSkillsComponent>(heroEntity, 'activeSkills');
  if (!activeSkills) return;

  activeSkills.skills.forEach((skill, i) => {
    uiManager.updateSkillCooldown(`active_skill_${i + 1}`, skill.currentCd, skill.cooldown);
  });
}

init().catch(console.error);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    app.ticker.stop();
  } else {
    app.ticker.start();
  }
});
