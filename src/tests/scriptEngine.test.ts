import { describe, it, expect, beforeEach } from 'vitest';
import { ecs } from '../core/ecs';
import { scriptEngine } from '../core/scriptEngine';
import {
  HealthComponent, CooldownComponent, TargetComponent,
  NameComponent, FactionComponent, ActiveSkillsComponent,
  StatsComponent, TransformComponent, SkillComponent,
  CharacterClassComponent
} from '../core/components';

function makePlayer(hp = 200, cdReady = true) {
  const e = ecs.createEntity();
  ecs.addComponent<NameComponent>(e, 'name', { name: 'Стрелок' });
  ecs.addComponent<FactionComponent>(e, 'faction', { side: 'player' });
  ecs.addComponent<HealthComponent>(e, 'health', { current: hp, max: 200 });
  ecs.addComponent<CooldownComponent>(e, 'cooldown', { current: cdReady ? 0 : 1.0, max: 1.2 });
  ecs.addComponent<TargetComponent>(e, 'target', { targetId: null });
  ecs.addComponent<TransformComponent>(e, 'transform', { x: 100, y: 300, width: 50, height: 50, color: 0x3498db });
  ecs.addComponent<StatsComponent>(e, 'stats', { atk: 12, def: 8, attackCooldown: 1.2 });
  ecs.addComponent<ActiveSkillsComponent>(e, 'activeSkills', {
    skills: [
      { id: 'precise_shot', name: 'Точный выстрел', cooldown: 8, currentCd: 0 },
      { id: 'volley', name: 'Залп', cooldown: 12, currentCd: 5 },
    ]
  });
  return e;
}

function makeEnemy(name: string, hp = 120, characterClass?: 'warrior' | 'archer' | 'mage' | 'support') {
  const e = ecs.createEntity();
  ecs.addComponent<NameComponent>(e, 'name', { name });
  ecs.addComponent<FactionComponent>(e, 'faction', { side: 'enemy' });
  ecs.addComponent<HealthComponent>(e, 'health', { current: hp, max: hp });
  ecs.addComponent<TransformComponent>(e, 'transform', { x: 400, y: 200, width: 60, height: 60, color: 0xe74c3c });
  if (characterClass) {
    ecs.addComponent<CharacterClassComponent>(e, 'characterClass', { characterClass });
  }
  return e;
}

beforeEach(() => {
  ecs.reset();
  scriptEngine.stop();
  scriptEngine.clearAll();
});

