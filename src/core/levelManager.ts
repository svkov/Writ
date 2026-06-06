import { ecs } from './ecs';
import {
  TransformComponent, StatsComponent, HealthComponent, CooldownComponent,
  TargetComponent, NameComponent, SkillComponent, FactionComponent, ActiveSkillsComponent
} from './components';
import { battleSystem } from './battleSystem';
import { inputSystem } from './inputSystem';

interface EnemyConfig {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  hp: number;
  atk: number;
  def: number;
  cdSec: number;
  heal?: { value: number; cooldown: number };
}

interface LevelDef {
  id: number;
  enemies: EnemyConfig[];
  defeatHint: string;
  victoryHint?: string;
}

const LEVELS: LevelDef[] = [
  {
    id: 1,
    enemies: [
      { name: 'Громила', x: 490, y: 240, width: 60, height: 60, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5 },
    ],
    defeatHint: 'Атакуй врага базовой атакой',
  },
  {
    id: 2,
    enemies: [
      { name: 'Громила', x: 420, y: 200, width: 60, height: 60, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5 },
      { name: 'Лекарь', x: 560, y: 320, width: 50, height: 50, color: 0x9b59b6,
        hp: 80, atk: 5, def: 3, cdSec: 2.0,
        heal: { value: 0.20, cooldown: 4.0 } },
    ],
    defeatHint: 'Убейте Лекаря первым!',
  },
  {
    id: 3,
    enemies: [
      { name: 'Громила', x: 380, y: 200, width: 60, height: 60, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5 },
      { name: 'Громила 2', x: 540, y: 200, width: 60, height: 60, color: 0xc0392b,
        hp: 120, atk: 14, def: 6, cdSec: 1.5 },
      { name: 'Лекарь', x: 460, y: 340, width: 50, height: 50, color: 0x9b59b6,
        hp: 80, atk: 5, def: 3, cdSec: 2.0,
        heal: { value: 0.20, cooldown: 4.0 } },
    ],
    defeatHint: 'Слишком много врагов? Используй Залп (клавиша 2)!',
    victoryHint: 'Ты переключался вручную. Попробуй вкладку АВТО!',
  },
  {
    id: 4,
    enemies: [
      { name: 'Громила', x: 350, y: 160, width: 60, height: 60, color: 0xe74c3c,
        hp: 140, atk: 16, def: 7, cdSec: 1.5 },
      { name: 'Громила 2', x: 480, y: 160, width: 60, height: 60, color: 0xc0392b,
        hp: 140, atk: 16, def: 7, cdSec: 1.5 },
      { name: 'Громила 3', x: 610, y: 160, width: 60, height: 60, color: 0xa93226,
        hp: 140, atk: 16, def: 7, cdSec: 1.5 },
      { name: 'Лекарь', x: 415, y: 320, width: 50, height: 50, color: 0x9b59b6,
        hp: 90, atk: 5, def: 3, cdSec: 2.0,
        heal: { value: 0.20, cooldown: 4.0 } },
      { name: 'Лекарь 2', x: 565, y: 320, width: 50, height: 50, color: 0x8e44ad,
        hp: 90, atk: 5, def: 3, cdSec: 2.0,
        heal: { value: 0.20, cooldown: 4.0 } },
    ],
    defeatHint: 'Используй вкладку АВТО для автоматизации боя!',
    victoryHint: 'Залипание достигнуто! Настоящий автоматизатор.',
  },
];

interface LevelManagerCallbacks {
  onBeforeLoad: () => void;
  onHeroCreated: (heroId: string) => void;
}

class LevelManager {
  public currentLevel: number = 1;
  private _battleEnded: boolean = false;
  private startTime: number = 0;
  private heroId: string | null = null;
  private callbacks: LevelManagerCallbacks | null = null;

  get battleEnded(): boolean { return this._battleEnded; }

  init(callbacks: LevelManagerCallbacks) {
    this.callbacks = callbacks;
  }

