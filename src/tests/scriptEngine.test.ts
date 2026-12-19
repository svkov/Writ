import { describe, it, expect, beforeEach } from 'vitest';
import { ecs } from '../core/ecs';
import { createBasicAttackScript } from '../core/ruleTemplates';
import { setQuickTarget } from '../edition/quickRules';
import {
  scriptEngine,
  Rule,
  ConditionBlock,
  ActionBlock,
  getActionLabel,
  getCharacterSkillDefs,
  getConditionPercentageOptions,
  getConditionStatusOptions,
  getSkillDisplayName,
  getRuleLabel,
  createPriorityScript,
  createParallelScript,
} from '../core/scriptEngine';
import {
  HealthComponent, CooldownComponent, TargetComponent,
  NameComponent, FactionComponent, ActiveSkillsComponent,
  StatsComponent, TransformComponent, SkillComponent,
  CharacterClassComponent, SkillTag, StatusEffect, StatusEffectsComponent, AttackType,
} from '../core/components';
import { roster } from '../core/roster';

function cond(subject: ConditionBlock['subject'], predicate: ConditionBlock['predicate'], param: ConditionBlock['param'] = null): ConditionBlock {
  return { subject, predicate, param };
}
function act(type: ActionBlock['type'], param: ActionBlock['param'] = null): ActionBlock {
  return { type, param };
}
function rule(id: string, condition: ConditionBlock, action: ActionBlock): Rule {
  return { id, condition, action, enabled: true };
}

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
      { id: 'precise_shot', name: 'Точный выстрел', icon: '🎯', cooldown: 8, currentCd: 0 },
      { id: 'volley',       name: 'Залп',           icon: '💥', cooldown: 12, currentCd: 5 },
    ]
  });
  return e;
}

function makePaladin(cdReady = true) {
  const e = ecs.createEntity();
  ecs.addComponent<NameComponent>(e, 'name', { name: 'Эйтан' });
  ecs.addComponent<FactionComponent>(e, 'faction', { side: 'player' });
  ecs.addComponent<HealthComponent>(e, 'health', { current: 300, max: 300 });
  ecs.addComponent<CooldownComponent>(e, 'cooldown', { current: cdReady ? 0 : 1.0, max: 1.8 });
  ecs.addComponent<TargetComponent>(e, 'target', { targetId: null });
  ecs.addComponent<TransformComponent>(e, 'transform', { x: 100, y: 300, width: 70, height: 70, color: 0x3498db });
  ecs.addComponent<StatsComponent>(e, 'stats', { atk: 8, def: 20, attackCooldown: 1.8 });
  ecs.addComponent<SkillComponent>(e, 'skill', {
    id: 'taunt',
    type: 'taunt',
    value: 0,
    cooldown: 6,
    currentCd: 3,
    targetType: 'self',
  });
  return e;
}

function makeEnemy(name: string, hp = 120, characterClass?: 'warrior' | 'archer' | 'mage' | 'support', skillTags?: SkillTag[], attackType?: AttackType) {
  const e = ecs.createEntity();
  ecs.addComponent<NameComponent>(e, 'name', { name });
  ecs.addComponent<FactionComponent>(e, 'faction', { side: 'enemy' });
  ecs.addComponent<HealthComponent>(e, 'health', { current: hp, max: hp });
  ecs.addComponent<TransformComponent>(e, 'transform', { x: 400, y: 200, width: 60, height: 60, color: 0xe74c3c });
  if (characterClass) {
    ecs.addComponent<CharacterClassComponent>(e, 'characterClass', { characterClass, attackType });
  }
  if (skillTags) {
    ecs.addComponent<SkillComponent>(e, 'skill', {
      id: 'enemy_skill', type: 'heal', value: 0.2, cooldown: 4, currentCd: 0,
      targetType: 'lowest_hp_ally', tags: skillTags,
    });
  }
  return e;
}

function addStatusSkill(entity: ReturnType<typeof makeEnemy>, status: StatusEffect, duration = 2) {
  ecs.addComponent<SkillComponent>(entity, 'skill', {
    id: `status_${status}`,
    type: 'attack',
    value: 10,
    cooldown: 4,
    currentCd: 0,
    targetType: 'enemy',
    appliesStatus: { type: status, duration },
  });
}

beforeEach(() => {
  ecs.reset();
  roster.reset();
  scriptEngine.stop();
  scriptEngine.clearAll();
});

