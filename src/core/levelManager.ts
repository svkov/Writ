import { ecs } from './ecs';
import {
  TransformComponent, StatsComponent, HealthComponent, CooldownComponent,
  TargetComponent, NameComponent, SkillComponent, FactionComponent, ActiveSkillsComponent,
  CharIdComponent, PassiveStateComponent, CharacterClassComponent, CharacterClass, StatusEffect, AttackType,
  EquipmentVisualComponent, StatusEffectsComponent,
} from './components';
import { battleSystem } from './battleSystem';
import { scriptEngine } from './scriptEngine';
import { inputSystem } from './inputSystem';
import { roster, CharacterState, CHARACTER_DEFS } from './roster';
import { showLevelUpScreen } from '../ui/levelUpScreen';
import { showUnlockScreen } from '../ui/unlockScreen';
import { narrativeManager } from './narrativeManager';
import { tooltipSystem } from '../ui/tooltipSystem';
import { combatStats } from './combatStats';
import type { LevelObjective } from './combatStats';
import { showBattleStatsScreen } from '../ui/battleStatsScreen';
import type { BiomeId } from '../render/battleBackground';
import { getUnlockedSkills } from './skillTree';
import { rollLootItems } from './equipment';
import { showLootScreen } from '../ui/lootScreen';
import { worldMap } from './worldMap';

export interface EnemyAiCard {
  rank: 'elite' | 'boss';
  tactics: string[];
  weaknesses?: string[];
}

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
  characterClass?: CharacterClass;
  attackType?: AttackType;
  charKind?: string;
  heal?: { value: number; cooldown: number };
  statusSkill?: { type: StatusEffect; duration: number; power?: number; cooldown: number };
  aiCard?: EnemyAiCard;
}

interface LevelDef {
  id: number;
  enemies: EnemyConfig[];
  defeatHint: string;
  victoryHint?: string;
  xpReward: number;
  objectives: LevelObjective[];
  biome: BiomeId;
}

// Позиции игровых персонажей по количеству бойцов в пачке (100×100)
const HERO_POSITIONS: { x: number; y: number }[][] = [
  // 1 персонаж
  [{ x: 70, y: 240 }],
  // 2 персонажа
  [{ x: 70, y: 150 }, { x: 70, y: 320 }],
  // 3 персонажа
  [{ x: 60, y: 100 }, { x: 60, y: 260 }, { x: 60, y: 420 }],
];