  loadLevel(levelId: number) {
    const def = LEVELS.find(l => l.id === levelId);
    if (!def) {
      console.error(`Уровень ${levelId} не найден`);
      return;
    }

    this._battleEnded = false;
    this.currentLevel = levelId;
    this.startTime = performance.now();

    this.callbacks?.onBeforeLoad();

    ecs.reset();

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
    this.heroId = hero.id;

    const enemyEntities = def.enemies.map(cfg => {
      const e = ecs.createEntity();
      ecs.addComponent<TransformComponent>(e, 'transform', { x: cfg.x, y: cfg.y, width: cfg.width, height: cfg.height, color: cfg.color });
      ecs.addComponent<StatsComponent>(e, 'stats', { atk: cfg.atk, def: cfg.def, attackCooldown: cfg.cdSec });
      ecs.addComponent<HealthComponent>(e, 'health', { current: cfg.hp, max: cfg.hp });
      ecs.addComponent<CooldownComponent>(e, 'cooldown', { current: 0, max: cfg.cdSec });
      ecs.addComponent<NameComponent>(e, 'name', { name: cfg.name });
      ecs.addComponent<FactionComponent>(e, 'faction', { side: 'enemy' });
      if (cfg.heal) {
        ecs.addComponent<SkillComponent>(e, 'skill', {
          id: 'heal_ally',
          type: 'heal',
          value: cfg.heal.value,
          cooldown: cfg.heal.cooldown,
          currentCd: 0,
          targetType: 'lowest_hp_ally',
        });
      }
      return e;
    });

    ecs.addComponent<TargetComponent>(hero, 'target', { targetId: enemyEntities[0]?.id ?? null });

    for (const e of enemyEntities) {
      const isHealer = !!ecs.getComponent<SkillComponent>(e, 'skill');
      ecs.addComponent<TargetComponent>(e, 'target', { targetId: isHealer ? null : hero.id });
    }

    battleSystem.onVictory = () => this.handleVictory();
    battleSystem.onDefeat = () => this.handleDefeat();

    this.updateLevelDisplay(levelId);
    this.callbacks?.onHeroCreated(hero.id);
    inputSystem.setPlayer(hero.id);

    console.log(`Уровень ${levelId} загружен: ${def.enemies.map(e => e.name).join(', ')}`);
  }

  private handleVictory() {
    if (this._battleEnded) return;
    this._battleEnded = true;

    const timeSec = Math.round((performance.now() - this.startTime) / 1000);

    let heroHp = { current: 0, max: 200 };
    if (this.heroId) {
      const heroEntity = ecs.getEntity(this.heroId);
      if (heroEntity) {
        const hp = ecs.getComponent<HealthComponent>(heroEntity, 'health');
        if (hp) heroHp = { current: hp.current, max: hp.max };
      }
    }

    const def = LEVELS.find(l => l.id === this.currentLevel);
    const isLastLevel = this.currentLevel >= LEVELS.length;

    this.showVictoryOverlay(this.currentLevel, timeSec, heroHp, def?.victoryHint, isLastLevel);
  }

  private handleDefeat() {
    if (this._battleEnded) return;
    this._battleEnded = true;

    const def = LEVELS.find(l => l.id === this.currentLevel);
    this.showDefeatOverlay(this.currentLevel, def?.defeatHint ?? '');
  }

  private updateLevelDisplay(levelId: number) {
    const el = document.getElementById('level-display');
    if (el) el.textContent = `Уровень ${levelId} / ${LEVELS.length}`;
  }

  private showVictoryOverlay(
    levelId: number,
    timeSec: number,
    heroHp: { current: number; max: number },
    victoryHint?: string,
    isLastLevel?: boolean
  ) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const subtitleEl = document.getElementById('result-subtitle');
    const hintEl = document.getElementById('result-hint');
    const btnEl = document.getElementById('result-btn') as HTMLButtonElement | null;
    if (!overlay || !titleEl || !subtitleEl || !hintEl || !btnEl) return;

    titleEl.textContent = '🎉 ПОБЕДА';
    titleEl.className = 'result-title victory';
    subtitleEl.textContent = `Уровень ${levelId} пройден  ·  Время: ${timeSec}с  ·  HP: ${heroHp.current}/${heroHp.max}`;
    hintEl.textContent = victoryHint ?? '';
    hintEl.style.display = victoryHint ? 'block' : 'none';

    if (isLastLevel) {
      btnEl.textContent = 'Начать заново';
      btnEl.onclick = () => { this.hideOverlay(); this.loadLevel(1); };
    } else {
      btnEl.textContent = `Уровень ${levelId + 1} →`;
      btnEl.onclick = () => { this.hideOverlay(); this.loadLevel(levelId + 1); };
    }

    overlay.style.display = 'flex';
  }

  private showDefeatOverlay(levelId: number, hint: string) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const subtitleEl = document.getElementById('result-subtitle');
    const hintEl = document.getElementById('result-hint');
    const btnEl = document.getElementById('result-btn') as HTMLButtonElement | null;
    if (!overlay || !titleEl || !subtitleEl || !hintEl || !btnEl) return;

    titleEl.textContent = '💀 ПОРАЖЕНИЕ';
    titleEl.className = 'result-title defeat';
    subtitleEl.textContent = `Уровень ${levelId}`;
    hintEl.textContent = hint ? `Подсказка: ${hint}` : '';
    hintEl.style.display = hint ? 'block' : 'none';

    btnEl.textContent = 'Попробовать снова';
    btnEl.onclick = () => { this.hideOverlay(); this.loadLevel(levelId); };

    overlay.style.display = 'flex';
  }

  private hideOverlay() {
    const overlay = document.getElementById('result-overlay');
    if (overlay) overlay.style.display = 'none';
  }
}

export const levelManager = new LevelManager();