describe('Rule labels', () => {
  it('использует заданное имя', () => {
    const named = { ...rule('r1', cond('current_enemy', 'exists'), act('attack')), label: '  Добить цель  ' };
    expect(getRuleLabel(named)).toBe('Добить цель');
  });

  it('строит имя из условия и действия', () => {
    expect(getRuleLabel(rule('r1', cond('current_enemy', 'exists'), act('attack'))))
      .toBe('Тек. враг существует → Атаковать приоритетную цель');
  });

  it('строит label для новых селекторов цели', () => {
    expect(getActionLabel(act('switch_target', { type: 'enemy_name', value: 'Страж' }))).toBe('Цель → Страж');
    expect(getActionLabel(act('switch_target', { type: 'status_effect', value: 'stun' }))).toBe('Цель → оглушённый');
  });

  it('подхватывает динамически открытый skill label', () => {
    const archer = roster.getState('archer');
    expect(archer).toBeTruthy();
    archer!.skillPoints = 2;
    expect(roster.unlockSkillNode('archer', 'archer_shadow_1')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_shadow_2')).toBe(true);

    expect(getActionLabel(act('use_skill', { type: 'skill_id', value: 'mark' }), 'archer'))
      .toBe('🏹 Отметить цель');
  });
});

describe('Skill display names', () => {
  it('возвращает русские имена для известных player skill id', () => {
    expect(getSkillDisplayName('precise_shot', 'archer')).toBe('Точный выстрел');
    expect(getSkillDisplayName('volley', 'archer')).toBe('Залп');
  });

  it('не возвращает сырой slug для enemy skill и unknown fallback', () => {
    expect(getSkillDisplayName('status_burn')).toBe('Огненный удар');
    expect(getSkillDisplayName('mystery_skill')).toBe('Неизвестный приём');
  });
});

describe('ScriptEngine — dynamic skill defs', () => {
  it('не показывает mark до открытия узла', () => {
    expect(getCharacterSkillDefs('archer').map(skill => skill.id)).not.toContain('mark');
  });

  it('показывает mark после открытия ★-узла', () => {
    const archer = roster.getState('archer');
    expect(archer).toBeTruthy();
    archer!.skillPoints = 2;
    roster.unlockSkillNode('archer', 'archer_shadow_1');
    roster.unlockSkillNode('archer', 'archer_shadow_2');

    expect(getCharacterSkillDefs('archer').map(skill => skill.id)).toContain('mark');
  });

  it('показывает новые Лирины active skills только после depth unlock', () => {
    expect(getCharacterSkillDefs('archer').map(skill => skill.id)).not.toContain('piercing_shot');
    expect(getCharacterSkillDefs('archer').map(skill => skill.id)).not.toContain('pinning_shot');

    const archer = roster.getState('archer')!;
    archer.skillPoints = 7;
    roster.unlockSkillNode('archer', 'archer_accuracy_1');
    roster.unlockSkillNode('archer', 'archer_accuracy_2');
    roster.unlockSkillNode('archer', 'archer_accuracy_3');
    roster.unlockSkillNode('archer', 'archer_shadow_1');
    roster.unlockSkillNode('archer', 'archer_shadow_2');
    roster.unlockSkillNode('archer', 'archer_shadow_3');
    roster.unlockSkillNode('archer', 'archer_shadow_4');

    expect(getCharacterSkillDefs('archer').map(skill => skill.id)).toEqual(expect.arrayContaining([
      'piercing_shot',
      'pinning_shot',
    ]));
  });

  it('держит hp_below 35% заблокированным до depth-4 узла Лиры', () => {
    const before = getConditionPercentageOptions('archer', 'current_enemy', 'hp_below')
      .find(option => option.value === 35);
    expect(before).toMatchObject({
      disabled: true,
      title: 'Разблокируется: Точность ур.4',
    });

    const archer = roster.getState('archer')!;
    archer.skillPoints = 4;
    roster.unlockSkillNode('archer', 'archer_accuracy_1');
    roster.unlockSkillNode('archer', 'archer_accuracy_2');
    roster.unlockSkillNode('archer', 'archer_accuracy_3');
    roster.unlockSkillNode('archer', 'archer_accuracy_4');

    const after = getConditionPercentageOptions('archer', 'current_enemy', 'hp_below')
      .find(option => option.value === 35);
    expect(after).toMatchObject({ disabled: false });
  });

  it('показывает Chapter 2 active skills только после documented ★-узлов', () => {
    expect(getCharacterSkillDefs('zara').map(skill => skill.id)).not.toContain('decay_bolt');
    expect(getCharacterSkillDefs('kaios').map(skill => skill.id)).not.toContain('frenzy_roar');
    expect(getCharacterSkillDefs('grim').map(skill => skill.id)).not.toContain('life_link');

    const zara = roster.getState('zara')!;
    zara.skillPoints = 5;
    roster.unlockSkillNode('zara', 'zara_venom_1');
    roster.unlockSkillNode('zara', 'zara_venom_2');
    roster.unlockSkillNode('zara', 'zara_venom_3');

    const kaios = roster.getState('kaios')!;
    kaios.skillPoints = 5;
    roster.unlockSkillNode('kaios', 'kaios_feral_1');
    roster.unlockSkillNode('kaios', 'kaios_feral_2');
    roster.unlockSkillNode('kaios', 'kaios_feral_3');

    const grim = roster.getState('grim')!;
    grim.skillPoints = 5;
    roster.unlockSkillNode('grim', 'grim_bond_1');
    roster.unlockSkillNode('grim', 'grim_bond_2');

    expect(getCharacterSkillDefs('zara').map(skill => skill.id)).toContain('decay_bolt');
    expect(getCharacterSkillDefs('kaios').map(skill => skill.id)).toContain('frenzy_roar');
    expect(getCharacterSkillDefs('grim').map(skill => skill.id)).toContain('life_link');
  });

  it('гейтит Chapter 2 status conditions по profile state', () => {
    const burnBefore = getConditionStatusOptions('zara', 'current_enemy')
      .find(option => option.value === 'burn');
    expect(burnBefore).toMatchObject({
      disabled: true,
      title: 'Разблокируется: Угли ур.3',
    });

    const zara = roster.getState('zara')!;
    zara.skillPoints = 3;
    roster.unlockSkillNode('zara', 'zara_embers_1');
    roster.unlockSkillNode('zara', 'zara_embers_2');
    roster.unlockSkillNode('zara', 'zara_embers_3');
    expect(getConditionStatusOptions('zara', 'current_enemy').find(option => option.value === 'burn'))
      .toMatchObject({ disabled: false });

    const weakenedBefore = getConditionStatusOptions('grim', 'current_enemy')
      .find(option => option.value === 'weakened');
    expect(weakenedBefore).toMatchObject({
      disabled: true,
      title: 'Разблокируется: Могильник ур.3',
    });
  });

  it('гейтит low-HP branch condition для Кайоса без новой грамматики', () => {
    const before = getConditionPercentageOptions('kaios', 'self', 'hp_below')
      .find(option => option.value === 50);
    expect(before).toMatchObject({
      disabled: true,
      title: 'Разблокируется: Ярость ур.3',
    });

    const kaios = roster.getState('kaios')!;
    kaios.skillPoints = 3;
    roster.unlockSkillNode('kaios', 'kaios_rage_1');
    roster.unlockSkillNode('kaios', 'kaios_rage_2');
    roster.unlockSkillNode('kaios', 'kaios_rage_3');
    expect(getConditionPercentageOptions('kaios', 'self', 'hp_below').find(option => option.value === 50))
      .toMatchObject({ disabled: false });
  });

  it('держит status option "Отметка" заблокированным до открытия узла', () => {
    const optionsBefore = getConditionStatusOptions('archer', 'current_enemy');
    const markedBefore = optionsBefore.find(option => option.value === 'marked');
    expect(markedBefore).toMatchObject({
      disabled: true,
      title: 'Разблокируется: Тень ур.2',
    });

    const archer = roster.getState('archer');
    expect(archer).toBeTruthy();
    archer!.skillPoints = 2;
    roster.unlockSkillNode('archer', 'archer_shadow_1');
    roster.unlockSkillNode('archer', 'archer_shadow_2');

    const markedAfter = getConditionStatusOptions('archer', 'current_enemy')
      .find(option => option.value === 'marked');
    expect(markedAfter).toMatchObject({ disabled: false });
  });

  it('разблокирует "Отметка" от экипированного лука без ★-узла', () => {
    expect(roster.addItem('demon_hunter_bow')).toBe(true);
    expect(roster.setEquipment('archer', 'weapon', 'demon_hunter_bow')).toBe(true);

    const marked = getConditionStatusOptions('archer', 'current_enemy')
      .find(option => option.value === 'marked');
    expect(marked).toMatchObject({ disabled: false });
  });

  it('разблокирует "Союзник под щитом" от экипированного щита пустоши', () => {
    roster.unlock('paladin');
    expect(roster.addItem('wasteland_shield')).toBe(true);
    expect(roster.setEquipment('paladin', 'weapon', 'wasteland_shield')).toBe(true);

    const shielded = getConditionStatusOptions('healer', 'ally')
      .find(option => option.value === 'shield');
    expect(shielded).toMatchObject({ disabled: false });
  });

  it('в mixed-наборе activeSkills + SkillComponent видит и base, и unlocked skill', () => {
    const healer = ecs.createEntity();
    ecs.addComponent<FactionComponent>(healer, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(healer, 'health', { current: 80, max: 80 });
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'ally_heal',
      type: 'heal',
      value: 0.2,
      cooldown: 4,
      currentCd: 0,
      targetType: 'lowest_hp_ally',
    });
    ecs.addComponent<ActiveSkillsComponent>(healer, 'activeSkills', {
      skills: [{ id: 'faith_shield', name: 'Щит веры', icon: '✨', cooldown: 10, currentCd: 0 }],
    });

    expect(scriptEngine.checkCondition(healer.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'ally_heal' }))).toBe(true);
    expect(scriptEngine.checkCondition(healer.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'faith_shield' }))).toBe(true);
  });

  it('проверяет готовность и перезарядку навыка разными predicates', () => {
    const p = makePlayer(); // precise_shot ready, volley currentCd=5
    expect(scriptEngine.checkCondition(p.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'precise_shot' }))).toBe(true);
    expect(scriptEngine.checkCondition(p.id, cond('skill', 'is_recharging', { type: 'skill_id', value: 'precise_shot' }))).toBe(false);
    expect(scriptEngine.checkCondition(p.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'volley' }))).toBe(false);
    expect(scriptEngine.checkCondition(p.id, cond('skill', 'is_recharging', { type: 'skill_id', value: 'volley' }))).toBe(true);
  });
});