const LEVELS: LevelDef[] = [
  {
    id: 1,
    biome: 'meadow',
    xpReward: 50,
    objectives: [
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 25 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'swift_win', description: 'Победи за 20 секунд', reward: { xpBonus: 25 }, criterion: { type: 'time_limit', seconds: 20 } },
    ],
    enemies: [
      { name: 'Громила', x: 480, y: 210, width: 100, height: 100, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
    ],
    defeatHint: 'Атакуй врага базовой атакой',
  },
  {
    id: 2,
    biome: 'dark_forest',
    xpReward: 100,
    objectives: [
      { id: 'healer_first', description: 'Убей Лекаря первым', reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: 'Лекарь' } },
      { id: 'precise_twice', description: 'Используй Точный выстрел 2 раза', reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'precise_shot', count: 2 } },
    ],
    enemies: [
      { name: 'Громила', x: 410, y: 160, width: 100, height: 100, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Лекарь', x: 560, y: 300, width: 100, height: 100, color: 0x9b59b6,
        hp: 80, atk: 5, def: 3, cdSec: 2.0, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.20, cooldown: 4.0 }, charKind: 'enemy_healer' },
    ],
    defeatHint: 'Убей Лекаря первым!',
    victoryHint: 'Попробуй поставить Фрее скрипт — пусть она лечит автоматически!',
  },
  {
    id: 3,
    biome: 'ruins',
    xpReward: 150,
    objectives: [
      { id: 'no_losses', description: 'Никто из союзников не погиб', reward: { xpBonus: 50 }, criterion: { type: 'no_ally_deaths' } },
      { id: 'guard_first', description: 'Убей Стража первым', reward: { xpBonus: 40 }, criterion: { type: 'first_enemy_kill', enemyName: 'Страж' } },
      { id: 'use_volley', description: 'Используй Залп', reward: { xpBonus: 30 }, criterion: { type: 'skill_uses', skillId: 'volley', count: 1 } },
    ],
    enemies: [
      { name: 'Громила', x: 360, y: 150, width: 100, height: 100, color: 0xe74c3c,
        hp: 120, atk: 14, def: 6, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Страж', x: 530, y: 150, width: 100, height: 100, color: 0xc0392b,
        hp: 130, atk: 12, def: 8, cdSec: 1.8, characterClass: 'warrior', attackType: 'melee',
        statusSkill: { type: 'stun', duration: 1.5, cooldown: 6.0 }, charKind: 'guard',
        aiCard: {
          rank: 'elite',
          tactics: ['Периодически оглушает текущую цель', 'Пока цель оглушена, продолжает атаковать её'],
          weaknesses: ['Ожидание под оглушением', 'Фокусный урон'],
        } },
      { name: 'Лекарь', x: 445, y: 305, width: 100, height: 100, color: 0x9b59b6,
        hp: 80, atk: 5, def: 3, cdSec: 2.0, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.20, cooldown: 4.0 }, charKind: 'enemy_healer' },
    ],
    defeatHint: 'Стражник умеет оглушать! Скрипт: «я под оглушением → ждать»',
    victoryHint: 'Попробуй вкладку АВТО — автоматизируй выбор цели!',
  },
  {
    id: 4,
    biome: 'fortress',
    xpReward: 200,
    objectives: [
      { id: 'swift_win', description: 'Победи за 45 секунд', reward: { xpBonus: 60 }, criterion: { type: 'time_limit', seconds: 45 } },
      { id: 'no_healing', description: 'Никого не лечи', reward: { xpBonus: 60 }, criterion: { type: 'no_healing' } },
      { id: 'no_paladin', description: 'Победи без Эйтана', reward: { xpBonus: 50 }, criterion: { type: 'exclude_character', charId: 'paladin' } },
    ],
    enemies: [
      { name: 'Громила', x: 300, y: 120, width: 100, height: 100, color: 0xe74c3c,
        hp: 140, atk: 16, def: 7, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Громила 2', x: 450, y: 120, width: 100, height: 100, color: 0xc0392b,
        hp: 140, atk: 16, def: 7, cdSec: 1.5, characterClass: 'warrior', attackType: 'melee', charKind: 'thug' },
      { name: 'Колдун', x: 600, y: 120, width: 100, height: 100, color: 0x8e44ad,
        hp: 100, atk: 18, def: 4, cdSec: 2.0, characterClass: 'mage', attackType: 'magic',
        statusSkill: { type: 'burn', duration: 3.0, power: 8, cooldown: 5.0 },
        aiCard: {
          rank: 'boss',
          tactics: ['Каждые 5с накладывает горение на текущую цель', 'Горение наносит 8 урона в течение 3с'],
          weaknesses: ['Низкая защита', 'Быстрый фокус до повторного заклинания'],
        } },
      { name: 'Лекарь', x: 375, y: 280, width: 100, height: 100, color: 0x9b59b6,
        hp: 90, atk: 5, def: 3, cdSec: 2.0, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.20, cooldown: 4.0 }, charKind: 'enemy_healer' },
      { name: 'Лекарь 2', x: 525, y: 280, width: 100, height: 100, color: 0x8e44ad,
        hp: 90, atk: 5, def: 3, cdSec: 2.0, characterClass: 'support', attackType: 'magic',
        heal: { value: 0.20, cooldown: 4.0 }, charKind: 'enemy_healer' },
    ],
    defeatHint: 'Используй Эйтана — он забирает весь урон на себя!',
    victoryHint: 'Ты прошёл все уровни! Настоящий автоматизатор.',
  },
];

export interface LevelEnemyCard extends EnemyAiCard {
  name: string;
  hp: number;
  atk: number;
  def: number;
  characterClass?: CharacterClass;
  attackType?: AttackType;
}

