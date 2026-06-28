import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ecs } from '../core/ecs';
import { battleSystem, hasLivingPlayerHeroes } from '../core/battleSystem';
import { combatLog } from '../core/combatLog';
import {
  StatsComponent, HealthComponent, CooldownComponent,
  TargetComponent, NameComponent, FactionComponent, SkillComponent,
  ActiveSkillsComponent, CharIdComponent, StatusEffectsComponent,
  CharacterClassComponent, DamageAffinityComponent, BossPhaseComponent,
  TransformComponent, BattlePositionComponent,
} from '../core/components';
import { roster } from '../core/roster';
import { scriptEngine } from '../core/scriptEngine';

// Вспомогательная функция: создать бойца с базовым набором компонентов
function makeUnit(opts: {
  name: string;
  side: 'player' | 'enemy';
  hp: number;
  atk: number;
  def: number;
  attackCooldown?: number;
  x?: number;
  y?: number;
  row?: 'front' | 'back';
  summoned?: boolean;
}) {
  const e = ecs.createEntity();
  ecs.addComponent<NameComponent>(e, 'name', { name: opts.name });
  ecs.addComponent<FactionComponent>(e, 'faction', { side: opts.side });
  ecs.addComponent<TransformComponent>(e, 'transform', {
    x: opts.x ?? (opts.side === 'player' ? 60 : 520),
    y: opts.y ?? 200,
    width: 100,
    height: 100,
    color: 0,
  });
  ecs.addComponent<HealthComponent>(e, 'health', { current: opts.hp, max: opts.hp });
  ecs.addComponent<StatsComponent>(e, 'stats', { atk: opts.atk, def: opts.def, attackCooldown: opts.attackCooldown ?? 1.0 });
  ecs.addComponent<CooldownComponent>(e, 'cooldown', { current: 0, max: opts.attackCooldown ?? 1.0 });
  ecs.addComponent<TargetComponent>(e, 'target', { targetId: null });
  if (opts.row || opts.summoned) {
    ecs.addComponent<BattlePositionComponent>(e, 'battlePosition', {
      row: opts.row ?? 'front',
      summoned: opts.summoned,
    });
  }
  return e;
}

beforeEach(() => {
  vi.spyOn(performance, 'now').mockReturnValue(0);
  ecs.reset();
  roster.reset();
  combatLog.clear();
  battleSystem.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Формула урона', () => {
  it('DMG = ATK * 100 / (100 + DEF)', () => {
    // ATK=15, DEF=5 → 15*100/105 = 14.28 → floor = 14
    expect(Math.floor((15 * 100) / (100 + 5))).toBe(14);
  });

  it('нулевая защита: урон равен ATK', () => {
    expect(Math.floor((10 * 100) / (100 + 0))).toBe(10);
  });

  it('высокая защита снижает урон, но не до нуля', () => {
    const dmg = Math.floor((10 * 100) / (100 + 200));
    expect(dmg).toBeGreaterThan(0);
    expect(dmg).toBeLessThan(10);
  });
});