// ── Условия ──────────────────────────────────────────────────────────────────

describe('ScriptEngine — условия', () => {
  it('current_enemy exists — нет цели = false', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'exists'))).toBe(false);
  });

  it('current_enemy exists — цель жива = true', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'exists'))).toBe(true);
  });

  it('current_enemy exists — цель мертва = false', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила', 0);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'exists'))).toBe(false);
  });

  it('current_enemy hp_below — цель ниже порога = true', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила'); // max=120
    ecs.getComponent<HealthComponent>(enemy, 'health')!.current = 30; // 30/120 = 25%
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'hp_below', { type: 'percentage', value: 50 }))).toBe(true);
  });

  it('current_enemy hp_below — цель выше порога = false', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила'); // max=120
    ecs.getComponent<HealthComponent>(enemy, 'health')!.current = 100; // 100/120 = 83%
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'hp_below', { type: 'percentage', value: 50 }))).toBe(false);
  });

  it('current_enemy has_class — верный класс = true', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Жрец', 80, 'support');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_class', { type: 'enemy_class', value: 'support' }))).toBe(true);
  });

  it('current_enemy has_class — неверный класс = false', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила', 120, 'warrior');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_class', { type: 'enemy_class', value: 'support' }))).toBe(false);
  });

  it('self hp_below — HP ниже порога = true', () => {
    const p = makePlayer(80); // 80/200 = 40%
    expect(scriptEngine.checkCondition(p.id, cond('self', 'hp_below', { type: 'percentage', value: 50 }))).toBe(true);
  });

  it('self hp_below — HP выше порога = false', () => {
    const p = makePlayer(150); // 150/200 = 75%
    expect(scriptEngine.checkCondition(p.id, cond('self', 'hp_below', { type: 'percentage', value: 50 }))).toBe(false);
  });

  it('self hp_above — HP выше порога = true', () => {
    const p = makePlayer(180); // 180/200 = 90%
    expect(scriptEngine.checkCondition(p.id, cond('self', 'hp_above', { type: 'percentage', value: 50 }))).toBe(true);
  });

  it('skill is_ready — скилл 0 готов = true', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'precise_shot' }))).toBe(true);
  });

  it('skill is_ready — скилл 1 на кулдауне = false', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'volley' }))).toBe(false);
  });

  it('skill is_ready — SkillComponent (Лекарь) готов = true', () => {
    const e = ecs.createEntity();
    ecs.addComponent<FactionComponent>(e, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(e, 'health', { current: 80, max: 80 });
    ecs.addComponent<SkillComponent>(e, 'skill', {
      id: 'ally_heal', type: 'heal', value: 0.2, cooldown: 4, currentCd: 0,
      targetType: 'lowest_hp_ally',
    });
    expect(scriptEngine.checkCondition(e.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'ally_heal' }))).toBe(true);
  });

  it('skill is_ready — SkillComponent на кулдауне = false', () => {
    const e = ecs.createEntity();
    ecs.addComponent<FactionComponent>(e, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(e, 'health', { current: 80, max: 80 });
    ecs.addComponent<SkillComponent>(e, 'skill', {
      id: 'ally_heal', type: 'heal', value: 0.2, cooldown: 4, currentCd: 3.5,
      targetType: 'lowest_hp_ally',
    });
    expect(scriptEngine.checkCondition(e.id, cond('skill', 'is_ready', { type: 'skill_id', value: 'ally_heal' }))).toBe(false);
  });

  it('any_enemy exists — есть враги = true', () => {
    const p = makePlayer();
    makeEnemy('Громила');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'exists'))).toBe(true);
  });

  it('any_enemy exists — нет врагов = false', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'exists'))).toBe(false);
  });

  it('any_enemy has_class — враг нужного класса есть = true', () => {
    const p = makePlayer();
    makeEnemy('Жрец', 80, 'support');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }))).toBe(true);
  });

  it('any_enemy has_class — врагов нужного класса нет = false', () => {
    const p = makePlayer();
    makeEnemy('Громила', 120, 'warrior');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }))).toBe(false);
  });

  it('any_enemy has_class — мёртвый враг не считается = false', () => {
    const p = makePlayer();
    makeEnemy('Жрец', 0, 'support');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }))).toBe(false);
  });

  it('ally hp_below — союзник ниже порога = true', () => {
    const p = makePlayer(); // 200/200
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 30, max: 80 }); // ~37%
    expect(scriptEngine.checkCondition(p.id, cond('ally', 'hp_below', { type: 'percentage', value: 50 }))).toBe(true);
  });

  it('ally hp_below — все союзники выше порога = false', () => {
    const p = makePlayer(); // 200/200
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 70, max: 80 }); // ~87%
    expect(scriptEngine.checkCondition(p.id, cond('ally', 'hp_below', { type: 'percentage', value: 50 }))).toBe(false);
  });

  it('ally hp_below — враги с низким HP не влияют = false', () => {
    const p = makePlayer();
    makeEnemy('Громила', 1); // враг, не союзник
    expect(scriptEngine.checkCondition(p.id, cond('ally', 'hp_below', { type: 'percentage', value: 50 }))).toBe(false);
  });
});