export function getLevelEnemyCards(levelId: number): LevelEnemyCard[] {
  const level = LEVELS.find(candidate => candidate.id === levelId);
  if (!level) return [];
  return level.enemies.flatMap(enemy => enemy.aiCard ? [{
    name: enemy.name,
    hp: enemy.hp,
    atk: enemy.atk,
    def: enemy.def,
    characterClass: enemy.characterClass,
    attackType: enemy.attackType,
    rank: enemy.aiCard.rank,
    tactics: [...enemy.aiCard.tactics],
    weaknesses: enemy.aiCard.weaknesses ? [...enemy.aiCard.weaknesses] : undefined,
  }] : []);
}

export function getLevelEnemyNames(levelId: number): string[] {
  return LEVELS.find(level => level.id === levelId)?.enemies.map(enemy => enemy.name) ?? [];
}

export function getLevelObjectives(levelId: number): LevelObjective[] {
  return LEVELS.find(level => level.id === levelId)?.objectives ?? [];
}

export interface PartyInfo {
  entityId: string;
  charId: string;
  name: string;
}

interface LevelManagerCallbacks {
  onBeforeLoad: () => void;
  onHeroCreated: (heroId: string) => void;
  onPartyCreated?: (party: PartyInfo[]) => void;
  onNextLevel?: (levelId: number) => void;
  onRetry?: (levelId: number) => void;
  onSetBackground?: (biome: BiomeId, seed: number) => void;
}

class LevelManager {
  public currentLevel: number = 1;
  private _battleEnded: boolean = false;
  private startTime: number = 0;
  private primaryHeroId: string | null = null;
  private heroIds: string[] = [];
  private heroCharMap: Map<string, string> = new Map(); // entityId → charId
  private callbacks: LevelManagerCallbacks | null = null;
  private currentNodeName: string = '';
  private currentNodeId: string = '';
  private currentSelectedCharIds: string[] = [];
  private sandboxMode = false;
  private sandboxAutoRestart = false;

  get battleEnded(): boolean { return this._battleEnded; }

  abortBattle() { this._battleEnded = true; }

  restartLevel() {
    this.loadLevel(this.currentLevel, this.currentSelectedCharIds, this.currentNodeName, this.currentNodeId);
  }

  configureSandbox(enabled: boolean, autoRestart = false) {
    this.sandboxMode = enabled;
    this.sandboxAutoRestart = autoRestart;
  }

  getCharIdForEntity(entityId: string): string | null {
    return this.heroCharMap.get(entityId) ?? null;
  }

  init(callbacks: LevelManagerCallbacks) {
    this.callbacks = callbacks;
  }

