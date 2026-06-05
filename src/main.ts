import { Application } from 'pixi.js';
import { ecs } from './core/ecs';
import {
  TransformComponent,
  StatsComponent,
  HealthComponent,
  CooldownComponent,
  TargetComponent,
  NameComponent,
  SkillComponent,
  FactionComponent,
  ActiveSkillsComponent
} from './core/components';
import { battleSystem } from './core/battleSystem';
import { RenderSystem } from './render/renderSystem';
import { uiManager } from './ui/uiManager';
import { inputSystem } from './core/inputSystem';

// Инициализация приложения Pixi
const app = new Application();

let renderSystem: RenderSystem;
let lastTime = 0;
let heroId: string | null = null;

async function init() {
  await app.init({
    resizeTo: window,
    backgroundColor: 0x222222,
    antialias: true
  });

  // Монтируем Canvas внутрь контейнера игры, а не в app
  const gameContainer = document.getElementById('game-container');
  if (gameContainer) {
    gameContainer.appendChild(app.canvas);
  }

  // Инициализация систем
  renderSystem = new RenderSystem(app);

  // --- Создание сущностей (баланс по md/balance.md) ---

  // Герой: Стрелок (HP 200, ATK 12, DEF 8, КД 1.2с)
  const hero = ecs.createEntity();
  ecs.addComponent<TransformComponent>(hero, 'transform', { x: 100, y: 300, width: 50, height: 50, color: 0x3498db });
  ecs.addComponent<StatsComponent>(hero, 'stats', { atk: 12, def: 8, attackCooldown: 1.2 });
  ecs.addComponent<HealthComponent>(hero, 'health', { current: 200, max: 200 });
  ecs.addComponent<CooldownComponent>(hero, 'cooldown', { current: 0, max: 1.2 });
  ecs.addComponent<NameComponent>(hero, 'name', { name: 'Стрелок' });
  ecs.addComponent<FactionComponent>(hero, 'faction', { side: 'player' });
  ecs.addComponent<ActiveSkillsComponent>(hero, 'activeSkills', {
    skills: [
      { id: 'precise_shot', name: 'Точный выстрел', cooldown: 8, currentCd: 0 },
      { id: 'volley', name: 'Залп', cooldown: 12, currentCd: 0 },
    ]
  });
  heroId = hero.id;

  // Враг 1: Громила (HP 120, ATK 14, DEF 6, КД 1.5с)
  const enemy1 = ecs.createEntity();
  ecs.addComponent<TransformComponent>(enemy1, 'transform', { x: 450, y: 200, width: 60, height: 60, color: 0xe74c3c });
  ecs.addComponent<StatsComponent>(enemy1, 'stats', { atk: 14, def: 6, attackCooldown: 1.5 });
  ecs.addComponent<HealthComponent>(enemy1, 'health', { current: 120, max: 120 });
  ecs.addComponent<CooldownComponent>(enemy1, 'cooldown', { current: 0, max: 1.5 });
  ecs.addComponent<NameComponent>(enemy1, 'name', { name: 'Громила' });
  ecs.addComponent<FactionComponent>(enemy1, 'faction', { side: 'enemy' });

  // Враг 2: Громила 2 (HP 120, ATK 14, DEF 6, КД 1.5с)
  const enemy2 = ecs.createEntity();
  ecs.addComponent<TransformComponent>(enemy2, 'transform', { x: 550, y: 200, width: 60, height: 60, color: 0xc0392b });
  ecs.addComponent<StatsComponent>(enemy2, 'stats', { atk: 14, def: 6, attackCooldown: 1.5 });
  ecs.addComponent<HealthComponent>(enemy2, 'health', { current: 120, max: 120 });
  ecs.addComponent<CooldownComponent>(enemy2, 'cooldown', { current: 0, max: 1.5 });
  ecs.addComponent<NameComponent>(enemy2, 'name', { name: 'Громила 2' });
  ecs.addComponent<FactionComponent>(enemy2, 'faction', { side: 'enemy' });

  // Враг 3: Лекарь (HP 80, ATK 5, DEF 3, КД 2.0с, лечит 20% MaxHP каждые 4с)
  const healer = ecs.createEntity();
  ecs.addComponent<TransformComponent>(healer, 'transform', { x: 500, y: 350, width: 50, height: 50, color: 0x9b59b6 });
  ecs.addComponent<StatsComponent>(healer, 'stats', { atk: 5, def: 3, attackCooldown: 2.0 });
  ecs.addComponent<HealthComponent>(healer, 'health', { current: 80, max: 80 });
  ecs.addComponent<CooldownComponent>(healer, 'cooldown', { current: 0, max: 2.0 });
  ecs.addComponent<NameComponent>(healer, 'name', { name: 'Лекарь' });
  ecs.addComponent<FactionComponent>(healer, 'faction', { side: 'enemy' });
  ecs.addComponent<SkillComponent>(healer, 'skill', {
    id: 'heal_ally',
    type: 'heal',
    value: 0.20, // 20% от макс. HP цели
    cooldown: 4.0,
    currentCd: 0,
    targetType: 'lowest_hp_ally'
  });

  // Назначаем цели: герой целится в Лекаря (приоритет), враги — в героя
  ecs.addComponent<TargetComponent>(hero, 'target', { targetId: healer.id });
  ecs.addComponent<TargetComponent>(enemy1, 'target', { targetId: hero.id });
  ecs.addComponent<TargetComponent>(enemy2, 'target', { targetId: hero.id });
  ecs.addComponent<TargetComponent>(healer, 'target', { targetId: null }); // Лекарь лечит автоматически

  // Инициализация системы ввода
  inputSystem.init(app.canvas, hero.id);

  console.log('Уровень 2 загружен: Стрелок vs 2 Громилы + Лекарь');
  console.log('💡 Tab / клик мышью — переключить цель | 1 — Точный выстрел (250% ATK, КД 8с) | 2 — Залп (80% по всем, КД 12с)');

  // Запуск игрового цикла
  app.ticker.add((ticker) => {
    const rawDeltaMs = ticker.deltaMS;
    const deltaTime = (rawDeltaMs / 1000) * uiManager.timeScale; // Учет скорости времени
    const currentTime = performance.now() / 1000;

    // Если пауза (timeScale === 0), deltaTime станет 0, и бой остановится
    if (uiManager.timeScale === 0) return;

    // Обновление логики боя
    battleSystem.update(deltaTime, currentTime);

    // Обновление рендера
    renderSystem.update(deltaTime);

    // Обновление UI кулдаунов
    updateSkillUI();
  });

  console.log('Игровой цикл запущен!');
}

// Синхронизация кулдаунов ECS с UI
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

// Обработчик изменения видимости вкладки
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    console.log('Вкладка скрыта: симуляция приостановлена или ускорена');
    app.ticker.stop();
  } else {
    console.log('Вкладка видна: симуляция возобновлена');
    app.ticker.start();
  }
});