// ── evaluateScript ────────────────────────────────────────────────────────────

describe('ScriptEngine — evaluateScript', () => {
  it('срабатывает, если все AND-условия истинны', () => {
    const p = makePlayer(80);
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    const andRule = rule('r1', cond('current_enemy', 'exists'), act('attack'));
    andRule.conditions = [
      cond('current_enemy', 'exists'),
      cond('self', 'hp_below', { type: 'percentage', value: 50 }),
    ];
    scriptEngine.setEntityRules(p.id, [andRule]);
    scriptEngine.start();
    expect(scriptEngine.evaluateScript(p.id)?.ruleId).toBe('r1');
  });

  it('не срабатывает, если одно AND-условие ложно', () => {
    const p = makePlayer(200);
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    const andRule = rule('r1', cond('current_enemy', 'exists'), act('attack'));
    andRule.conditions = [
      cond('current_enemy', 'exists'),
      cond('self', 'hp_below', { type: 'percentage', value: 50 }),
    ];
    scriptEngine.setEntityRules(p.id, [andRule]);
    scriptEngine.start();
    expect(scriptEngine.evaluateScript(p.id)).toBeNull();
    expect(scriptEngine.getLastEvaluatedPath(p.id)[0].failReason).toContain('здоровье');
  });

  it('возвращает null если скрипт не запущен', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
    ]);
    expect(scriptEngine.evaluateScript(p.id)).toBeNull();
  });

  it('возвращает null если нет правил', () => {
    const p = makePlayer();
    scriptEngine.start();
    expect(scriptEngine.evaluateScript(p.id)).toBeNull();
  });

  it('возвращает действие первого сработавшего правила', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('self', 'hp_below', { type: 'percentage', value: 30 }), act('wait')),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.type).toBe('attack');
    expect(action?.ruleId).toBe('r2');
  });

  it('activeRuleId обновляется после evaluateScript', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('current_enemy', 'exists'), act('wait')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    expect(scriptEngine.getActiveRuleId(p.id)).toBe('r1');
  });

  it('activeRuleId сбрасывается при stop()', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('current_enemy', 'exists'), act('wait')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    scriptEngine.stop();
    expect(scriptEngine.getActiveRuleId(p.id)).toBeNull();
  });

  it('приоритет: первое правило перекрывает второе', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('current_enemy', 'exists'), act('wait')),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.ruleId).toBe('r1');
  });

  it('предпросмотр совпадает с выбором в бою и не меняет текущую цель, скрипт или диагностику', () => {
    const hero = makePlayer();
    const brute = makeEnemy('Громила', 140, 'warrior');
    const healer = makeEnemy('Лекарь', 70, 'support');
    const active = createParallelScript([
      { id: 'front', enabled: true, selector: { type: 'enemy_class', value: 'warrior' } },
    ], [rule('r1', cond('current_enemy', 'exists'), act('attack'))]);
    scriptEngine.setEntityRules(hero.id, active);
    scriptEngine.start();
    scriptEngine.evaluateScript(hero.id);
    const path = scriptEngine.getLastPriorityPath(hero.id);
    const debug = scriptEngine.getLastEvaluationDebug(hero.id);

    const draft = createParallelScript([
      { id: 'support', enabled: true, selector: { type: 'enemy_class', value: 'support' } },
    ], active.rules);
    const preview = scriptEngine.previewPriorityTarget(hero.id, draft.targetPriorities);
    expect(preview).toBe(healer.id);
    expect(ecs.getComponent<TargetComponent>(hero, 'target')?.targetId).toBe(brute.id);
    expect(scriptEngine.getEntityRules(hero.id)).toEqual(active);
    expect(scriptEngine.getSelectedPriorityId(hero.id)).toBe('front');
    expect(scriptEngine.getLastPriorityPath(hero.id)).toBe(path);
    expect(scriptEngine.getLastEvaluationDebug(hero.id)).toBe(debug);

    scriptEngine.setEntityRules(hero.id, draft);
    expect(scriptEngine.evaluateScript(hero.id)?.targetId).toBe(preview);
  });

  it('обычная атака после быстрого выбора цели бьёт подсвеченного лекаря за громилой', () => {
    const hero = makePlayer();
    const brute = makeEnemy('Громила', 140, 'warrior');
    const healer = makeEnemy('Лекарь', 70, 'support');
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = brute.id;
    const script = setQuickTarget(createBasicAttackScript(), { type: 'enemy_name', value: 'Лекарь' });
    if (script.version !== 3) throw Error('Expected a parallel script');
    const preview = scriptEngine.previewPriorityTarget(hero.id, script.targetPriorities);
    expect(preview).toBe(healer.id);
    scriptEngine.setEntityRules(hero.id, script);
    scriptEngine.start();
    expect(scriptEngine.evaluateScript(hero.id)?.targetId).toBe(preview);
  });

  it('до запуска предпросмотр пропускает выключенные приоритеты, сохраняет живую цель и находит замену павшей', () => {
    const hero = makePlayer();
    const first = makeEnemy('Громила');
    const second = makeEnemy('Лекарь');
    const target = ecs.getComponent<TargetComponent>(hero, 'target')!;
    target.targetId = second.id;
    expect(scriptEngine.previewPriorityTarget(hero.id, [
      { id: 'disabled', enabled: false, selector: { type: 'enemy_name', value: 'Громила' } },
      { id: 'missing', enabled: true, selector: { type: 'enemy_name', value: 'Страж' } },
    ])).toBe(second.id);
    ecs.getComponent<HealthComponent>(second, 'health')!.current = 0;
    expect(scriptEngine.previewPriorityTarget(hero.id, [])).toBe(first.id);
    expect(scriptEngine.previewPriorityTarget('missing', [])).toBeNull();
    ecs.getComponent<HealthComponent>(first, 'health')!.current = 0;
    expect(scriptEngine.previewPriorityTarget(hero.id, [])).toBeNull();
    expect(target.targetId).toBe(second.id);
    expect(scriptEngine.isRunning()).toBe(false);
    expect(scriptEngine.getLastPriorityPath(hero.id)).toEqual([]);
    expect(scriptEngine.getLastEvaluationDebug(hero.id)).toBeNull();
  });

  it('priority script выбирает P1 и атакует Лекаря, пока он жив', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 140, 'warrior');
    const healer = makeEnemy('Лекарь', 70, 'support', ['heal']);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, createPriorityScript([
      { id: 'p1', enabled: true, selector: { type: 'enemy_class', value: 'support' } },
      { id: 'p2', enabled: true, selector: { type: 'target_priority', value: 'any' } },
    ], [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);

    expect(action?.type).toBe('attack');
    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(healer.id);
    expect(scriptEngine.getSelectedPriorityId(p.id)).toBe('p1');
  });

  it('priority script после смерти P1 автоматически уходит в fallback P2', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 140, 'warrior');
    const healer = makeEnemy('Лекарь', 70, 'support', ['heal']);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = healer.id;

    scriptEngine.setEntityRules(p.id, createPriorityScript([
      { id: 'p1', enabled: true, selector: { type: 'enemy_class', value: 'support' } },
      { id: 'p2', enabled: true, selector: { type: 'target_priority', value: 'any' } },
    ], [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    ecs.getComponent<HealthComponent>(healer, 'health')!.current = 0;
    scriptEngine.evaluateScript(p.id);

    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(brute.id);
    expect(scriptEngine.getSelectedPriorityId(p.id)).toBe('p2');
  });

  it('priority script направляет use_skill в priority target', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 140, 'warrior');
    const healer = makeEnemy('Лекарь', 70, 'support', ['heal']);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, createPriorityScript([
      { id: 'p1', enabled: true, selector: { type: 'enemy_class', value: 'support' } },
      { id: 'p2', enabled: true, selector: { type: 'target_priority', value: 'any' } },
    ], [
      rule('r1', cond('skill', 'is_ready', { type: 'skill_id', value: 'precise_shot' }), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);

    expect(action?.type).toBe('use_skill');
    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(healer.id);
  });

  it('Эйтан P1 Лекарь -> P2 минимум HP держит Лекаря, затем выбирает самого слабого живого врага', () => {
    const eytan = makePaladin();
    const bruteHigh = makeEnemy('Громила', 140, 'warrior');
    const bruteLow = makeEnemy('Громила раненый', 65, 'warrior');
    const healer = makeEnemy('Лекарь', 85, 'support', ['heal']);
    ecs.getComponent<TargetComponent>(eytan, 'target')!.targetId = bruteLow.id;

    scriptEngine.setEntityRules(eytan.id, createParallelScript([
      { id: 'p1-healer', enabled: true, selector: { type: 'enemy_class', value: 'support' } },
      { id: 'p2-lowest-hp', enabled: true, selector: { type: 'target_priority', value: 'lowest_hp' } },
    ], [
      rule('attack-priority', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const healerAction = scriptEngine.evaluateScript(eytan.id);
    const healerDebug = scriptEngine.getLastEvaluationDebug(eytan.id);
    expect(healerAction?.targetId).toBe(healer.id);
    expect(ecs.getComponent<TargetComponent>(eytan, 'target')?.targetId).toBe(healer.id);
    expect(scriptEngine.getSelectedPriorityId(eytan.id)).toBe('p1-healer');
    expect(healerDebug?.selectedTargetName).toBe('Лекарь');
    expect(healerDebug?.selectedAction?.targetId).toBe(healer.id);

    ecs.getComponent<HealthComponent>(healer, 'health')!.current = 0;
    ecs.getComponent<CooldownComponent>(eytan, 'cooldown')!.current = 0;

    const fallbackAction = scriptEngine.evaluateScript(eytan.id);
    const fallbackDebug = scriptEngine.getLastEvaluationDebug(eytan.id);
    expect(fallbackAction?.targetId).toBe(bruteLow.id);
    expect(ecs.getComponent<TargetComponent>(eytan, 'target')?.targetId).toBe(bruteLow.id);
    expect(scriptEngine.getSelectedPriorityId(eytan.id)).toBe('p2-lowest-hp');
    expect(fallbackDebug?.selectedTargetName).toBe('Громила раненый');

    void bruteHigh;
  });

  it('switch-правило не блокирует attack-правило (двухпроходная логика)', () => {
    const p = makePlayer();
    const support = makeEnemy('Жрец', 80, 'support');
    const brute   = makeEnemy('Громила', 120, 'warrior');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }), act('switch_target', { type: 'enemy_class', value: 'support' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);

    // Цель должна переключиться на саппорта
    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(support.id);

    // Action — атака (не switch)
    expect(action?.type).toBe('attack');
    expect(action?.ruleId).toBe('r2');
  });

  it('если только switch-правила — возвращает null', () => {
    const p = makePlayer();
    makeEnemy('Жрец', 80, 'support');

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }), act('switch_target', { type: 'enemy_class', value: 'support' })),
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);

    expect(action).toBeNull();
    expect(scriptEngine.getActiveRuleId(p.id)).toBe('r1');
  });

  it('разные entity имеют независимые скрипты', () => {
    const p1 = makePlayer();
    const p2 = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p1, 'target')!.targetId = enemy.id;
    ecs.getComponent<TargetComponent>(p2, 'target')!.targetId = enemy.id;

    scriptEngine.setEntityRules(p1.id, [rule('r1', cond('current_enemy', 'exists'), act('attack'))]);
    scriptEngine.setEntityRules(p2.id, [rule('r2', cond('current_enemy', 'exists'), act('wait'))]);
    scriptEngine.start();

    const a1 = scriptEngine.evaluateScript(p1.id);
    const a2 = scriptEngine.evaluateScript(p2.id);

    expect(a1?.type).toBe('attack');
    expect(a2?.type).toBe('wait');
    expect(scriptEngine.getActiveRuleId(p1.id)).toBe('r1');
    expect(scriptEngine.getActiveRuleId(p2.id)).toBe('r2');
  });

  it('switch_target с target_priority highest_hp — переключается на врага с макс. HP', () => {
    const p = makePlayer();
    const weak   = makeEnemy('Скелет', 40);
    const strong = makeEnemy('Громила', 200);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = weak.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'exists'), act('switch_target', { type: 'target_priority', value: 'highest_hp' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(strong.id);
  });

  it('switch_target с enemy_class — переключается на врага класса с мин. HP', () => {
    const p       = makePlayer();
    const warrior = makeEnemy('Громила', 120, 'warrior');
    const sup1    = makeEnemy('Жрец 1', 80, 'support');
    const sup2    = makeEnemy('Жрец 2', 50, 'support');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }), act('switch_target', { type: 'enemy_class', value: 'support' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(sup2.id); // минимальный HP среди саппортов

    void sup1; // referenced
  });

  it('switch_target с enemy_name — переключается на врага по имени', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    const guard = makeEnemy('Страж', 130, 'warrior', undefined, 'melee');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'exists'), act('switch_target', { type: 'enemy_name', value: 'Страж' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(guard.id);
  });

  it('switch_target с applies_status — выбирает того, кто накладывает эффект', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    const guard = makeEnemy('Страж', 130, 'warrior', undefined, 'melee');
    addStatusSkill(guard, 'stun');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'exists'), act('switch_target', { type: 'applies_status', value: 'stun' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(guard.id);
  });

  it('switch_target с attack_type — выбирает врага по типу атаки', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    const mage = makeEnemy('Колдун', 100, 'mage', undefined, 'magic');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'exists'), act('switch_target', { type: 'attack_type', value: 'magic' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(mage.id);
  });

  it('switch_target с status_effect — не меняет цель, если никто не под эффектом', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    makeEnemy('Страж', 130, 'warrior', undefined, 'melee');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'exists'), act('switch_target', { type: 'status_effect', value: 'stun' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(brute.id);
  });

  it('switch_target с status_effect — выбирает врага под эффектом с минимальным HP', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    const guard = makeEnemy('Страж', 90, 'warrior', undefined, 'melee');
    const mage = makeEnemy('Колдун', 110, 'mage', undefined, 'magic');
    ecs.addComponent<StatusEffectsComponent>(guard, 'statusEffects', { effects: [{ type: 'stun', duration: 1 }] });
    ecs.addComponent<StatusEffectsComponent>(mage, 'statusEffects', { effects: [{ type: 'stun', duration: 1 }] });
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'exists'), act('switch_target', { type: 'status_effect', value: 'stun' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    expect(ecs.getComponent<TargetComponent>(p, 'target')?.targetId).toBe(guard.id);
  });

  it('switch_target — не переключается если нет живых врагов нужного класса', () => {
    const p       = makePlayer();
    const warrior = makeEnemy('Громила', 120, 'warrior');
    makeEnemy('Жрец', 0, 'support'); // мёртвый
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;

    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }), act('switch_target', { type: 'enemy_class', value: 'support' })),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    const tc = ecs.getComponent<TargetComponent>(p, 'target');
    expect(tc?.targetId).toBe(warrior.id); // остаётся на воине
  });

  it('clearAll — сбрасывает все правила и activeRuleId', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [rule('r1', cond('current_enemy', 'exists'), act('wait'))]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);

    scriptEngine.clearAll();

    expect(scriptEngine.getEntityRules(p.id).rules).toHaveLength(0);
    expect(scriptEngine.getActiveRuleId(p.id)).toBeNull();
  });

  it('use_skill action возвращает param.skill_id', () => {
    const p = makePlayer(); // precise_shot готов
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('skill', 'is_ready', { type: 'skill_id', value: 'precise_shot' }), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.type).toBe('use_skill');
    expect(action?.param).toEqual({ type: 'skill_id', value: 'precise_shot' });
    expect(action?.ruleId).toBe('r1');
  });

  it('disabled правило пропускается', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [
      { id: 'r1', enabled: false, condition: cond('current_enemy', 'exists'), action: act('wait') },
      { id: 'r2', enabled: true,  condition: cond('current_enemy', 'exists'), action: act('attack') },
    ]);
    scriptEngine.start();
    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.ruleId).toBe('r2');
  });
});