describe('BattleSystem — фильтр поражения и агр', () => {
  it('поражение определяется по живым героям без саммонов', () => {
    expect(hasLivingPlayerHeroes([
      { side: 'enemy' },
      { side: 'player', summoned: true },
    ])).toBe(false);
    expect(hasLivingPlayerHeroes([
      { side: 'player', summoned: false },
      { side: 'player', summoned: true },
    ])).toBe(true);
  });

  it('враг без taunt выбирает передний ряд по x', () => {
    const tank = makeUnit({ name: 'Эйтан', side: 'player', hp: 120, atk: 8, def: 10, x: 150, y: 140, row: 'front' });
    const healer = makeUnit({ name: 'Фрея', side: 'player', hp: 80, atk: 5, def: 3, x: 40, y: 145, row: 'back' });
    const enemy = makeUnit({ name: 'Громила', side: 'enemy', hp: 100, atk: 30, def: 0, x: 520, y: 150 });

    battleSystem.update(1, 1);

    expect(ecs.getComponent<TargetComponent>(enemy, 'target')?.targetId).toBe(tank.id);
    expect(ecs.getComponent<HealthComponent>(tank, 'health')!.current).toBeLessThan(120);
    expect(ecs.getComponent<HealthComponent>(healer, 'health')!.current).toBe(80);
  });

  it('taunt продолжает переопределять агр независимо от ряда', () => {
    const backlinePaladin = makeUnit({ name: 'Эйтан', side: 'player', hp: 150, atk: 8, def: 10, x: 40, y: 280, row: 'back' });
    ecs.addComponent<SkillComponent>(backlinePaladin, 'skill', {
      id: 'taunt',
      type: 'taunt',
      value: 0,
      cooldown: 6,
      currentCd: 0,
      targetType: 'all_enemies',
    });
    makeUnit({ name: 'Лира', side: 'player', hp: 90, atk: 12, def: 0, x: 150, y: 140, row: 'front' });
    const enemy = makeUnit({ name: 'Громила', side: 'enemy', hp: 100, atk: 20, def: 0, x: 520, y: 250 });

    expect(battleSystem.activateEntitySkill(backlinePaladin.id)).toBe(true);

    expect(ecs.getComponent<TargetComponent>(enemy, 'target')?.targetId).toBe(backlinePaladin.id);
  });

  it('лог навыка врага использует читаемое имя вместо slug', () => {
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 12, def: 0 });
    const enemy = makeUnit({ name: 'Колдун', side: 'enemy', hp: 100, atk: 12, def: 0 });
    ecs.addComponent<SkillComponent>(enemy, 'skill', {
      id: 'status_burn',
      type: 'attack',
      value: 18,
      cooldown: 5,
      currentCd: 0,
      targetType: 'enemy',
      appliesStatus: { type: 'burn', duration: 3, power: 8 },
    });
    ecs.getComponent<TargetComponent>(enemy, 'target')!.targetId = hero.id;

    expect(battleSystem.activateEntitySkill(enemy.id)).toBe(true);

    const latestText = combatLog.getRecent(1)[0]?.text ?? '';
    expect(latestText).toContain('Огненный удар');
    expect(latestText).not.toContain('status_burn');
  });

  it('возвращает копии активных статусов и сигналит о поглощении щитом', () => {
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 20, def: 0 });
    const enemy = makeUnit({ name: 'Щитовик', side: 'enemy', hp: 80, atk: 0, def: 0 });
    ecs.addComponent<StatusEffectsComponent>(enemy, 'statusEffects', {
      effects: [{ type: 'shield', duration: 12, power: 20 }],
    });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    const snapshot = battleSystem.getStatusEffects(enemy.id);
    snapshot[0].duration = 0;
    expect(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects')?.effects[0]?.duration).toBe(12);

    expect(battleSystem.triggerBasicAttack(hero.id)).toBe(true);
    expect(battleSystem.pendingShieldImpacts).toContain(enemy.id);
  });
});

describe('BattleSystem — базовая атака', () => {
  it('наносит урон цели когда кулдаун равен 0', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 20, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 60, def: 0, atk: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    battleSystem.update(1.0, 1.0); // достаточно времени чтобы тик сработал

    const enemyHp = ecs.getComponent<HealthComponent>(enemy, 'health')!.current;
    expect(enemyHp).toBeLessThan(60);
  });

  it('не наносит урон пока кулдаун не истёк', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 20, def: 0, attackCooldown: 2.0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 60, def: 0, atk: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;
    ecs.getComponent<CooldownComponent>(hero, 'cooldown')!.current = 1.5; // кулдаун ещё не готов

    battleSystem.update(0.1, 0.1);

    const enemyHp = ecs.getComponent<HealthComponent>(enemy, 'health')!.current;
    expect(enemyHp).toBe(60); // урона не было
  });

  it('не атакует без цели', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 20, def: 0 });
    makeUnit({ name: 'Враг', side: 'enemy', hp: 60, def: 0, atk: 0 });
    // targetId = null (по умолчанию)

    battleSystem.update(1.0, 1.0);

    // Проверяем что hero не получил атаку (враг без цели тоже)
    const heroHp = ecs.getComponent<HealthComponent>(hero, 'health')!.current;
    expect(heroHp).toBe(100);
  });

  it('сбрасывает цель если враг уже мёртв', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 20, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 60, def: 0, atk: 0 });
    const targetComp = ecs.getComponent<TargetComponent>(hero, 'target')!;
    targetComp.targetId = enemy.id;

    ecs.removeEntity(enemy.id); // враг уже удалён

    battleSystem.update(1.0, 1.0);

    expect(targetComp.targetId).toBeNull();
  });
});

