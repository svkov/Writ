import { describe, it, expect, beforeEach } from 'vitest';
import { ecs } from '../core/ecs';
import { battleSystem } from '../core/battleSystem';
import {
  StatsComponent, HealthComponent, CooldownComponent,
  TargetComponent, NameComponent, FactionComponent, SkillComponent,
  ActiveSkillsComponent
} from '../core/components';

// Вспомогательная функция: создать бойца с базовым набором компонентов
function makeUnit(opts: {
  name: string;
  side: 'player' | 'enemy';
  hp: number;
  atk: number;
  def: number;
  attackCooldown?: number;
}) {
  const e = ecs.createEntity();
  ecs.addComponent<NameComponent>(e, 'name', { name: opts.name });
  ecs.addComponent<FactionComponent>(e, 'faction', { side: opts.side });
  ecs.addComponent<HealthComponent>(e, 'health', { current: opts.hp, max: opts.hp });
  ecs.addComponent<StatsComponent>(e, 'stats', { atk: opts.atk, def: opts.def, attackCooldown: opts.attackCooldown ?? 1.0 });
  ecs.addComponent<CooldownComponent>(e, 'cooldown', { current: 0, max: opts.attackCooldown ?? 1.0 });
  ecs.addComponent<TargetComponent>(e, 'target', { targetId: null });
  return e;
}

beforeEach(() => {
  ecs.reset();
  battleSystem['lastTick'] = 0;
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