describe('ScriptEngine — v3 parallel semantics', () => {
  it('оценивает нижнее правило даже если верхнее тоже matched', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('current_enemy', 'exists'), act('wait')),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('r2');
    expect(scriptEngine.getLastEvaluatedPath(p.id).map(step => [step.ruleId, step.conditionMet])).toEqual([
      ['r1', true],
      ['r2', true],
    ]);
    expect(debug?.matchedRuleIds).toEqual(['r1', 'r2']);
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'r1', reason: 'higher_priority_action' }]);
  });

  it('ready skill выигрывает у basic attack независимо от порядка', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('attack', cond('current_enemy', 'exists'), act('attack')),
      rule('skill', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('skill');
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'attack', reason: 'higher_priority_action' }]);
  });

  it('cooldown skill не блокирует attack fallback', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    const precise = ecs.getComponent<ActiveSkillsComponent>(p, 'activeSkills')!.skills.find(skill => skill.id === 'precise_shot')!;
    precise.currentCd = 3;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('skill', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
      rule('attack', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('attack');
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'skill', reason: 'skill_on_cooldown' }]);
  });

  it('support skill выигрывает у offense skill', () => {
    const healer = makePlayer();
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'ally_heal',
      type: 'heal',
      value: 0.2,
      cooldown: 4,
      currentCd: 0,
      targetType: 'lowest_hp_ally',
      tags: ['heal'],
    });
    const ally = ecs.createEntity();
    ecs.addComponent<FactionComponent>(ally, 'faction', { side: 'player' });
    ecs.addComponent<HealthComponent>(ally, 'health', { current: 20, max: 80 });
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(healer, 'target')!.targetId = enemy.id;

    scriptEngine.setEntityRules(healer.id, createParallelScript([], [
      rule('offense', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
      rule('support', cond('ally', 'hp_below', { type: 'percentage', value: 50 }), act('use_skill', { type: 'skill_id', value: 'ally_heal' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(healer.id);
    const debug = scriptEngine.getLastEvaluationDebug(healer.id);

    expect(action?.ruleId).toBe('support');
    expect(debug?.candidateActions.find(candidate => candidate.ruleId === 'support')?.actionRank).toBe('urgent_support');
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'offense', reason: 'higher_priority_action' }]);
  });

  it('same-rank tie фиксируется как rule-order arbitration, а не sequential semantics', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    const volley = ecs.getComponent<ActiveSkillsComponent>(p, 'activeSkills')!.skills.find(skill => skill.id === 'volley')!;
    volley.currentCd = 0;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('first-skill', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
      rule('second-skill', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'volley' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('first-skill');
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'second-skill', reason: 'same_rank_tie_by_rule_order' }]);
  });

  it('v2 сохраняет first matching compat behavior', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, createPriorityScript([], [
      rule('wait-first', cond('current_enemy', 'exists'), act('wait')),
      rule('attack-second', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);

    expect(action?.ruleId).toBe('wait-first');
    expect(scriptEngine.getLastEvaluationDebug(p.id)).toBeNull();
  });
});