describe('BattleSystem — смерть врага и авто-цель', () => {
  it('враг удаляется из ECS при смерти', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 1000, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 1, def: 0, atk: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    battleSystem.update(1.0, 1.0);

    expect(ecs.getEntity(enemy.id)).toBeUndefined();
  });

  it('автоматически переключает цель на другого врага после смерти первого', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 1000, def: 0 });
    const enemy1 = makeUnit({ name: 'Враг1', side: 'enemy', hp: 1, def: 0, atk: 0 });
    const enemy2 = makeUnit({ name: 'Враг2', side: 'enemy', hp: 100, def: 0, atk: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy1.id;

    battleSystem.update(1.0, 1.0);

    const targetComp = ecs.getComponent<TargetComponent>(hero, 'target')!;
    expect(targetComp.targetId).toBe(enemy2.id);
  });

  it('цель становится null если врагов не осталось', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 1000, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 1, def: 0, atk: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    battleSystem.update(1.0, 1.0);

    const targetComp = ecs.getComponent<TargetComponent>(hero, 'target')!;
    expect(targetComp.targetId).toBeNull();
  });

  it('все сущности, целившиеся в убитого врага, получают новую цель', () => {
    const hero1 = makeUnit({ name: 'Герой1', side: 'player', hp: 100, atk: 500, def: 0 });
    const hero2 = makeUnit({ name: 'Герой2', side: 'player', hp: 100, atk: 0, def: 0 });
    const enemy1 = makeUnit({ name: 'Враг1', side: 'enemy', hp: 1, def: 0, atk: 0 });
    const enemy2 = makeUnit({ name: 'Враг2', side: 'enemy', hp: 100, def: 0, atk: 0 });

    ecs.getComponent<TargetComponent>(hero1, 'target')!.targetId = enemy1.id;
    ecs.getComponent<TargetComponent>(hero2, 'target')!.targetId = enemy1.id;

    battleSystem.update(1.0, 1.0);

    expect(ecs.getComponent<TargetComponent>(hero1, 'target')!.targetId).toBe(enemy2.id);
    expect(ecs.getComponent<TargetComponent>(hero2, 'target')!.targetId).toBe(enemy2.id);
  });
});

describe('BattleSystem — bounded simulation', () => {
  it('simulateToEnd доводит обычный бой до победы через тот же combat loop', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 100, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 20, atk: 1, def: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    let outcome: 'victory' | 'defeat' | null = null;
    battleSystem.onVictory = () => { outcome = 'victory'; };
    battleSystem.onDefeat = () => { outcome = 'defeat'; };

    const result = battleSystem.simulateToEnd(40, 10);

    expect(result.outcome).toBe('victory');
    expect(outcome).toBe('victory');
    expect(ecs.getEntity(enemy.id)).toBeUndefined();
  });

  it('simulateToEnd возвращает timeout, если бой не может закончиться в лимите', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 0, def: 999 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 0, def: 999 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    const result = battleSystem.simulateToEnd(12, 1);

    expect(result.outcome).toBe('timeout');
    expect(ecs.getEntity(hero.id)).toBeDefined();
    expect(ecs.getEntity(enemy.id)).toBeDefined();
  });
});

describe('BattleSystem — conversion moment flags', () => {
  it('помечает победу без ручного ввода как wonWithoutInput', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 100, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 20, atk: 1, def: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    battleSystem.beginBattle();
    battleSystem.simulateToEnd(40, 10);

    expect(battleSystem.getBattleResultFlags()).toEqual({
      manualInputUsed: false,
      wonWithoutInput: true,
    });
  });

  it('сбрасывает wonWithoutInput если игрок нажал хотя бы одно ручное действие', () => {
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 100, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 20, atk: 1, def: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    battleSystem.beginBattle();
    expect(battleSystem.triggerBasicAttack(hero.id)).toBe(true);

    expect(battleSystem.getBattleResultFlags().manualInputUsed).toBe(true);

    battleSystem.update(1, 1);

    expect(battleSystem.getBattleResultFlags()).toEqual({
      manualInputUsed: true,
      wonWithoutInput: false,
    });
  });
});

describe('BattleSystem — герой без скрипта пассивен в авто-режиме', () => {
  it('герой с charId без правил не атакует и не использует скилл, когда скрипт запущен', () => {
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 200, atk: 50, def: 0 });
    ecs.addComponent<CharIdComponent>(hero, 'charId', { charId: 'archer' });
    ecs.addComponent<ActiveSkillsComponent>(hero, 'activeSkills', {
      skills: [{ id: 'precise_shot', name: 'Точный выстрел', icon: '', cooldown: 8, currentCd: 0 }]
    });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;
    ecs.getComponent<TargetComponent>(enemy, 'target')!.targetId = hero.id;

    scriptEngine.clearAll();
    scriptEngine.setEntityRules(hero.id, []);
    scriptEngine.start();
    battleSystem.beginBattle();
    battleSystem.update(1, 1);

    const enemyHp = ecs.getComponent<HealthComponent>(enemy, 'health')!.current;
    expect(enemyHp).toBe(100);
    const skill = ecs.getComponent<ActiveSkillsComponent>(hero, 'activeSkills')!;
    expect(skill.skills[0].currentCd).toBe(0);
    scriptEngine.stop();
  });

  it('герой с charId без правил пассивен и в ручном режиме (скрипт остановлен)', () => {
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 200, atk: 50, def: 0 });
    ecs.addComponent<CharIdComponent>(hero, 'charId', { charId: 'archer' });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;
    ecs.getComponent<TargetComponent>(enemy, 'target')!.targetId = hero.id;

    scriptEngine.clearAll();
    battleSystem.beginBattle();
    battleSystem.update(1, 1);

    const enemyHp = ecs.getComponent<HealthComponent>(enemy, 'health')!.current;
    expect(enemyHp).toBe(100);
  });
});