  loadLevel(levelId: number, selectedCharIds?: string[], displayName?: string, nodeId?: string) {
    const def = LEVELS.find(l => l.id === levelId);
    if (!def) {
      console.error(`Уровень ${levelId} не найден`);
      return;
    }

    this._battleEnded = false;
    this.currentLevel = levelId;
    this.currentNodeName = displayName ?? `Уровень ${levelId}`;
    this.currentNodeId = nodeId ?? '';
    this.currentSelectedCharIds = selectedCharIds ?? [];
    this.startTime = performance.now();
    this.heroIds = [];
    this.heroCharMap.clear();

    this.callbacks?.onBeforeLoad();
    ecs.reset();

    const unlockedChars = roster.getUnlocked();
    const charsToUse = selectedCharIds && selectedCharIds.length > 0
      ? unlockedChars.filter(c => selectedCharIds.includes(c.id))
      : unlockedChars;
    combatStats.start(this.sandboxMode ? [] : def.objectives, charsToUse.map(char => char.id));

    const bgSeed = (levelId * 1000 + Date.now()) & 0xffffffff;
    this.callbacks?.onSetBackground?.(def.biome ?? 'meadow', bgSeed);

    const positions = HERO_POSITIONS[Math.min(charsToUse.length, 3) - 1];

    let primaryHeroId: string | null = null;

    charsToUse.forEach((charState, i) => {
      const pos = positions[i] ?? positions[positions.length - 1];
      const entityId = this.createHero(charState, pos.x, pos.y);
      this.heroIds.push(entityId);
      this.heroCharMap.set(entityId, charState.id);
      combatStats.registerPartyEntity(entityId, roster.getDef(charState.id)?.name ?? charState.id);
      if (charState.id === 'archer') primaryHeroId = entityId;
    });

    this.primaryHeroId = primaryHeroId ?? this.heroIds[0] ?? null;

    const enemyEntities = def.enemies.map(cfg => {
      const e = ecs.createEntity();
      ecs.addComponent<TransformComponent>(e, 'transform', { x: cfg.x, y: cfg.y, width: cfg.width, height: cfg.height, color: cfg.color });
      ecs.addComponent<StatsComponent>(e, 'stats', { atk: cfg.atk, def: cfg.def, attackCooldown: cfg.cdSec });
      ecs.addComponent<HealthComponent>(e, 'health', { current: cfg.hp, max: cfg.hp });
      ecs.addComponent<CooldownComponent>(e, 'cooldown', { current: 0, max: cfg.cdSec });
      ecs.addComponent<NameComponent>(e, 'name', { name: cfg.name });
      ecs.addComponent<FactionComponent>(e, 'faction', { side: 'enemy' });
      if (cfg.charKind) {
        ecs.addComponent<CharIdComponent>(e, 'charId', { charId: cfg.charKind });
      }
      if (cfg.characterClass) {
        ecs.addComponent<CharacterClassComponent>(e, 'characterClass', {
          characterClass: cfg.characterClass,
          attackType: cfg.attackType,
        });
      } else if (cfg.attackType) {
        console.warn(`[levelManager] enemy "${cfg.name}" has attackType but no characterClass — attackType will be ignored`);
      }
      if (cfg.heal) {
        ecs.addComponent<SkillComponent>(e, 'skill', {
          id: 'heal_ally',
          type: 'heal',
          value: cfg.heal.value,
          cooldown: cfg.heal.cooldown,
          currentCd: 0,
          targetType: 'lowest_hp_ally',
          tags: ['heal'],
        });
      }
      if (cfg.statusSkill) {
        ecs.addComponent<SkillComponent>(e, 'skill', {
          id: `status_${cfg.statusSkill.type}`,
          type: 'attack',
          value: cfg.atk * 0.8,
          cooldown: cfg.statusSkill.cooldown,
          currentCd: Math.random() * cfg.statusSkill.cooldown,
          targetType: 'enemy',
          appliesStatus: {
            type: cfg.statusSkill.type,
            duration: cfg.statusSkill.duration,
            power: cfg.statusSkill.power,
          },
        });
      }
      return e;
    });

    // Цели: все герои атакуют первого врага, враги атакуют первого героя
    const firstEnemy = enemyEntities[0];
    const firstHero = this.heroIds[0] ? ecs.getEntity(this.heroIds[0]) : null;

    for (const entityId of this.heroIds) {
      const entity = ecs.getEntity(entityId);
      if (entity && !ecs.getComponent<TargetComponent>(entity, 'target')) {
        ecs.addComponent<TargetComponent>(entity, 'target', { targetId: firstEnemy?.id ?? null });
      }
    }

    for (const e of enemyEntities) {
      const cc = ecs.getComponent<CharacterClassComponent>(e, 'characterClass');
      const isSupport = cc?.characterClass === 'support';
      ecs.addComponent<TargetComponent>(e, 'target', { targetId: isSupport ? null : (firstHero?.id ?? null) });
    }

    battleSystem.onVictory = () => this.handleVictory();
    battleSystem.onDefeat = () => this.handleDefeat();

    this.updateLevelDisplay(this.currentNodeName);
    if (this.primaryHeroId) {
      this.callbacks?.onHeroCreated(this.primaryHeroId);
      inputSystem.setPlayer(this.primaryHeroId);
    }

    const partyInfo: PartyInfo[] = this.heroIds.map(id => ({
      entityId: id,
      charId: this.heroCharMap.get(id) ?? 'unknown',
      name: roster.getDef(this.heroCharMap.get(id) ?? '')?.name ?? 'Unknown',
    }));
    this.callbacks?.onPartyCreated?.(partyInfo);

    console.log(`Уровень ${levelId} загружен. Пачка: ${unlockedChars.map(c => c.id).join(', ')} vs ${def.enemies.map(e => e.name).join(', ')}`);
  }