// ── Теги скиллов ─────────────────────────────────────────────────────────────

describe('ScriptEngine — has_skill_tag', () => {
  it('current_enemy has_skill_tag — враг с тегом heal = true', () => {
    const p = makePlayer();
    const healer = makeEnemy('Лекарь', 80, 'support', ['heal']);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = healer.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(true);
  });

  it('current_enemy has_skill_tag — враг без тега = false', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(false);
  });

  it('current_enemy has_skill_tag — враг с другим тегом = false', () => {
    const p = makePlayer();
    const brute = makeEnemy('Призыватель', 100, 'mage', ['summon']);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(false);
  });

  it('any_enemy has_skill_tag — среди врагов есть heal = true', () => {
    const p = makePlayer();
    makeEnemy('Громила', 120, 'warrior');
    makeEnemy('Лекарь', 80, 'support', ['heal']);
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(true);
  });

  it('any_enemy has_skill_tag — нет врагов с тегом = false', () => {
    const p = makePlayer();
    makeEnemy('Громила 1', 120, 'warrior');
    makeEnemy('Громила 2', 100, 'warrior');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(false);
  });

  it('any_enemy has_skill_tag — мёртвый хилер не считается = false', () => {
    const p = makePlayer();
    makeEnemy('Лекарь', 0, 'support', ['heal']); // мёртвый
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(false);
  });

  it('enemy с несколькими тегами — любой из них срабатывает', () => {
    const p = makePlayer();
    const boss = makeEnemy('Босс', 300, 'mage', ['aoe', 'heal', 'summon']);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = boss.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'aoe' }))).toBe(true);
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'heal' }))).toBe(true);
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_skill_tag', { type: 'skill_tag', value: 'dot' }))).toBe(false);
  });
});