describe('BattleSystem — activateSkill', () => {
  function makePlayer(atk = 20) {
    const e = makeUnit({ name: 'Стрелок', side: 'player', hp: 200, atk, def: 0 });
    ecs.addComponent<ActiveSkillsComponent>(e, 'activeSkills', {
      skills: [
        { id: 'precise_shot', name: 'Точный выстрел', icon: '', cooldown: 8, currentCd: 0 },
        { id: 'volley', name: 'Залп', icon: '', cooldown: 12, currentCd: 0 },
      ]
    });
    return e;
  }

  it('Точный выстрел наносит 250% ATK урона цели', () => {
    const player = makePlayer(20);
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 500, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;

    battleSystem.activateSkill(player.id, 0);

    const expectedDmg = Math.floor(2.5 * 20 * 100 / (100 + 0)); // 50
    const enemyHp = ecs.getComponent<HealthComponent>(enemy, 'health')!.current;
    expect(enemyHp).toBe(500 - expectedDmg);
  });

  it('Точный выстрел ставит кулдаун 8с', () => {
    const player = makePlayer();
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 500, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;

    battleSystem.activateSkill(player.id, 0);

    const skills = ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills;
    expect(skills[0].currentCd).toBe(8);
  });

  it('Точный выстрел не активируется на кулдауне', () => {
    const player = makePlayer();
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 500, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;
    ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills[0].currentCd = 5;

    const result = battleSystem.activateSkill(player.id, 0);
    expect(result).toBe(false);
    expect(ecs.getComponent<HealthComponent>(enemy, 'health')!.current).toBe(500);
  });

  it('Залп наносит урон всем врагам', () => {
    const player = makePlayer(20);
    const enemy1 = makeUnit({ name: 'Враг1', side: 'enemy', hp: 500, atk: 0, def: 0 });
    const enemy2 = makeUnit({ name: 'Враг2', side: 'enemy', hp: 500, atk: 0, def: 0 });

    battleSystem.activateSkill(player.id, 1);

    const expectedDmg = Math.floor(0.8 * 20 * 100 / (100 + 0)); // 16
    expect(ecs.getComponent<HealthComponent>(enemy1, 'health')!.current).toBe(500 - expectedDmg);
    expect(ecs.getComponent<HealthComponent>(enemy2, 'health')!.current).toBe(500 - expectedDmg);
  });

  it('Залп ставит кулдаун 12с', () => {
    const player = makePlayer();
    makeUnit({ name: 'Враг', side: 'enemy', hp: 500, atk: 0, def: 0 });

    battleSystem.activateSkill(player.id, 1);

    const skills = ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills;
    expect(skills[1].currentCd).toBe(12);
  });

  it('Пронзающий выстрел игнорирует часть защиты текущей цели', () => {
    const player = makePlayer(40);
    ecs.addComponent<CharIdComponent>(player, 'charId', { charId: 'archer' });
    ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills.push({
      id: 'piercing_shot',
      name: 'Пронзающий выстрел',
      icon: '',
      cooldown: 8,
      currentCd: 0,
    });
    const enemy = makeUnit({ name: 'Бронник', side: 'enemy', hp: 500, atk: 0, def: 100 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;

    expect(battleSystem.activateSkill(player.id, 2)).toBe(true);

    const expectedDmg = Math.floor((1.35 * 40) * 100 / (100 + 50));
    expect(ecs.getComponent<HealthComponent>(enemy, 'health')!.current).toBe(500 - expectedDmg);
    expect(ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills[2].currentCd).toBe(8);
  });

  it('Прижать наносит урон и накладывает stun', () => {
    const player = makePlayer(30);
    ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills.push({
      id: 'pinning_shot',
      name: 'Прижать',
      icon: '',
      cooldown: 9,
      currentCd: 0,
    });
    const enemy = makeUnit({ name: 'Кастер', side: 'enemy', hp: 200, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;

    expect(battleSystem.activateSkill(player.id, 2)).toBe(true);

    const expectedDmg = Math.floor(0.8 * 30);
    expect(ecs.getComponent<HealthComponent>(enemy, 'health')!.current).toBe(200 - expectedDmg);
    expect(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects')?.effects)
      .toEqual(expect.arrayContaining([expect.objectContaining({ type: 'stun' })]));
    expect(ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills')!.skills[2].currentCd).toBe(9);
  });

  it('Тленный болт наносит урон и накладывает poison', () => {
    const player = makeUnit({ name: 'Зара', side: 'player', hp: 110, atk: 30, def: 4 });
    ecs.addComponent<ActiveSkillsComponent>(player, 'activeSkills', {
      skills: [{ id: 'decay_bolt', name: 'Тленный болт', icon: '', cooldown: 7, currentCd: 0 }],
    });
    const enemy = makeUnit({ name: 'Щитовик', side: 'enemy', hp: 200, atk: 0, def: 10 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;

    expect(battleSystem.activateSkill(player.id, 0)).toBe(true);

    const expectedDmg = Math.floor((1.1 * 30) * 100 / (100 + 10));
    expect(ecs.getComponent<HealthComponent>(enemy, 'health')!.current).toBe(200 - expectedDmg);
    expect(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects')?.effects)
      .toEqual(expect.arrayContaining([expect.objectContaining({ type: 'poison' })]));
  });

  it('Пепельные путы накладывают stun', () => {
    const player = makeUnit({ name: 'Зара', side: 'player', hp: 110, atk: 30, def: 4 });
    ecs.addComponent<ActiveSkillsComponent>(player, 'activeSkills', {
      skills: [{ id: 'ash_bind', name: 'Пепельные путы', icon: '', cooldown: 9, currentCd: 0 }],
    });
    const enemy = makeUnit({ name: 'Кастер', side: 'enemy', hp: 200, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(player, 'target')!.targetId = enemy.id;

    expect(battleSystem.activateSkill(player.id, 0)).toBe(true);

    expect(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects')?.effects)
      .toEqual(expect.arrayContaining([expect.objectContaining({ type: 'stun' })]));
  });

  it('Рёв ярости и Железная выдержка дают Кайосу self statuses', () => {
    const player = makeUnit({ name: 'Кайос', side: 'player', hp: 240, atk: 20, def: 6 });
    ecs.addComponent<ActiveSkillsComponent>(player, 'activeSkills', {
      skills: [
        { id: 'frenzy_roar', name: 'Рёв ярости', icon: '', cooldown: 8, currentCd: 0 },
        { id: 'iron_gut', name: 'Железная выдержка', icon: '', cooldown: 10, currentCd: 0 },
      ],
    });

    expect(battleSystem.activateSkill(player.id, 0)).toBe(true);
    expect(battleSystem.activateSkill(player.id, 1)).toBe(true);

    expect(ecs.getComponent<StatusEffectsComponent>(player, 'statusEffects')?.effects)
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ type: 'rallied' }),
        expect.objectContaining({ type: 'shield' }),
      ]));
  });

  it('Костяные шипы бьют цель, а Нить жизни защищает слабого союзника', () => {
    const grim = makeUnit({ name: 'Грим', side: 'player', hp: 140, atk: 22, def: 8 });
    ecs.addComponent<ActiveSkillsComponent>(grim, 'activeSkills', {
      skills: [
        { id: 'bone_spikes', name: 'Костяные шипы', icon: '', cooldown: 8, currentCd: 0 },
        { id: 'life_link', name: 'Нить жизни', icon: '', cooldown: 11, currentCd: 0 },
      ],
    });
    const ally = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 12, def: 8 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 30;
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 200, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(grim, 'target')!.targetId = enemy.id;

    expect(battleSystem.activateSkill(grim.id, 0)).toBe(true);
    expect(ecs.getComponent<HealthComponent>(enemy, 'health')!.current).toBe(178);

    expect(battleSystem.activateSkill(grim.id, 1)).toBe(true);
    expect(ecs.getComponent<StatusEffectsComponent>(ally, 'statusEffects')?.effects)
      .toEqual(expect.arrayContaining([expect.objectContaining({ type: 'shield' })]));
  });
});

describe('BattleSystem — навык лечения', () => {
  it('лечит союзника с наименьшим HP', () => {
    const healer = makeUnit({ name: 'Лекарь', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'heal', type: 'heal', value: 0.3, cooldown: 5, currentCd: 0,
      targetType: 'lowest_hp_ally',
    });

    const ally = makeUnit({ name: 'Союзник', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 40; // 40% HP

    battleSystem.update(1.0, 1.0);

    const allyHp = ecs.getComponent<HealthComponent>(ally, 'health')!.current;
    expect(allyHp).toBeGreaterThan(40); // получил лечение
  });

  it('не превышает максимальное HP при лечении', () => {
    const healer = makeUnit({ name: 'Лекарь', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'heal', type: 'heal', value: 1.0, cooldown: 5, currentCd: 0,
      targetType: 'lowest_hp_ally',
    });

    const ally = makeUnit({ name: 'Союзник', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 10;

    battleSystem.update(1.0, 1.0);

    const allyHp = ecs.getComponent<HealthComponent>(ally, 'health')!.current;
    expect(allyHp).toBe(100);
  });
});

describe('BattleSystem — эффекты экипировки', () => {
  it('лук охотника на демонов накладывает marked базовой атакой', () => {
    expect(roster.addItem('demon_hunter_bow')).toBe(true);
    expect(roster.setEquipment('archer', 'weapon', 'demon_hunter_bow')).toBe(true);

    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 20, def: 0 });
    ecs.addComponent<CharIdComponent>(hero, 'charId', { charId: 'archer' });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 60, def: 0, atk: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;

    expect(battleSystem.triggerBasicAttack(hero.id)).toBe(true);

    expect(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects')?.effects)
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ type: 'marked' }),
      ]));
  });

  it('чешуйчатая броня ограничивает входящий урон 15 HP за удар', () => {
    roster.unlock('healer');
    expect(roster.addItem('scale_mail')).toBe(true);
    expect(roster.setEquipment('healer', 'armor', 'scale_mail')).toBe(true);

    const attacker = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 60, def: 0 });
    const healer = makeUnit({ name: 'Фрея', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.addComponent<CharIdComponent>(healer, 'charId', { charId: 'healer' });
    ecs.getComponent<TargetComponent>(attacker, 'target')!.targetId = healer.id;

    battleSystem.update(1.0, 1.0);

    expect(ecs.getComponent<HealthComponent>(healer, 'health')!.current).toBe(85);
  });
});

describe('BattleSystem — sprint 19 skills and statuses', () => {
  function makeHeroWithCharId(opts: {
    name: string;
    charId: 'archer' | 'healer' | 'paladin';
    hp: number;
    atk: number;
    def: number;
  }) {
    const entity = makeUnit({
      name: opts.name,
      side: 'player',
      hp: opts.hp,
      atk: opts.atk,
      def: opts.def,
    });
    ecs.addComponent<CharIdComponent>(entity, 'charId', { charId: opts.charId });
    return entity;
  }

  it('mark накладывает marked, а союзники бьют цель сильнее на 15%', () => {
    const archer = makeHeroWithCharId({ name: 'Лира', charId: 'archer', hp: 200, atk: 12, def: 8 });
    ecs.addComponent<ActiveSkillsComponent>(archer, 'activeSkills', {
      skills: [{ id: 'mark', name: 'Отметить цель', icon: '🏹', cooldown: 6, currentCd: 0 }],
    });
    const ally = makeUnit({ name: 'Союзник', side: 'player', hp: 100, atk: 20, def: 0 });
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 10, def: 0 });
    ecs.getComponent<TargetComponent>(archer, 'target')!.targetId = enemy.id;
    ecs.getComponent<TargetComponent>(ally, 'target')!.targetId = enemy.id;

    expect(battleSystem.activateSkill(archer.id, 0)).toBe(true);
    expect(ecs.getComponent<StatusEffectsComponent>(enemy, 'statusEffects')?.effects[0]?.type).toBe('marked');

    battleSystem.update(1, 1);

    expect(ecs.getComponent<HealthComponent>(enemy, 'health')!.current).toBe(100 - 23);
  });

  it('faith_shield поглощает следующий удар и снимается', () => {
    const healer = makeHeroWithCharId({ name: 'Фрея', charId: 'healer', hp: 80, atk: 5, def: 3 });
    ecs.addComponent<ActiveSkillsComponent>(healer, 'activeSkills', {
      skills: [{ id: 'faith_shield', name: 'Щит веры', icon: '✨', cooldown: 10, currentCd: 0 }],
    });
    const ally = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 10, def: 0 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 40;
    const enemy = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 20, def: 0 });
    ecs.getComponent<TargetComponent>(enemy, 'target')!.targetId = ally.id;

    expect(battleSystem.activateSkill(healer.id, 0)).toBe(true);
    expect(ecs.getComponent<StatusEffectsComponent>(ally, 'statusEffects')?.effects[0]?.type).toBe('shield');

    battleSystem.update(1, 1);

    expect(ecs.getComponent<HealthComponent>(ally, 'health')!.current).toBe(40);
    expect(ecs.getComponent<StatusEffectsComponent>(ally, 'statusEffects')?.effects.some(effect => effect.type === 'shield') ?? false)
      .toBe(false);
  });

  it('лечение с узлом регенерации накладывает regeneration и дотягивает HP тиками', () => {
    const healerState = roster.getState('healer')!;
    healerState.unlocked = true;
    healerState.skillPoints = 2;
    roster.unlockSkillNode('healer', 'healer_nature_1');
    roster.unlockSkillNode('healer', 'healer_nature_2');

    const healer = makeHeroWithCharId({ name: 'Фрея', charId: 'healer', hp: 80, atk: 5, def: 3 });
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'ally_heal',
      type: 'heal',
      value: 0.2,
      cooldown: 4,
      currentCd: 0,
      targetType: 'lowest_hp_ally',
    });
    const ally = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 12, def: 8 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 40;

    expect(battleSystem.activateEntitySkill(healer.id)).toBe(true);

    expect(ecs.getComponent<StatusEffectsComponent>(ally, 'statusEffects')?.effects.some(effect => effect.type === 'regeneration') ?? false)
      .toBe(true);
    const afterHeal = ecs.getComponent<HealthComponent>(ally, 'health')!.current;

    battleSystem.update(0.1, 1.2);

    expect(ecs.getComponent<HealthComponent>(ally, 'health')!.current).toBeGreaterThan(afterHeal);
  });

  it('провокация с боевым кличем даёт rallied союзнику', () => {
    const paladinState = roster.getState('paladin')!;
    paladinState.unlocked = true;
    paladinState.skillPoints = 1;
    roster.unlockSkillNode('paladin', 'paladin_command_1');

    const paladin = makeHeroWithCharId({ name: 'Эйтан', charId: 'paladin', hp: 300, atk: 8, def: 20 });
    ecs.addComponent<SkillComponent>(paladin, 'skill', {
      id: 'taunt',
      type: 'taunt',
      value: 0,
      cooldown: 6,
      currentCd: 0,
      targetType: 'all_enemies',
    });
    const ally = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 20, def: 0 });

    expect(battleSystem.activateEntitySkill(paladin.id)).toBe(true);
    expect(ecs.getComponent<StatusEffectsComponent>(ally, 'statusEffects')?.effects.some(effect => effect.type === 'rallied') ?? false)
      .toBe(true);
  });

  it('cover_ally перенаправляет следующий удар в паладина', () => {
    const paladin = makeHeroWithCharId({ name: 'Эйтан', charId: 'paladin', hp: 300, atk: 8, def: 20 });
    ecs.addComponent<ActiveSkillsComponent>(paladin, 'activeSkills', {
      skills: [{ id: 'cover_ally', name: 'Прикрыть', icon: '🛡️', cooldown: 9, currentCd: 0 }],
    });
    const ally = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 12, def: 0 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 20;
    const enemy = makeUnit({ name: 'Громила', side: 'enemy', hp: 100, atk: 30, def: 0 });
    ecs.getComponent<TargetComponent>(enemy, 'target')!.targetId = ally.id;

    expect(battleSystem.activateSkill(paladin.id, 0)).toBe(true);

    battleSystem.update(1, 1);

    expect(ecs.getComponent<HealthComponent>(ally, 'health')!.current).toBe(20);
    expect(ecs.getComponent<HealthComponent>(paladin, 'health')!.current).toBeLessThan(300);
  });
});