describe('ScriptEngine — условия', () => {
  it('always — всегда true', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, { type: 'always' })).toBe(true);
  });

  it('target_dead — нет цели = true', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, { type: 'target_dead' })).toBe(true);
  });

  it('target_dead — цель жива = false', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, { type: 'target_dead' })).toBe(false);
  });

  it('hp_below — HP ниже порога = true', () => {
    const p = makePlayer(80); // 80/200 = 40%
    expect(scriptEngine.checkCondition(p.id, { type: 'hp_below', value: 50 })).toBe(true);
  });

  it('hp_below — HP выше порога = false', () => {
    const p = makePlayer(150); // 150/200 = 75%
    expect(scriptEngine.checkCondition(p.id, { type: 'hp_below', value: 50 })).toBe(false);
  });

  it('cooldown_ready — кулдаун 0 = true', () => {
    const p = makePlayer(200, true);
    expect(scriptEngine.checkCondition(p.id, { type: 'cooldown_ready' })).toBe(true);
  });

  it('cooldown_ready — кулдаун > 0 = false', () => {
    const p = makePlayer(200, false);
    expect(scriptEngine.checkCondition(p.id, { type: 'cooldown_ready' })).toBe(false);
  });

  it('skill_ready — скилл 0 готов = true', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, { type: 'skill_ready', value: 0 })).toBe(true);
  });

  it('skill_ready — скилл 1 на кулдауне = false', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, { type: 'skill_ready', value: 1 })).toBe(false);
  });

  it('skill_ready — Лекарь: skill компонент готов = true', () => {
    const e = ecs.createEntity();
    ecs.addComponent<FactionComponent>(e, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(e, 'health', { current: 80, max: 80 });
    ecs.addComponent<SkillComponent>(e, 'skill', {
      id: 'ally_heal', type: 'heal', value: 0.2, cooldown: 4, currentCd: 0,
      targetType: 'lowest_hp_ally',
    });
    expect(scriptEngine.checkCondition(e.id, { type: 'skill_ready', value: 0 })).toBe(true);
  });

  it('skill_ready — Лекарь: skill на кулдауне = false', () => {
    const e = ecs.createEntity();
    ecs.addComponent<FactionComponent>(e, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(e, 'health', { current: 80, max: 80 });
    ecs.addComponent<SkillComponent>(e, 'skill', {
      id: 'ally_heal', type: 'heal', value: 0.2, cooldown: 4, currentCd: 3.5,
      targetType: 'lowest_hp_ally',
    });
    expect(scriptEngine.checkCondition(e.id, { type: 'skill_ready', value: 0 })).toBe(false);
  });

  it('enemy_type_present — Лекарь есть = true', () => {
    const p = makePlayer();
    makeEnemy('Лекарь');
    expect(scriptEngine.checkCondition(p.id, { type: 'enemy_type_present', value: 'Лекарь' })).toBe(true);
  });

  it('enemy_type_present — Лекаря нет = false', () => {
    const p = makePlayer();
    makeEnemy('Громила');
    expect(scriptEngine.checkCondition(p.id, { type: 'enemy_type_present', value: 'Лекарь' })).toBe(false);
  });

  it('ally_hp_below — союзник ниже порога = true', () => {
    const p = makePlayer(); // 200/200
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 30, max: 80 }); // ~37%
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_hp_below', value: 50 })).toBe(true);
  });

  it('ally_hp_below — все союзники выше порога = false', () => {
    const p = makePlayer(); // 200/200
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 70, max: 80 }); // ~87%
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_hp_below', value: 50 })).toBe(false);
  });

  it('ally_hp_below — враги с низким HP не влияют = false', () => {
    const p = makePlayer();
    makeEnemy('Громила', 1); // 1/120 HP — очень низко, но враг
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_hp_below', value: 50 })).toBe(false);
  });

  it('ally_under_attack — атакованный союзник помечен = true', () => {
    const p = makePlayer();
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 70, max: 80 });
    scriptEngine.markAttacked(ally.id);
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_under_attack' })).toBe(true);
  });

  it('ally_under_attack — никто не атакован = false', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_under_attack' })).toBe(false);
  });

  it('ally_under_attack — после clearAttackedThisTick = false', () => {
    const p = makePlayer();
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 70, max: 80 });
    scriptEngine.markAttacked(ally.id);
    scriptEngine.clearAttackedThisTick();
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_under_attack' })).toBe(false);
  });

  it('ally_under_attack — атакованный враг не влияет = false', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    scriptEngine.markAttacked(enemy.id);
    expect(scriptEngine.checkCondition(p.id, { type: 'ally_under_attack' })).toBe(false);
  });

  it('enemy_class_present — враг нужного класса есть = true', () => {
    const p = makePlayer();
    makeEnemy('Жрец', 80, 'support');
    expect(scriptEngine.checkCondition(p.id, { type: 'enemy_class_present', value: 'support' })).toBe(true);
  });

  it('enemy_class_present — врагов нужного класса нет = false', () => {
    const p = makePlayer();
    makeEnemy('Громила', 120, 'warrior');
    expect(scriptEngine.checkCondition(p.id, { type: 'enemy_class_present', value: 'support' })).toBe(false);
  });

  it('enemy_class_present — мёртвый враг нужного класса не считается = false', () => {
    const p = makePlayer();
    makeEnemy('Жрец', 0, 'support');
    expect(scriptEngine.checkCondition(p.id, { type: 'enemy_class_present', value: 'support' })).toBe(false);
  });

  it('enemy_class_present — союзник нужного класса не считается = false', () => {
    const p = makePlayer();
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 80, max: 80 });
    ecs.addComponent<CharacterClassComponent>(ally, 'characterClass', { characterClass: 'support' });
    expect(scriptEngine.checkCondition(p.id, { type: 'enemy_class_present', value: 'support' })).toBe(false);
  });
});