describe('ScriptEngine — applies_status', () => {
  it('current_enemy applies_status stun — true только для врага со станом', () => {
    const p = makePlayer();
    const guard = makeEnemy('Страж', 130, 'warrior', undefined, 'melee');
    addStatusSkill(guard, 'stun');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = guard.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'applies_status', { type: 'status_effect', value: 'stun' }))).toBe(true);
  });

  it('current_enemy applies_status stun — false для врага без такого скилла', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'applies_status', { type: 'status_effect', value: 'stun' }))).toBe(false);
  });

  it('any_enemy applies_status burn — true если среди врагов есть такой кастер', () => {
    const p = makePlayer();
    makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    const mage = makeEnemy('Колдун', 100, 'mage', undefined, 'magic');
    addStatusSkill(mage, 'burn');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'applies_status', { type: 'status_effect', value: 'burn' }))).toBe(true);
  });
});

function makeEntityWithStatus(statusType: StatusEffect, hp = 100, side: 'player' | 'enemy' = 'player') {
  const e = ecs.createEntity();
  ecs.addComponent<FactionComponent>(e, 'faction', { side });
  ecs.addComponent<HealthComponent>(e, 'health', { current: hp, max: hp });
  ecs.addComponent<StatusEffectsComponent>(e, 'statusEffects', {
    effects: [{ type: statusType, duration: 5 }],
  });
  return e;
}

describe('ScriptEngine — has_status', () => {
  beforeEach(() => { ecs.reset(); scriptEngine.stop(); });

  it('self has_status stun — true когда оглушён', () => {
    const p = makePlayer();
    ecs.addComponent<StatusEffectsComponent>(p, 'statusEffects', { effects: [{ type: 'stun', duration: 2 }] });
    expect(scriptEngine.checkCondition(p.id, cond('self', 'has_status', { type: 'status_effect', value: 'stun' }))).toBe(true);
  });

  it('self has_status stun — false без статуса', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, cond('self', 'has_status', { type: 'status_effect', value: 'stun' }))).toBe(false);
  });

  it('self has_status poison — false если stun, но не poison', () => {
    const p = makePlayer();
    ecs.addComponent<StatusEffectsComponent>(p, 'statusEffects', { effects: [{ type: 'stun', duration: 2 }] });
    expect(scriptEngine.checkCondition(p.id, cond('self', 'has_status', { type: 'status_effect', value: 'poison' }))).toBe(false);
  });

  it('ally has_status burn — true если союзник горит', () => {
    const p = makePlayer();
    makeEntityWithStatus('burn', 100, 'player');
    expect(scriptEngine.checkCondition(p.id, cond('ally', 'has_status', { type: 'status_effect', value: 'burn' }))).toBe(true);
  });

  it('ally has_status burn — false если никто не горит', () => {
    const p = makePlayer();
    expect(scriptEngine.checkCondition(p.id, cond('ally', 'has_status', { type: 'status_effect', value: 'burn' }))).toBe(false);
  });

  it('current_enemy has_status shield — true', () => {
    const p = makePlayer();
    const e = makeEntityWithStatus('shield', 150, 'enemy');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = e.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_status', { type: 'status_effect', value: 'shield' }))).toBe(true);
  });

  it('current_enemy has_status shield — false без щита', () => {
    const p = makePlayer();
    const e = makeEnemy('Страж', 150);
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = e.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_status', { type: 'status_effect', value: 'shield' }))).toBe(false);
  });

  it('any_enemy has_status poison — true если хоть один враг отравлен', () => {
    const p = makePlayer();
    makeEnemy('Страж', 100);
    makeEntityWithStatus('poison', 80, 'enemy');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_status', { type: 'status_effect', value: 'poison' }))).toBe(true);
  });

  it('any_enemy has_status poison — false если никто не отравлен', () => {
    const p = makePlayer();
    makeEnemy('Страж', 100);
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_status', { type: 'status_effect', value: 'poison' }))).toBe(false);
  });

  it('мёртвый враг со статусом не считается', () => {
    const p = makePlayer();
    makeEntityWithStatus('stun', 0, 'enemy'); // hp=0 → мёртвый
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_status', { type: 'status_effect', value: 'stun' }))).toBe(false);
  });
});

// ── Тип атаки ─────────────────────────────────────────────────────────────────

describe('ScriptEngine — has_attack_type', () => {
  it('current_enemy has_attack_type melee — враг ближнего боя = true', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_attack_type', { type: 'attack_type', value: 'melee' }))).toBe(true);
  });

  it('current_enemy has_attack_type magic — враг дальнего боя не подходит = false', () => {
    const p = makePlayer();
    const brute = makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_attack_type', { type: 'attack_type', value: 'magic' }))).toBe(false);
  });

  it('current_enemy has_attack_type magic — маг = true', () => {
    const p = makePlayer();
    const mage = makeEnemy('Колдун', 100, 'mage', undefined, 'magic');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = mage.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_attack_type', { type: 'attack_type', value: 'magic' }))).toBe(true);
  });

  it('current_enemy has_attack_type — нет компонента attackType = false', () => {
    const p = makePlayer();
    const brute = makeEnemy('Безымянный', 100, 'warrior'); // attackType не задан
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = brute.id;
    expect(scriptEngine.checkCondition(p.id, cond('current_enemy', 'has_attack_type', { type: 'attack_type', value: 'melee' }))).toBe(false);
  });

  it('any_enemy has_attack_type magic — среди врагов есть маг = true', () => {
    const p = makePlayer();
    makeEnemy('Громила', 120, 'warrior', undefined, 'melee');
    makeEnemy('Колдун', 100, 'mage', undefined, 'magic');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_attack_type', { type: 'attack_type', value: 'magic' }))).toBe(true);
  });

  it('any_enemy has_attack_type ranged — нет дальних бойцов = false', () => {
    const p = makePlayer();
    makeEnemy('Громила 1', 120, 'warrior', undefined, 'melee');
    makeEnemy('Колдун', 100, 'mage', undefined, 'magic');
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_attack_type', { type: 'attack_type', value: 'ranged' }))).toBe(false);
  });

  it('any_enemy has_attack_type — мёртвый маг не считается = false', () => {
    const p = makePlayer();
    makeEnemy('Колдун', 0, 'mage', undefined, 'magic'); // hp=0 → мёртвый
    expect(scriptEngine.checkCondition(p.id, cond('any_enemy', 'has_attack_type', { type: 'attack_type', value: 'magic' }))).toBe(false);
  });
});