  private createHero(charState: CharacterState, x: number, y: number): string {
    const charDef = roster.getDef(charState.id);
    const unlockedSkills = getUnlockedSkills(charState.id);
    const equippedItems = roster.getEquippedItems(charState.id);
    const effectiveStats = roster.getEffectiveStats(charState.id) ?? {
      atk: charState.atk,
      def: charState.def,
      maxHp: charState.maxHp,
      attackCooldown: charState.cd,
    };
    const skillCooldownDelta = equippedItems.reduce((total, item) => total + (item.skillCooldownDelta ?? 0), 0);
    const weaponStyle = equippedItems.find(item => item.slot === 'weapon')?.weaponVisual;
    const armorWeight = equippedItems.find(item => item.slot === 'armor')?.armorWeight;
    const entity = ecs.createEntity();
    ecs.addComponent<TransformComponent>(entity, 'transform', {
      x, y, width: 100, height: 100, color: charDef?.color ?? 0x3498db
    });
    ecs.addComponent<StatsComponent>(entity, 'stats', {
      atk: effectiveStats.atk,
      def: effectiveStats.def,
      attackCooldown: effectiveStats.attackCooldown,
    });
    ecs.addComponent<HealthComponent>(entity, 'health', { current: effectiveStats.maxHp, max: effectiveStats.maxHp });
    ecs.addComponent<CooldownComponent>(entity, 'cooldown', { current: 0, max: effectiveStats.attackCooldown });
    ecs.addComponent<NameComponent>(entity, 'name', { name: charDef?.name ?? charState.id });
    ecs.addComponent<FactionComponent>(entity, 'faction', { side: 'player' });
    ecs.addComponent<CharIdComponent>(entity, 'charId', { charId: charState.id });

    if (charDef?.characterClass) {
      ecs.addComponent<CharacterClassComponent>(entity, 'characterClass', { characterClass: charDef.characterClass });
    }
    if (weaponStyle || armorWeight) {
      ecs.addComponent<EquipmentVisualComponent>(entity, 'equipmentVisual', { weaponStyle, armorWeight });
    }

    if (charState.id === 'archer') {
      ecs.addComponent<PassiveStateComponent>(entity, 'passiveState', {
        consecutiveHits: 0,
        lastTargetId: null,
      });
      ecs.addComponent<ActiveSkillsComponent>(entity, 'activeSkills', {
        skills: [
          { id: 'precise_shot', name: 'Точный выстрел', icon: '🎯', cooldown: 8, currentCd: 0 },
          { id: 'volley',       name: 'Залп',           icon: '💥', cooldown: 12, currentCd: 0 },
          ...unlockedSkills.map(skill => ({
            id: skill.id,
            name: skill.name,
            icon: skill.icon,
            cooldown: skill.cooldown,
            currentCd: 0,
          })),
        ]
      });
    } else if (unlockedSkills.length > 0) {
      ecs.addComponent<ActiveSkillsComponent>(entity, 'activeSkills', {
        skills: unlockedSkills.map(skill => ({
          id: skill.id,
          name: skill.name,
          icon: skill.icon,
          cooldown: skill.cooldown,
          currentCd: 0,
        })),
      });
    }

    if (charState.id === 'healer') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'ally_heal',
        type: 'heal',
        value: 0.20,
        cooldown: 4.0,
        currentCd: 0,
        targetType: 'lowest_hp_ally',
        tags: ['heal'],
      });
    }

    if (charState.id === 'paladin') {
      ecs.addComponent<SkillComponent>(entity, 'skill', {
        id: 'taunt',
        type: 'taunt',
        value: 0,
        cooldown: 6.0,
        currentCd: 0,
        targetType: 'all_enemies',
      });
    }

    if (skillCooldownDelta !== 0) {
      const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
      if (activeSkills) {
        activeSkills.skills.forEach(skill => {
          skill.cooldown = Math.max(1, skill.cooldown + skillCooldownDelta);
        });
      }
      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
      if (skill) {
        skill.cooldown = Math.max(1, skill.cooldown + skillCooldownDelta);
      }
    }

    const startStatuses = equippedItems
      .map(item => item.startStatus)
      .filter((status): status is { target: 'self'; type: StatusEffect; duration: number; power?: number } => !!status);
    if (startStatuses.length > 0) {
      ecs.addComponent<StatusEffectsComponent>(entity, 'statusEffects', {
        effects: startStatuses.map(status => ({
          type: status.type,
          duration: status.duration,
          power: status.power,
        })),
      });
    }

    return entity.id;
  }

  private shouldShowLootInCurrentRun(): boolean {
    if (typeof window === 'undefined') return true;
    const testWindow = window as Window & {
      __AUTO_RPG_TEST_FORCE_LOOT__?: boolean;
      __AUTO_RPG_TEST_DISABLE_LOOT__?: boolean;
    };
    if (testWindow.__AUTO_RPG_TEST_FORCE_LOOT__) return true;
    if (testWindow.__AUTO_RPG_TEST_DISABLE_LOOT__) return false;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
    return true;
  }

  private async handleVictory() {
    if (this._battleEnded) return;
    this._battleEnded = true;

    const levelId = this.currentLevel;
    const timeSec = Math.round((performance.now() - this.startTime) / 1000);
    const def = LEVELS.find(l => l.id === levelId)!;

    if (this.sandboxMode) {
      if (this.sandboxAutoRestart) setTimeout(() => this.restartLevel(), 250);
      else this.showVictoryOverlay(levelId, timeSec, this.getPartyHpSummary(), 'Тестовый бой: прогресс не изменён.');
      return;
    }

    // Собираем HP всех героев для статистики
    const heroStats = this.getPartyHpSummary();
    const nodeType = this.currentNodeId ? worldMap.getNodeById(this.currentNodeId)?.type : undefined;
    const lootItems = this.shouldShowLootInCurrentRun()
      ? rollLootItems({
        nodeType,
        levelId,
        ownedItemIds: roster.getOwnedItemIds(),
        rosterClasses: CHARACTER_DEFS.map(charDef => charDef.characterClass),
      })
      : [];
    if (lootItems.length > 0) {
      const pickedItemId = await showLootScreen(lootItems);
      if (pickedItemId) {
        roster.addItem(pickedItemId);
      }
    }

    // Прогрессия: XP, level-up, unlock — всё до показа оверлея победы
    const objectiveStates = combatStats.getStates();
    const objectiveBonus = combatStats.getEarnedXpBonus();
    await this.processVictoryProgression(levelId, def.xpReward + objectiveBonus);

    try { await narrativeManager.playEvent(this.currentNodeId, 'after_win'); } catch { /* skip narrative on error */ }

    if (levelId === 1 && !scriptEngine.isRunning()) {
      tooltipSystem.show(
        'first_win',
        'Победа! Но пришлось много жать... Попробуй автоматизировать это на экране подготовки.',
      );
    }

    await showBattleStatsScreen({ elapsedSec: timeSec, stats: combatStats.getEntityBattleStats() });

    const completedObjectives = objectiveStates.filter(state => state.status === 'completed').length;
    const objectiveSummary = `Задачи: ${completedObjectives}/${objectiveStates.length}${objectiveBonus > 0 ? ` · +${objectiveBonus} XP` : ''}`;
    this.showVictoryOverlay(levelId, timeSec, heroStats, [objectiveSummary, def.victoryHint].filter(Boolean).join('\n'));
  }

  private async processVictoryProgression(levelId: number, xpReward: number) {
    // Начисляем XP всем участникам боя
    const leveledUpIds: string[] = [];
    for (const entityId of this.heroIds) {
      const charId = this.heroCharMap.get(entityId);
      if (charId && roster.addXp(charId, xpReward)) {
        leveledUpIds.push(charId);
      }
    }

    // Показываем экраны level-up последовательно
    for (const charId of leveledUpIds) {
      const result = roster.levelUp(charId);
      if (!result) continue;
      const charDef = roster.getDef(charId)!;
      await showLevelUpScreen({
        characterName: charDef.name,
        newLevel: result.newLevel,
        hpGain: Math.round(result.hpGain * 10) / 10,
        atkGain: Math.round(result.atkGain * 10) / 10,
        defGain: Math.round(result.defGain * 10) / 10,
      });
    }

    // Разблокировка новых персонажей
    const toUnlock = roster.getToUnlock(levelId);
    for (const charDef of toUnlock) {
      roster.unlock(charDef.id);
      await showUnlockScreen(charDef);
      if (charDef.id === 'healer') {
        tooltipSystem.show(
          'healer_unlock',
          'Лекарь умеет лечить. Напиши ему: «если союзник HP < 50% → лечить слабейшего».',
        );
      } else if (charDef.id === 'paladin') {
        tooltipSystem.show(
          'paladin_unlock',
          'Паладин — живой щит. Используй «провокацию» чтобы враги атаковали его, а не Лекаря.',
        );
      }
    }
  }

  private getPartyHpSummary(): { current: number; max: number } {
    let current = 0, max = 0;
    for (const entityId of this.heroIds) {
      const entity = ecs.getEntity(entityId);
      if (!entity) continue;
      const hp = ecs.getComponent<HealthComponent>(entity, 'health');
      if (hp) { current += hp.current; max += hp.max; }
    }
    return { current, max };
  }

  private async handleDefeat() {
    if (this._battleEnded) return;
    this._battleEnded = true;
    if (this.sandboxMode) {
      if (this.sandboxAutoRestart) setTimeout(() => this.restartLevel(), 250);
      else this.showDefeatOverlay(this.currentLevel, 'Тестовый бой: прогресс не изменён.');
      return;
    }
    const defeatTimeSec = Math.round((performance.now() - this.startTime) / 1000);
    const def = LEVELS.find(l => l.id === this.currentLevel);
    try { await narrativeManager.playEvent(this.currentNodeId, 'after_loss'); } catch { /* skip narrative on error */ }
    await showBattleStatsScreen({ elapsedSec: defeatTimeSec, stats: combatStats.getEntityBattleStats() });
    this.showDefeatOverlay(this.currentLevel, def?.defeatHint ?? '');
  }

  private updateLevelDisplay(name: string) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('level-display');
    if (el) el.textContent = name;
  }

  private showVictoryOverlay(
    levelId: number,
    timeSec: number,
    partyHp: { current: number; max: number },
    victoryHint?: string,
  ) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const subtitleEl = document.getElementById('result-subtitle');
    const hintEl = document.getElementById('result-hint');
    const btnEl = document.getElementById('result-btn') as HTMLButtonElement | null;
    if (!overlay || !titleEl || !subtitleEl || !hintEl || !btnEl) return;

    titleEl.textContent = 'ПОБЕДА';
    titleEl.className = 'result-title victory';
    subtitleEl.textContent = `${this.currentNodeName}  ·  Время: ${timeSec}с  ·  HP: ${partyHp.current}/${partyHp.max}`;
    hintEl.textContent = victoryHint ?? '';
    hintEl.style.display = victoryHint ? 'block' : 'none';

    btnEl.textContent = 'На карту мира →';
    btnEl.onclick = () => { this.hideOverlay(); this.callbacks?.onNextLevel?.(levelId); };

    overlay.style.display = 'flex';
  }

  private showDefeatOverlay(levelId: number, hint: string) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const subtitleEl = document.getElementById('result-subtitle');
    const hintEl = document.getElementById('result-hint');
    const btnEl = document.getElementById('result-btn') as HTMLButtonElement | null;
    if (!overlay || !titleEl || !subtitleEl || !hintEl || !btnEl) return;

    titleEl.textContent = 'ПОРАЖЕНИЕ';
    titleEl.className = 'result-title defeat';
    subtitleEl.textContent = this.currentNodeName;
    hintEl.textContent = hint ? `Подсказка: ${hint}` : '';
    hintEl.style.display = hint ? 'block' : 'none';

    btnEl.textContent = 'Попробовать снова';
    btnEl.onclick = () => { this.hideOverlay(); this.callbacks?.onRetry?.(levelId); };

    overlay.style.display = 'flex';
  }

  private hideOverlay() {
    const overlay = document.getElementById('result-overlay');
    if (overlay) overlay.style.display = 'none';
  }
}

export const levelManager = new LevelManager();