describe('ScriptEngine — evaluateScript', () => {
  it('возвращает null если скрипт не запущен', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [{ id: 'r1', condition: { type: 'always' }, action: { type: 'attack_target' } }]);
    expect(scriptEngine.evaluateScript(p.id)).toBeNull();
  });

  it('возвращает null если нет правил', () => {
    const p = makePlayer();
    scriptEngine.start();
    expect(scriptEngine.evaluateScript(p.id)).toBeNull();
  });

  it('возвращает действие первого сработавшего правила', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'hp_below', value: 50 }, action: { type: 'wait' } },
      { id: 'r2', condition: { type: 'cooldown_ready' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.type).toBe('attack_target');
    expect(action?.ruleId).toBe('r2');
  });

  it('activeRuleId обновляется после evaluateScript', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'always' }, action: { type: 'wait' } },
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    expect(scriptEngine.getActiveRuleId(p.id)).toBe('r1');
  });

  it('activeRuleId сбрасывается при stop()', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'always' }, action: { type: 'wait' } },
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    scriptEngine.stop();
    expect(scriptEngine.getActiveRuleId(p.id)).toBeNull();
  });

  it('приоритет: первое правило перекрывает второе', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'cooldown_ready' }, action: { type: 'wait' } },
      { id: 'r2', condition: { type: 'always' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.ruleId).toBe('r1');
  });

  it('switch-правило не блокирует action-правило (двухпроходная логика)', () => {
    const p = makePlayer();
    const healer = makeEnemy('Лекарь', 80);
    const brute  = makeEnemy('Громила', 120);
    // Изначально целимся в Громилу
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'enemy_type_present', value: 'Лекарь' }, action: { type: 'switch_target_by_name', value: 'Лекарь' } },
      { id: 'r2', condition: { type: 'cooldown_ready' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);

    // Цель должна переключиться на Лекаря
    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(healer.id);

    // И вернуть атаку (не null и не switch)
    expect(action?.type).toBe('attack_target');
    expect(action?.ruleId).toBe('r2');
  });

  it('если только switch-правила сработали — возвращает null', () => {
    const p = makePlayer();
    makeEnemy('Лекарь', 80);

    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'enemy_type_present', value: 'Лекарь' }, action: { type: 'switch_target_by_name', value: 'Лекарь' } },
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);

    expect(action).toBeNull();
    // Но activeRuleId всё равно указывает на сработавший switch
    expect(scriptEngine.getActiveRuleId(p.id)).toBe('r1');
  });

  it('разные entity имеют независимые скрипты', () => {
    const p1 = makePlayer();
    const p2 = makePlayer();

    scriptEngine.setEntityRules(p1.id, [
      { id: 'r1', condition: { type: 'always' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.setEntityRules(p2.id, [
      { id: 'r2', condition: { type: 'always' }, action: { type: 'wait' } },
    ]);
    scriptEngine.start();

    const a1 = scriptEngine.evaluateScript(p1.id);
    const a2 = scriptEngine.evaluateScript(p2.id);

    expect(a1?.type).toBe('attack_target');
    expect(a2?.type).toBe('wait');
    expect(scriptEngine.getActiveRuleId(p1.id)).toBe('r1');
    expect(scriptEngine.getActiveRuleId(p2.id)).toBe('r2');
  });

  it('switch_target_highest_hp — переключается на врага с максимальным HP', () => {
    const p = makePlayer();
    const weakEnemy = makeEnemy('Скелет', 40);
    const strongEnemy = makeEnemy('Громила', 200);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = weakEnemy.id;

    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'always' }, action: { type: 'switch_target_highest_hp' } },
      { id: 'r2', condition: { type: 'cooldown_ready' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(strongEnemy.id);
  });

  it('switch_target_by_class — переключается на врага нужного класса с мин. HP', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Громила', 120, 'warrior');
    const support1 = makeEnemy('Жрец 1', 80, 'support');
    const support2 = makeEnemy('Жрец 2', 50, 'support');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;

    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'enemy_class_present', value: 'support' }, action: { type: 'switch_target_by_class', value: 'support' } },
      { id: 'r2', condition: { type: 'cooldown_ready' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(support2.id); // выбирает с мин. HP
  });

  it('switch_target_by_class — не переключается если нет живых врагов нужного класса', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Громила', 120, 'warrior');
    makeEnemy('Жрец', 0, 'support'); // мёртвый
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;

    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'always' }, action: { type: 'switch_target_by_class', value: 'support' } },
      { id: 'r2', condition: { type: 'cooldown_ready' }, action: { type: 'attack_target' } },
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(warrior.id); // остаётся на воине
  });

  it('clearAll — сбрасывает все правила и activeRuleId', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', condition: { type: 'always' }, action: { type: 'wait' } },
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    scriptEngine.clearAll();

    expect(scriptEngine.getEntityRules(p.id)).toHaveLength(0);
    expect(scriptEngine.getActiveRuleId(p.id)).toBeNull();
  });
});