// ── EvalStep.failReason ───────────────────────────────────────────────────────

describe('ScriptEngine — EvalStep.failReason', () => {
  it('сработавшее правило: failReason null', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [rule('r1', cond('current_enemy', 'exists'), act('attack'))]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    expect(path[0].conditionMet).toBe(true);
    expect(path[0].failReason).toBeNull();
  });

  it('скилл на cooldown — failReason содержит восстановление', () => {
    const p = makePlayer(); // volley currentCd=5
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('skill', 'is_ready', { type: 'skill_id', value: 'volley' }), act('use_skill', { type: 'skill_id', value: 'volley' })),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    expect(path[0].conditionMet).toBe(false);
    expect(path[0].failReason).toMatch(/восстановление/);
  });

  it('нет цели — failReason "нет цели"', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [rule('r1', cond('current_enemy', 'exists'), act('attack'))]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    expect(path[0].conditionMet).toBe(false);
    expect(path[0].failReason).toBe('нет цели');
  });

  it('нет живых врагов — failReason "нет живых врагов"', () => {
    const p = makePlayer();
    scriptEngine.setEntityRules(p.id, [rule('r1', cond('any_enemy', 'exists'), act('attack'))]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    expect(path[0].conditionMet).toBe(false);
    expect(path[0].failReason).toBe('нет живых врагов');
  });

  it('self hp_below — не выполнено: failReason содержит %', () => {
    const p = makePlayer(150); // 75%
    scriptEngine.setEntityRules(p.id, [rule('r1', cond('self', 'hp_below', { type: 'percentage', value: 50 }), act('wait'))]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    expect(path[0].conditionMet).toBe(false);
    expect(path[0].failReason).toMatch(/%/);
  });

  it('правило после сработавшего не в path — ⚪ не проверялось', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
      rule('r2', cond('current_enemy', 'exists'), act('wait')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    expect(path.find(s => s.ruleId === 'r1')?.conditionMet).toBe(true);
    expect(path.find(s => s.ruleId === 'r2')).toBeUndefined();
  });

  it('switch-правило: failReason заполняется в path', () => {
    const p = makePlayer();
    makeEnemy('Громила', 120, 'warrior');
    scriptEngine.setEntityRules(p.id, [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'support' }), act('switch_target', { type: 'enemy_class', value: 'support' })),
      rule('r2', cond('any_enemy', 'exists'), act('attack')),
    ]);
    scriptEngine.start();
    scriptEngine.evaluateScript(p.id);
    const path = scriptEngine.getLastEvaluatedPath(p.id);
    const switchStep = path.find(s => s.ruleId === 'r1');
    expect(switchStep?.conditionMet).toBe(false);
    expect(switchStep?.failReason).toBeTruthy();
  });
});

// ── F-41: Action наследует цель из условия ─────────────────────────────────────

describe('ScriptEngine — F-41 condition-matched target inheritance', () => {
  beforeEach(() => {
    ecs.reset();
    scriptEngine.stop();
  });

  it('condition any_enemy has_class mage → attack направляет targetId в mage', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Воин', 120, 'warrior');
    const mage = makeEnemy('Маг', 80, 'mage');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'mage' }), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('r1');
    expect(action?.targetId).toBe(mage.id);
    expect(debug?.selectedAction?.targetId).toBe(mage.id);
  });

  it('condition-matched target не меняет canonical TargetComponent.targetId', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Воин', 120, 'warrior');
    makeEnemy('Маг', 80, 'mage');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'mage' }), act('attack')),
    ]));
    scriptEngine.start();

    scriptEngine.evaluateScript(p.id);

    const canonicalTarget = ecs.getComponent<TargetComponent>(p, 'target')?.targetId;
    expect(canonicalTarget).toBe(warrior.id);
  });

  it('без condition match — fallback на canonical TargetComponent.targetId', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Воин', 120, 'warrior');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.ruleId).toBe('r1');
    expect(action?.targetId).toBe(warrior.id);
  });

  it('condition-matched target для use_skill с enemy-target скиллом', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Воин', 120, 'warrior');
    const mage = makeEnemy('Маг', 80, 'mage');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'mage' }), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    expect(action?.ruleId).toBe('r1');
    expect(action?.targetId).toBe(mage.id);
  });

  it('condition-matched мёртвый враг → fallback на canonical target', () => {
    const p = makePlayer();
    const warrior = makeEnemy('Воин', 120, 'warrior');
    const deadMage = makeEnemy('Мертвый маг', 0, 'mage');
    ecs.getComponent<HealthComponent>(deadMage, 'health')!.current = 0;
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = warrior.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('any_enemy', 'has_class', { type: 'enemy_class', value: 'mage' }), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    expect(action).toBeNull();
  });
});

// ── Sprint 49 arbitration regression (F-41 не ломает) ──────────────────────────

describe('ScriptEngine — Sprint 49 arbitration regression under F-41', () => {
  beforeEach(() => {
    ecs.reset();
    scriptEngine.stop();
  });

  it('resolver rank сохраняется: offense_skill > basic_attack', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('attack', cond('current_enemy', 'exists'), act('attack')),
      rule('skill', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('skill');
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'attack', reason: 'higher_priority_action' }]);
  });

  it('same_rank_tie_by_rule_order сохраняется', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
      rule('r2', cond('current_enemy', 'exists'), act('attack')),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    const debug = scriptEngine.getLastEvaluationDebug(p.id);

    expect(action?.ruleId).toBe('r1');
    expect(debug?.rejectedCandidates).toEqual([{ ruleId: 'r2', reason: 'same_rank_tie_by_rule_order' }]);
  });

  it('one-action-per-tick budget сохраняется', () => {
    const p = makePlayer();
    const enemy = makeEnemy('Громила');
    ecs.getComponent<TargetComponent>(p, 'target')!.targetId = enemy.id;
    scriptEngine.setEntityRules(p.id, createParallelScript([], [
      rule('r1', cond('current_enemy', 'exists'), act('attack')),
      rule('r2', cond('current_enemy', 'exists'), act('use_skill', { type: 'skill_id', value: 'precise_shot' })),
    ]));
    scriptEngine.start();

    const action = scriptEngine.evaluateScript(p.id);
    expect(action).not.toBeNull();
    expect(action?.ruleId).toBe('r2');
  });
});