describe('BattleSystem — sprint 21 enemy mechanics', () => {
  it('смерть шамана снимает rallied с союзников', () => {
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 120, def: 0 });
    const shaman = makeUnit({ name: 'Шаман', side: 'enemy', hp: 40, atk: 0, def: 0 });
    const brute = makeUnit({ name: 'Болотник', side: 'enemy', hp: 80, atk: 10, def: 0 });
    ecs.addComponent<CharIdComponent>(shaman, 'charId', { charId: 'swamp_shaman' });
    ecs.addComponent<StatusEffectsComponent>(brute, 'statusEffects', {
      effects: [{ type: 'rallied', duration: 6 }],
    });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = shaman.id;

    expect(battleSystem.triggerBasicAttack(hero.id)).toBe(true);

    expect(ecs.getEntity(shaman.id)).toBeUndefined();
    expect(ecs.getComponent<StatusEffectsComponent>(brute, 'statusEffects')?.effects).toEqual([]);
  });

  it('summon-скилл создаёт миньона только до лимита', () => {
    const summoner = makeUnit({ name: 'Призыватель', side: 'enemy', hp: 100, atk: 0, def: 0 });
    const hero = makeUnit({ name: 'Герой', side: 'player', hp: 100, atk: 10, def: 0 });
    ecs.addComponent<SkillComponent>(summoner, 'skill', {
      id: 'cave_summon',
      type: 'summon',
      value: 0,
      cooldown: 6,
      currentCd: 0,
      targetType: 'self',
      tags: ['summon'],
      summon: {
        limit: 1,
        template: {
          name: 'Миньон',
          color: 0x999999,
          hp: 30,
          atk: 6,
          def: 2,
          attackCooldown: 1.5,
          characterClass: 'warrior',
          attackType: 'melee',
        },
      },
    });
    ecs.getComponent<TargetComponent>(summoner, 'target')!.targetId = hero.id;

    battleSystem.update(1, 1);
    battleSystem.update(1, 2);

    const summons = ecs.getEntities().filter(entity => ecs.getComponent<NameComponent>(entity, 'name')?.name === 'Миньон');
    expect(summons).toHaveLength(1);
  });

  it('shield полностью поглощает удар, пока не будет снят', () => {
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 20, def: 0 });
    const shieldBearer = makeUnit({ name: 'Щитовик', side: 'enemy', hp: 80, atk: 0, def: 0 });
    ecs.addComponent<StatusEffectsComponent>(shieldBearer, 'statusEffects', {
      effects: [{ type: 'shield', duration: 12, power: 20 }],
    });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = shieldBearer.id;

    expect(battleSystem.triggerBasicAttack(hero.id)).toBe(true);
    expect(ecs.getComponent<HealthComponent>(shieldBearer, 'health')!.current).toBe(80);
    expect(ecs.getComponent<StatusEffectsComponent>(shieldBearer, 'statusEffects')?.effects).toEqual([]);

    ecs.getComponent<CooldownComponent>(hero, 'cooldown')!.current = 0;
    expect(battleSystem.triggerBasicAttack(hero.id)).toBe(true);
    expect(ecs.getComponent<HealthComponent>(shieldBearer, 'health')!.current).toBe(60);
  });

  it('босс меняет фазу и уязвимость по HP', () => {
    const archer = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 10, def: 0 });
    ecs.addComponent<CharacterClassComponent>(archer, 'characterClass', { characterClass: 'archer', attackType: 'ranged' });
    const mage = makeUnit({ name: 'Зара', side: 'player', hp: 100, atk: 10, def: 0 });
    ecs.addComponent<CharacterClassComponent>(mage, 'characterClass', { characterClass: 'mage', attackType: 'magic' });
    const boss = makeUnit({ name: 'Маршал бездны', side: 'enemy', hp: 100, atk: 0, def: 0 });
    ecs.addComponent<CharacterClassComponent>(boss, 'characterClass', { characterClass: 'mage', attackType: 'magic' });
    ecs.addComponent<DamageAffinityComponent>(boss, 'damageAffinity', { vulnerableTo: 'ranged', multiplier: 1.6, fallbackMultiplier: 0.75 });
    ecs.addComponent<SkillComponent>(boss, 'skill', {
      id: 'phase1',
      type: 'attack',
      value: 10,
      cooldown: 5,
      currentCd: 0,
      targetType: 'enemy',
    });
    ecs.addComponent<BossPhaseComponent>(boss, 'bossPhase', {
      currentPhaseIndex: 0,
      phases: [
        {
          thresholdHpRatio: 1,
          label: 'Стрелы',
          attackType: 'magic',
          vulnerableTo: 'ranged',
          vulnerabilityMultiplier: 1.6,
          fallbackMultiplier: 0.75,
          skill: { id: 'phase1', type: 'attack', value: 10, cooldown: 5, targetType: 'enemy' },
        },
        {
          thresholdHpRatio: 0.7,
          label: 'Пламя',
          attackType: 'magic',
          vulnerableTo: 'magic',
          vulnerabilityMultiplier: 1.7,
          fallbackMultiplier: 0.7,
          skill: { id: 'phase2', type: 'attack', value: 10, cooldown: 5, targetType: 'enemy' },
        },
      ],
    });
    ecs.getComponent<TargetComponent>(archer, 'target')!.targetId = boss.id;
    ecs.getComponent<TargetComponent>(mage, 'target')!.targetId = boss.id;

    expect(battleSystem.triggerBasicAttack(archer.id)).toBe(true);
    expect(ecs.getComponent<HealthComponent>(boss, 'health')!.current).toBe(84);

    ecs.getComponent<HealthComponent>(boss, 'health')!.current = 65;
    ecs.getComponent<CooldownComponent>(archer, 'cooldown')!.current = 5;
    ecs.getComponent<CooldownComponent>(mage, 'cooldown')!.current = 5;
    battleSystem.update(0.2, 1);
    ecs.getComponent<CooldownComponent>(mage, 'cooldown')!.current = 0;
    expect(battleSystem.triggerBasicAttack(mage.id)).toBe(true);

    expect(ecs.getComponent<SkillComponent>(boss, 'skill')?.id).toBe('phase2');
    expect(ecs.getComponent<DamageAffinityComponent>(boss, 'damageAffinity')).toMatchObject({ vulnerableTo: 'magic' });
    expect(ecs.getComponent<HealthComponent>(boss, 'health')!.current).toBe(48);
  });
});
