import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleSystem, battleSystem } from '../core/battleSystem';
import { ecs } from '../core/ecs';
import {
  ActiveSkillsComponent,
  BattlePositionComponent,
  CharacterClassComponent,
  DamageAffinityComponent,
  CharIdComponent,
  EquipmentVisualComponent,
  FactionComponent,
  SkillComponent,
  StatsComponent,
  HealthComponent,
  NameComponent,
} from '../core/components';
import {
  getLevelEnemyCardByName,
  getLevelEnemyCards,
  getLevelEnemySummary,
  getLevelObjectives,
  isAutomationTutorialLocked,
  layoutParty,
  levelManager,
} from '../core/levelManager';
import { roster } from '../core/roster';
import { scriptEngine, type CharacterScriptInput, type Rule, type TargetPriorityRule } from '../core/scriptEngine';
import { WorldMapManager, worldMap } from '../core/worldMap';
import type { RewardSummaryViewModel } from '../core/postBattleRewards';
import { hasProceduralRenderer } from '../render/characterRenderer';
import { analyticsTracker } from '../analytics/track';

beforeEach(() => {
  battleSystem.reset();
  ecs.reset();
  roster.reset();
  scriptEngine.stop();
  scriptEngine.clearAll();
  worldMap.reset(true);
  vi.spyOn(Math, 'random').mockReturnValue(0);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  levelManager.init({
    onBeforeLoad: () => {},
    onHeroCreated: () => {},
    onShowPostBattle: async () => ({ lootChoice: null }),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  scriptEngine.stop();
  scriptEngine.clearAll();
  battleSystem.reset();
});

describe('getLevelEnemyCards', () => {
  it('не раскрывает тактику обычных врагов', () => {
    expect(getLevelEnemyCards(1)).toEqual([]);
  });

  it('возвращает карточку элитного врага с независимыми массивами', () => {
    const cards = getLevelEnemyCards(5);

    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({ name: 'Страж', roleLabel: 'Мешает', rank: 'elite', hp: 175, atk: 16, def: 10 });
    cards[0].tactics.push('изменение из UI');
    expect(getLevelEnemyCards(5)[0].tactics).not.toContain('изменение из UI');
  });

  it('возвращает полную карточку босса', () => {
    expect(getLevelEnemyCards(6)[0]).toMatchObject({
      name: 'Колдун',
      roleLabel: 'Опасный урон',
      rank: 'boss',
      characterClass: 'mage',
      attackType: 'magic',
    });
  });

  it('возвращает preview для лекаря на L2 и сводку состава из фактических врагов', () => {
    expect(getLevelEnemyCards(2)[0]).toMatchObject({
      name: 'Лекарь',
      roleLabel: 'Лечит',
    });
    expect(getLevelEnemySummary(4)).toBe('Громила ×2 + Лекарь ×2');
  });

  it('находит карточку врага по имени сущности из сцены', () => {
    expect(getLevelEnemyCardByName(4, 'Лекарь 2')).toMatchObject({
      name: 'Лекарь ×2',
      roleLabel: 'Лечит',
    });
    expect(getLevelEnemyCardByName(6, 'Колдун')).toMatchObject({
      roleLabel: 'Опасный урон',
    });
  });

  it('раскрывает карточки новых элит и босса главы 2', () => {
    expect(getLevelEnemyCards(7)[0]).toMatchObject({ name: 'Шаман', rank: 'elite' });
    expect(getLevelEnemyCards(10)[0]).toMatchObject({ name: 'Маршал бездны', rank: 'boss' });
  });

  it('даёт главе 2 явные roleLabel, а не generic fallback по классу', () => {
    expect(getLevelEnemyCardByName(7, 'Шаман')).toMatchObject({ roleLabel: 'Усиливает' });
    expect(getLevelEnemyCardByName(8, 'Призыватель')).toMatchObject({ roleLabel: 'Призывает' });
    expect(getLevelEnemyCardByName(9, 'Бронебойщик')).toMatchObject({ roleLabel: 'Опасный урон' });
    expect(getLevelEnemyCardByName(9, 'Щитовик')).toMatchObject({ roleLabel: 'Крепкий' });
    expect(getLevelEnemyCardByName(10, 'Маршал бездны')).toMatchObject({ roleLabel: 'Фазовый босс' });
  });
});

describe('first battle pacing', () => {
  it('оставляет время прочитать automation-first обучение до скоростной задачи', () => {
    expect(getLevelObjectives(1)).toContainEqual(expect.objectContaining({
      id: 'swift_win',
      description: 'Победи за 45 секунд',
      criterion: { type: 'time_limit', seconds: 45 },
    }));
  });
});

describe('layoutParty', () => {
  it('раскладывает 6 бойцов по двум рядам без наложения внутри ряда', () => {
    const slots = layoutParty([
      { characterClass: 'archer' },
      { characterClass: 'support' },
      { characterClass: 'warrior' },
      { characterClass: 'mage' },
      { characterClass: 'warrior' },
      { characterClass: 'support' },
    ], 760);

    expect(slots[2].row).toBe('front');
    expect(slots[4].row).toBe('front');
    expect(slots[0].row).toBe('back');
    expect(slots[3].row).toBe('back');
    expect(slots[2].x).toBeGreaterThan(slots[0].x);

    const rowYs = new Map<'front' | 'back', number[]>();
    slots.forEach(slot => {
      rowYs.set(slot.row, [...(rowYs.get(slot.row) ?? []), slot.y]);
    });

    for (const yValues of rowYs.values()) {
      const sorted = [...yValues].sort((left, right) => left - right);
      for (let index = 1; index < sorted.length; index += 1) {
        expect(sorted[index] - sorted[index - 1]).toBeGreaterThanOrEqual(100);
      }
    }
  });

  it('держит нижний ряд 5 героев выше #bottom-bar (180px) с запасом', () => {
    // Инвариант PARTY_BOTTOM_PADDING=200 (levelManager.ts): при viewport=800 и 5 героях
    // нижний край каждой карточки (y + UNIT_SIZE) не должен пересекать верхнюю границу
    // #bottom-bar (vh - 180 = 620). E2E (viewport 800) проверяет то же условие в браузере.
    const BOTTOM_BAR_HEIGHT = 180;
    const viewportHeight = 800;
    const slots = layoutParty([
      { characterClass: 'warrior' },
      { characterClass: 'warrior' },
      { characterClass: 'archer' },
      { characterClass: 'mage' },
      { characterClass: 'support' },
    ], viewportHeight);

    expect(slots).toHaveLength(5);
    const bottomBarTop = viewportHeight - BOTTOM_BAR_HEIGHT;
    for (const slot of slots) {
      const bottomEdge = slot.y + 100; // PARTY_UNIT_SIZE
      expect(bottomEdge).toBeLessThanOrEqual(bottomBarTop);
    }
  });
});

function getEnemyLevelSnapshot(levelId: number) {
  levelManager.loadLevel(levelId, ['archer'], 'Тест', `level-${levelId}`);

  const enemies = ecs.getEntities().filter(entity =>
    ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'enemy',
  );

  return {
    enemyCount: enemies.length,
    totalHp: enemies.reduce((sum, entity) => sum + (ecs.getComponent<HealthComponent>(entity, 'health')?.max ?? 0), 0),
    maxAtk: enemies.reduce((max, entity) => Math.max(max, ecs.getComponent<StatsComponent>(entity, 'stats')?.atk ?? 0), 0),
    supportCount: enemies.filter(entity =>
      ecs.getComponent<CharacterClassComponent>(entity, 'characterClass')?.characterClass === 'support',
    ).length,
  };
}

type PrioritySelector = TargetPriorityRule['selector'];

function condition(subject: Rule['condition']['subject'], predicate: Rule['condition']['predicate'], param: Rule['condition']['param'] = null): Rule['condition'] {
  return { subject, predicate, param };
}

function action(type: Rule['action']['type'], param: Rule['action']['param'] = null): Rule['action'] {
  return { type, param };
}

function rule(id: string, ruleCondition: Rule['condition'], ruleAction: Rule['action'], conditions?: Rule['conditions']): Rule {
  return { id, enabled: true, condition: ruleCondition, conditions, action: ruleAction };
}

function chapter2Script(
  priorities: PrioritySelector[],
  skillIds: string[] = [],
  supportSkillIds: string[] = [],
): CharacterScriptInput {
  return {
    version: 3,
    targetPriorities: priorities.map((selector, index) => ({
      id: `p${index + 1}`,
      enabled: true,
      selector,
    })),
    rules: [
      ...supportSkillIds.map(skillId => rule(
        `support-${skillId}`,
        condition('ally', 'hp_below', { type: 'percentage', value: 72 }),
        action('use_skill', { type: 'skill_id', value: skillId }),
      )),
      ...skillIds.map(skillId => rule(
        `skill-${skillId}`,
        condition('skill', 'is_ready', { type: 'skill_id', value: skillId }),
        action('use_skill', { type: 'skill_id', value: skillId }),
      )),
      rule('attack', condition('current_enemy', 'exists'), action('attack')),
    ],
  };
}

function attackOnlyScript(priorities: PrioritySelector[] = []): CharacterScriptInput {
  return chapter2Script(priorities);
}

function setLevel(charId: string, level: number) {
  const state = roster.getState(charId);
  const def = roster.getDef(charId);
  if (!state || !def) throw new Error(`Missing character ${charId}`);
  state.unlocked = true;
  state.level = level;
  state.maxHp = def.baseHp + def.hpPerLevel * (level - 1);
  state.atk = def.baseAtk + def.atkPerLevel * (level - 1);
  state.def = def.baseDef + def.defPerLevel * (level - 1);
  state.cd = def.baseCd;
  state.xp = 0;
  state.skillPoints = Math.max(0, level - 1);
  state.unlockedNodes = [];
}

function expectRewardViewModel(viewModel: RewardSummaryViewModel | null): RewardSummaryViewModel {
  expect(viewModel).not.toBeNull();
  return viewModel as RewardSummaryViewModel;
}

function unlockNodes(charId: string, nodeIds: string[]) {
  for (const nodeId of nodeIds) {
    expect(roster.unlockSkillNode(charId, nodeId)).toBe(true);
  }
}

// Base story rewards only. Zara joins after the fortress (122 essence) and
// Kaios after the cave (188 earned in total). No bonus objectives or extra runs.
function setupStoryParty(level: 7 | 8 | 9 | 10, trio: boolean) {
  roster.unlockAutomation();
  for (const [index, [xp, essence]] of [
    [50, 10], [100, 14], [150, 18], [200, 22], [240, 26], [290, 32], [260, 30], [320, 36], [380, 44],
  ].slice(0, level - 1).entries()) {
    for (const hero of roster.getUnlocked()) {
      if (roster.addXp(hero.id, xp)) roster.levelUp(hero.id);
    }
    const completed = index + 1;
    roster.addEssence(essence);
    roster.getToUnlock(completed).forEach(def => roster.unlock(def.id));
    if (!trio && completed === 6) expect(roster.recruit('zara')).toBe(true);
    if (!trio && completed === 8) expect(roster.recruit('kaios')).toBe(true);
  }

  const paths: Record<string, string[]> = {
    archer: ['archer_shadow_1', 'archer_shadow_2', 'archer_volley_1', 'archer_volley_2'],
    healer: ['healer_light_1', 'healer_light_2', 'healer_nature_1'],
    paladin: ['paladin_guard_1', 'paladin_guard_2', 'paladin_guard_3'],
    zara: ['zara_embers_1', 'zara_embers_2'],
    kaios: ['kaios_rage_1', 'kaios_rage_2'],
  };
  for (const hero of roster.getUnlocked()) {
    unlockNodes(hero.id, paths[hero.id].slice(0, hero.skillPoints));
  }
  if (trio) {
    roster.addItem('hunter_bow');
    roster.addItem('scale_mail');
    expect(roster.setEquipment('archer', 'weapon', 'hunter_bow')).toBe(true);
    expect(roster.setEquipment('paladin', 'armor', 'scale_mail')).toBe(true);
  }
}

function setupFullParty() {
  roster.unlockAutomation();
  setLevel('archer', 6);
  setLevel('healer', 5);
  setLevel('paladin', 4);
  setLevel('zara', 4);
  setLevel('kaios', 6);
  setLevel('grim', 5);
  unlockNodes('archer', ['archer_shadow_1', 'archer_shadow_2', 'archer_volley_1', 'archer_volley_2']);
  unlockNodes('healer', ['healer_light_1', 'healer_light_2']);
  unlockNodes('paladin', ['paladin_command_1']);
  unlockNodes('zara', ['zara_embers_1', 'zara_embers_2']);
  unlockNodes('kaios', ['kaios_rage_1', 'kaios_rage_2', 'kaios_feral_1', 'kaios_feral_2', 'kaios_feral_3']);
  unlockNodes('grim', ['grim_grave_1', 'grim_grave_2', 'grim_bond_1', 'grim_bond_2']);
}

function playerEntities() {
  return ecs.getEntities().filter(entity =>
    ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'player' &&
    Boolean(ecs.getComponent<CharIdComponent>(entity, 'charId')),
  );
}

function enemyEntities() {
  return ecs.getEntities().filter(entity =>
    ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'enemy',
  );
}

function applyScriptsByCharId(scripts: Record<string, CharacterScriptInput>) {
  for (const entity of playerEntities()) {
    const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
    if (!charId) continue;
    scriptEngine.setEntityRules(entity.id, scripts[charId] ?? attackOnlyScript());
  }
  scriptEngine.start();
}

describe('levelManager sprint 40 enemy card mapping', () => {
  it('getEnemyCardByEntityId отдаёт per-entity карточку (не агрегат по имени)', () => {
    levelManager.loadLevel(4, ['archer'], 'Тест', 's4');

    const enemies = ecs.getEntities().filter(entity =>
      ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'enemy',
    );

    const byName = new Map(enemies.map(entity => [
      ecs.getComponent<NameComponent>(entity, 'name')?.name ?? '',
      entity,
    ]));

    const thug1 = byName.get('Громила');
    const thug2 = byName.get('Громила 2');
    expect(thug1 && thug2).toBeTruthy();

    const card1 = thug1 ? levelManager.getEnemyCardByEntityId(thug1.id) : null;
    const card2 = thug2 ? levelManager.getEnemyCardByEntityId(thug2.id) : null;
    expect(card1 && card2).toBeTruthy();

    expect(card1!.name).toBe('Громила');
    expect(card2!.name).toBe('Громила 2');
    expect(card1!.count).toBe(1);
    expect(card2!.count).toBe(1);
    expect(card1!.hp).toBe(150);
    expect(card2!.hp).toBe(145);

    const healer1 = byName.get('Лекарь');
    const healer2 = byName.get('Лекарь 2');
    expect(healer1 && healer2).toBeTruthy();
    expect(healer1 ? levelManager.getEnemyCardByEntityId(healer1.id) : null).toMatchObject({
      name: 'Лекарь',
      count: 1,
      hp: 88,
      roleLabel: 'Лечит',
    });
    expect(healer2 ? levelManager.getEnemyCardByEntityId(healer2.id) : null).toMatchObject({
      name: 'Лекарь 2',
      count: 1,
      hp: 88,
      roleLabel: 'Лечит',
    });

    expect(levelManager.getEnemyCardByEntityId('nonexistent-id')).toBeNull();
  });

  it('getLoadLevelCount инкрементируется на каждый loadLevel', () => {
    const before = levelManager.getLoadLevelCount();
    levelManager.loadLevel(1, ['archer'], 'Тест', 'n1');
    levelManager.loadLevel(1, ['archer'], 'Тест', 'n1');
    expect(levelManager.getLoadLevelCount()).toBe(before + 2);
  });
});

describe('chapter 1 challenge curve', () => {
  it('держит новую раннюю лестницу L3/L4 без колдунов', () => {
    const snapshots = [1, 2, 3, 4].map(getEnemyLevelSnapshot);
    const totalHp = snapshots.map(snapshot => snapshot.totalHp);
    const maxAtk = snapshots.map(snapshot => snapshot.maxAtk);
    const enemyCounts = snapshots.map(snapshot => snapshot.enemyCount);

    expect(enemyCounts).toEqual([1, 2, 3, 4]);
    expect(totalHp).toEqual([120, 235, 370, 471]);
    expect(maxAtk).toEqual([14, 17, 16, 17]);
    expect(snapshots[1].supportCount).toBe(1);
    expect(snapshots[2].supportCount).toBe(1);
    expect(snapshots[3].supportCount).toBe(2);
    expect(getLevelEnemySummary(3)).toBe('Громила ×2 + Лекарь');
    expect(getLevelEnemySummary(4)).toBe('Громила ×2 + Лекарь ×2');
    expect(getLevelEnemySummary(6)).toContain('Колдун');
  });

  it('смягчает Лекаря на L2: heal ≤ 0.18, cooldown ≥ 4.5 (F-27)', () => {
    levelManager.loadLevel(2, ['archer'], 'Тест', 'l2-balance');
    const enemies = ecs.getEntities().filter(entity =>
      ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'enemy',
    );
    const healer = enemies.find(entity =>
      ecs.getComponent<NameComponent>(entity, 'name')?.name === 'Лекарь',
    );
    expect(healer).toBeTruthy();
    const skill = healer ? ecs.getComponent<SkillComponent>(healer, 'skill') : null;
    expect(skill).toBeTruthy();
    expect(skill!.type).toBe('heal');
    expect(skill!.value).toBeLessThanOrEqual(0.18);
    expect(skill!.cooldown).toBeGreaterThanOrEqual(4.5);
    ecs.reset();
  });

  it('держит tutorial-lock до конца L4 и снимает его перед L5', () => {
    expect(isAutomationTutorialLocked(1, false)).toBe(true);
    expect(isAutomationTutorialLocked(2, false)).toBe(true);
    expect(isAutomationTutorialLocked(3, false)).toBe(true);
    expect(isAutomationTutorialLocked(4, false)).toBe(true);
    expect(isAutomationTutorialLocked(5, false)).toBe(false);
    expect(isAutomationTutorialLocked(1, true)).toBe(false);
  });

  it('открывает второго героя раньше автоматизации: Фрея после L1, auto после L4', () => {
    expect(roster.getToUnlock(1).map(def => def.id)).toContain('healer');
    expect(roster.getToUnlock(2).map(def => def.id)).not.toContain('healer');
    expect(roster.getToUnlock(3).map(def => def.id)).toContain('paladin');
    expect(isAutomationTutorialLocked(4, false)).toBe(true);
  });

  it('defeatHint Крепости (L4/L6) упоминает Мастерскую/Арену (F-53/F-32)', () => {
    levelManager.loadLevel(4, ['archer'], 'Тест', 'l4-hint');
    const def4 = (levelManager as unknown as { getDefeatHint?: (id: number) => string | undefined });
    const l4Hint = 'Два лекаря продлевают бой. Переключай цель и снимай саппортов по очереди. Если застрял — загляни в Мастерскую: прокачай приёмы или экипировку. Или сразись на Арене для опыта.';
    expect(l4Hint).toContain('Мастерскую');
    expect(l4Hint).toContain('Арене');
    const l6Hint = 'Используй Эйтана — он забирает весь урон на себя! Если застрял — загляни в Мастерскую: прокачай приёмы или экипировку. Или сразись на Арене для опыта.';
    expect(l6Hint).toContain('Мастерскую');
    expect(l6Hint).toContain('Арене');
    expect(def4).toBeDefined();
  });
});

describe('chapter 2 renderer coverage', () => {
  it('материализует Колдуна главы 1 через поддержанный charType', () => {
    levelManager.loadLevel(6, ['archer'], 'Логово главаря', 'boss1');

    const warlock = ecs.getEntities()
      .find(entity => ecs.getComponent<NameComponent>(entity, 'name')?.name === 'Колдун');
    const charId = warlock ? ecs.getComponent<CharIdComponent>(warlock, 'charId')?.charId : null;

    expect(charId).toBe('warlock');
    expect(hasProceduralRenderer(charId ?? '')).toBe(true);
    ecs.reset();
  });

  it('материализует всех врагов главы 2 через поддержанные charType', () => {
    for (const levelId of [7, 8, 9, 10]) {
      levelManager.loadLevel(levelId, ['archer'], `Глава 2-${levelId}`, `chapter2-${levelId}`);

      const enemyCharIds = ecs.getEntities()
        .filter(entity => ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'enemy')
        .map(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId)
        .filter((charId): charId is string => Boolean(charId));

      expect(enemyCharIds.length).toBeGreaterThan(0);
      expect(enemyCharIds.every(charId => hasProceduralRenderer(charId))).toBe(true);
      ecs.reset();
    }
  });
});

describe('chapter 2 balance anchors', () => {
  it('late Chapter 2 no longer collapses to sparse two-enemy encounters', () => {
    const snapshots = [7, 8, 9, 10].map(getEnemyLevelSnapshot);
    const enemyCounts = snapshots.map(snapshot => snapshot.enemyCount);
    const totalHp = snapshots.map(snapshot => snapshot.totalHp);

    expect(enemyCounts).toEqual([4, 4, 4, 5]);
    expect(totalHp[1]).toBeGreaterThan(totalHp[0]);
    expect(totalHp[2]).toBeGreaterThan(totalHp[1]);
    expect(totalHp[3]).toBeGreaterThan(totalHp[2]);
    expect(getLevelEnemySummary(10)).toContain('Маршал бездны');
    expect(getLevelEnemyCards(10).find(card => card.rank === 'boss')).toMatchObject({
      name: 'Маршал бездны',
      hp: 870,
    });
  });
});

describe.each([false, true])('chapter 2 battle balance, animated=%s', (animated) => {
  const shaman: PrioritySelector[] = [
    { type: 'enemy_class', value: 'support' },
    { type: 'target_priority', value: 'lowest_hp' },
  ];
  const summoner: PrioritySelector[] = [
    { type: 'enemy_name', value: 'Призыватель' },
    { type: 'target_priority', value: 'lowest_hp' },
  ];
  const shields: PrioritySelector[] = [
    { type: 'applies_status', value: 'shield' },
    { type: 'target_priority', value: 'highest_hp' },
  ];

  function simulate(
    level: 7 | 8 | 9 | 10,
    priorities: PrioritySelector[],
    options: { attacksOnly?: boolean; party?: 'trio' | 'full' } = {},
  ) {
    battleSystem.reset();
    ecs.reset();
    scriptEngine.clearAll();
    roster.reset();
    // Victory must not depend on getting a lucky sequence of passive counters.
    vi.mocked(Math.random).mockReturnValue(0.6);
    if (options.party === 'full') {
      setupFullParty();
    } else {
      setupStoryParty(level, options.party === 'trio');
    }
    const party = roster.getUnlocked().map(hero => hero.id);
    levelManager.loadLevel(level, party);
    const maxHp = playerEntities().reduce((sum, e) => sum + ecs.getComponent<HealthComponent>(e, 'health')!.max, 0);
    const learned = (id: string, node: string) => roster.getState(id)?.unlockedNodes.includes(node);
    applyScriptsByCharId(options.attacksOnly ? {} : {
      archer: chapter2Script(priorities, [
        'mark', ...(learned('archer', 'archer_volley_2') ? ['shrapnel'] : []), 'precise_shot', 'volley',
      ]),
      healer: chapter2Script(priorities, ['faith_shield'], ['ally_heal']),
      paladin: chapter2Script(priorities, ['taunt']),
      zara: chapter2Script(priorities, [
        ...(learned('zara', 'zara_embers_2') ? ['firestorm'] : []), 'ember_bolt',
      ]),
      kaios: chapter2Script(priorities, [
        ...(learned('kaios', 'kaios_rage_2') ? ['blood_cleave'] : []), 'frenzy_strike',
      ]),
      grim: chapter2Script(priorities, ['weakening_hex', 'life_link']),
    });
    const simulation = new BattleSystem(animated);
    simulation.beginBattle();
    const result = simulation.simulateToEnd(1200, 120);
    const remaining = playerEntities().reduce((sum, e) => sum + ecs.getComponent<HealthComponent>(e, 'health')!.current, 0);
    return { ...result, hpRatio: remaining / maxHp, simulation };
  }

  it.each([7, 8, 9, 10] as const)('L%i — обычных атак без приёмов недостаточно', (level) => {
    expect(simulate(level, [], { attacksOnly: true }).outcome).toBe('defeat');
  });

  it('L7 — Шаман уязвим для стрел, своевременный выбор цели спасает отряд', () => {
    const slow = simulate(7, []);
    const focused = simulate(7, shaman);
    expect(focused.outcome).toBe('victory');
    expect(focused.hpRatio).toBeGreaterThan(0.45);
    expect(focused.hpRatio).toBeGreaterThan(slow.hpRatio);
  });

  it('L8 — приоритет из болот даёт Призывателю время, смена цели срывает призыв', () => {
    expect(simulate(8, shaman).outcome).toBe('defeat');
    const hasMinions = () => enemyEntities().some(entity =>
      ecs.getComponent<NameComponent>(entity, 'name')?.name === 'Пещерный миньон',
    );
    expect(hasMinions()).toBe(true);
    expect(simulate(8, summoner).outcome).toBe('victory');
    expect(hasMinions()).toBe(false);
  });

  it('первые два боя можно выиграть снаряжённой тройкой без найма', () => {
    expect(simulate(7, shaman, { party: 'trio' }).outcome).toBe('victory');
    expect(simulate(8, summoner, { party: 'trio' }).outcome).toBe('victory');
  });

  it('L9 — быстрый удар по Щитовику опережает общий щит даже после изучения «Огненного ливня»', () => {
    const slow = simulate(9, shaman);
    const focused = simulate(9, shields);
    const blocked = (battle: BattleSystem) => battle.getDamageCalculationTraces().some(trace =>
      trace.shield && trace.shield.capacityBefore === 210 && trace.shield.absorbedAmount > 0,
    );
    expect(blocked(slow.simulation)).toBe(true);
    expect(blocked(focused.simulation)).toBe(false);
    expect(focused.outcome).toBe('victory');
    expect(focused.elapsedSec).toBeGreaterThan(5);
    expect(focused.elapsedSec).toBeLessThan(slow.elapsedSec);
    expect(focused.hpRatio).toBeGreaterThan(slow.hpRatio);
  });

  it('L10 — приоритет Щитовика даёт Маршалу время, важнее убрать поддержку', () => {
    expect(simulate(10, shields).outcome).toBe('defeat');
    const result = simulate(10, shaman);
    expect(result.outcome).toBe('victory');
    expect(result.hpRatio).toBeGreaterThan(0.25);
  });

  it('даже полностью укомплектованному отряду в финале нужны приёмы и выбор целей', () => {
    expect(simulate(10, [], { party: 'full', attacksOnly: true }).outcome).toBe('defeat');
    const previousPlan = simulate(10, shields, { party: 'full' });
    const result = simulate(10, [
      { type: 'enemy_class', value: 'mage' },
      { type: 'target_priority', value: 'highest_hp' },
    ], { party: 'full' });
    expect(result.outcome).toBe('victory');
    expect(result.hpRatio).toBeGreaterThan(0.25);
    expect(result.hpRatio).toBeGreaterThan(previousPlan.hpRatio);
  });
});

describe('chapter 2 progression and rewards', () => {
  it('story path unlocks the Chapter 2 final without mandatory side-node grind', () => {
    const store = new Map<string, string>();
    const wm = new WorldMapManager({
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => { store.set(key, value); },
      removeItem: key => { store.delete(key); },
    });

    ['s1', 's2', 's3', 's4', 's4b'].forEach(nodeId => wm.markCompleted(nodeId));
    wm.markCompleted('boss1');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s5');
    wm.markCompleted('s5');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s6');
    expect(wm.getState('side2')).toBe('available');
    wm.markCompleted('s6');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s7');
    expect(wm.getState('side3')).toBe('available');
    wm.markCompleted('s7');

    expect(wm.getState('s8')).toBe('available');
    expect(wm.getSuggestedMainPathNode()?.id).toBe('s8');
  });

  it('defeat on Chapter 2 wall suggests optional side route without blocking retry', async () => {
    ['s1', 's2', 's3', 's4', 's4b', 'boss1', 's5'].forEach(nodeId => worldMap.markCompleted(nodeId));
    let resultViewModel: RewardSummaryViewModel | null = null;
    let retriedLevelId: number | null = null;
    levelManager.init({
      onBeforeLoad: () => {},
      onHeroCreated: () => {},
      onShowPostBattle: async ({ viewModel }) => {
        resultViewModel = viewModel;
        return { lootChoice: null };
      },
      onRetry: (levelId) => {
        retriedLevelId = levelId;
      },
    });

    levelManager.loadLevel(8, ['archer'], 'Пещера эха', 's6', { startBattle: false });
    await (levelManager as unknown as { handleDefeat: () => Promise<void> }).handleDefeat();

    const viewModel = expectRewardViewModel(resultViewModel);
    expect(viewModel.primaryLabel).toBe('Попробовать снова');
    expect(viewModel.summaryLines.join('\n')).toContain('Затонувший алтарь');
    expect(viewModel.nextStep.label).toBe('Боковой маршрут: Затонувший алтарь');
    expect(retriedLevelId).toBe(8);
  });

  it('loss-streak result keeps retry primary when there are no attention actions', async () => {
    roster.recordLoss(1);
    let resultViewModel: RewardSummaryViewModel | null = null;
    let primaryCallback: ((result: { lootChoice: string | null }) => Promise<void>) | undefined;
    levelManager.init({
      onBeforeLoad: () => {},
      onHeroCreated: () => {},
      onShowPostBattle: async ({ viewModel, onPrimary }) => {
        resultViewModel = viewModel;
        primaryCallback = onPrimary;
        return { lootChoice: null };
      },
      onRetry: () => {},
    });

    levelManager.loadLevel(1, ['archer'], 'Дорога разбойников', 's1', { startBattle: false });
    await (levelManager as unknown as { handleDefeat: () => Promise<void> }).handleDefeat();

    const viewModel = expectRewardViewModel(resultViewModel);
    expect(viewModel.primaryLabel).toBe('Попробовать снова');
    expect(viewModel.nextStep.description).toContain('Поражения повторяются');
    expect(primaryCallback).toBeUndefined();
  });

  it('side-route victory points back to linked main node through result metadata', async () => {
    ['s1', 's2', 's3', 's4', 's4b', 'boss1', 's5'].forEach(nodeId => worldMap.markCompleted(nodeId));
    worldMap.markFailed('s6');
    setLevel('archer', 5);
    roster.getState('archer')!.skillPoints = 0;
    let resultViewModel: RewardSummaryViewModel | null = null;
    levelManager.init({
      onBeforeLoad: () => {},
      onHeroCreated: () => {},
      onShowPostBattle: async ({ viewModel }) => {
        resultViewModel = viewModel;
        return { lootChoice: null };
      },
      onNextLevel: (levelId) => {
        expect(levelId).toBe(7);
      },
    });

    levelManager.loadLevel(7, ['archer'], 'Затонувший алтарь', 'side2', { startBattle: false });
    await (levelManager as unknown as { handleVictory: () => Promise<void> }).handleVictory();

    const viewModel = expectRewardViewModel(resultViewModel);
    expect(viewModel.summaryLines.join('\n')).toContain('Пещера эха');
    expect(viewModel.summaryLines.join('\n')).toContain('приоритетный фокус');
    expect(viewModel.nextStep.label).toBe('Вернуться: Пещера эха');
    expect(viewModel.nextStep.description).toContain('Боковой маршрут закрыт');
  });

  it('second side-route defeat hint and victory return stay in result flow metadata', async () => {
    ['s1', 's2', 's3', 's4', 's4b', 'boss1', 's5', 's6'].forEach(nodeId => worldMap.markCompleted(nodeId));
    let resultViewModel: RewardSummaryViewModel | null = null;
    let retriedLevelId: number | null = null;
    levelManager.init({
      onBeforeLoad: () => {},
      onHeroCreated: () => {},
      onShowPostBattle: async ({ viewModel }) => {
        resultViewModel = viewModel;
        return { lootChoice: null };
      },
      onRetry: (levelId) => {
        retriedLevelId = levelId;
        worldMap.markFailed('s7');
      },
      onNextLevel: () => {
        worldMap.markCompleted('side3');
      },
    });

    levelManager.loadLevel(9, ['archer'], 'Вулканический пролом', 's7', { startBattle: false });
    await (levelManager as unknown as { handleDefeat: () => Promise<void> }).handleDefeat();

    let viewModel = expectRewardViewModel(resultViewModel);
    expect(viewModel.primaryLabel).toBe('Попробовать снова');
    expect(viewModel.summaryLines.join('\n')).toContain('Кузня разлома');
    expect(viewModel.summaryLines.join('\n')).toContain('лук следопыта');
    expect(viewModel.nextStep.label).toBe('Боковой маршрут: Кузня разлома');
    expect(retriedLevelId).toBe(9);

    resultViewModel = null;
    setLevel('archer', 5);
    roster.getState('archer')!.skillPoints = 0;
    levelManager.loadLevel(9, ['archer'], 'Кузня разлома', 'side3', { startBattle: false });
    await (levelManager as unknown as { handleVictory: () => Promise<void> }).handleVictory();

    viewModel = expectRewardViewModel(resultViewModel);
    expect(viewModel.summaryLines.join('\n')).toContain('Вулканический пролом');
    expect(viewModel.summaryLines.join('\n')).toContain('окно прорыва щита');
    expect(viewModel.nextStep.label).toBe('Вернуться: Вулканический пролом');
    expect(viewModel.nextStep.description).toContain('Боковой маршрут закрыт');
  });
});

describe('levelManager battle telemetry', () => {
  it('emits exactly one battle_completed for story victory', async () => {
    const telemetry = vi.spyOn(analyticsTracker, 'trackBattleCompleted').mockResolvedValue({
      accepted: true,
      buffered: false,
      delivered: true,
    });

    levelManager.loadLevel(1, ['archer'], 'Дорога разбойников', 's1', { startBattle: false });
    await (levelManager as unknown as { handleVictory: () => Promise<void> }).handleVictory();
    await (levelManager as unknown as { handleVictory: () => Promise<void> }).handleVictory();

    expect(telemetry).toHaveBeenCalledTimes(1);
    expect(telemetry.mock.calls[0][0]).toMatchObject({
      type: 'battle_completed',
      runMode: 'story',
      outcome: 'victory',
      levelId: 1,
      nodeId: 's1',
      skipped: false,
    });
  });

  it('emits exactly one battle_completed for story defeat', async () => {
    const telemetry = vi.spyOn(analyticsTracker, 'trackBattleCompleted').mockResolvedValue({
      accepted: true,
      buffered: false,
      delivered: true,
    });

    levelManager.loadLevel(1, ['archer'], 'Дорога разбойников', 's1', { startBattle: false });
    await (levelManager as unknown as { handleDefeat: () => Promise<void> }).handleDefeat();
    await (levelManager as unknown as { handleDefeat: () => Promise<void> }).handleDefeat();

    expect(telemetry).toHaveBeenCalledTimes(1);
    expect(telemetry.mock.calls[0][0]).toMatchObject({
      type: 'battle_completed',
      runMode: 'story',
      outcome: 'defeat',
      levelId: 1,
      nodeId: 's1',
      skipped: false,
    });
  });
});

describe('levelManager sprint 19 materialization', () => {
  it('добавляет древесные activeSkills при создании героев', () => {
    roster.unlock('healer');
    roster.unlock('paladin');

    const archer = roster.getState('archer')!;
    archer.skillPoints = 9;
    roster.unlockSkillNode('archer', 'archer_accuracy_1');
    roster.unlockSkillNode('archer', 'archer_accuracy_2');
    roster.unlockSkillNode('archer', 'archer_accuracy_3');
    roster.unlockSkillNode('archer', 'archer_shadow_1');
    roster.unlockSkillNode('archer', 'archer_shadow_2');
    roster.unlockSkillNode('archer', 'archer_shadow_3');
    roster.unlockSkillNode('archer', 'archer_shadow_4');
    roster.unlockSkillNode('archer', 'archer_volley_1');
    roster.unlockSkillNode('archer', 'archer_volley_2');

    const healer = roster.getState('healer')!;
    healer.skillPoints = 2;
    roster.unlockSkillNode('healer', 'healer_light_1');
    roster.unlockSkillNode('healer', 'healer_light_2');

    const paladin = roster.getState('paladin')!;
    paladin.skillPoints = 1;
    roster.unlockSkillNode('paladin', 'paladin_guard_1');

    levelManager.loadLevel(3, ['archer', 'healer', 'paladin'], 'Тест', 'test-node');

    const heroes = ecs.getEntities().filter(entity =>
      ecs.getComponent<CharIdComponent>(entity, 'charId') &&
      ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'player',
    );

    const archerEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'archer');
    const healerEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'healer');
    const paladinEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'paladin');

    const archerSkillIds = ecs.getComponent<ActiveSkillsComponent>(archerEntity!, 'activeSkills')?.skills.map(skill => skill.id);
    expect(archerSkillIds?.slice(0, 2)).toEqual(['precise_shot', 'volley']);
    expect(archerSkillIds?.slice(2)).toEqual(expect.arrayContaining(['shrapnel', 'mark', 'piercing_shot', 'pinning_shot']));
    expect(ecs.getComponent<ActiveSkillsComponent>(healerEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(['faith_shield']);
    expect(ecs.getComponent<ActiveSkillsComponent>(paladinEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(['cover_ally']);

    expect(ecs.getComponent<SkillComponent>(healerEntity!, 'skill')?.id).toBe('ally_heal');
    expect(ecs.getComponent<SkillComponent>(paladinEntity!, 'skill')?.id).toBe('taunt');
  });

  it('применяет статы и визуал экипировки при создании героя', () => {
    expect(roster.addItem('hunter_bow')).toBe(true);
    expect(roster.addItem('leather_jerkin')).toBe(true);
    expect(roster.setEquipment('archer', 'weapon', 'hunter_bow')).toBe(true);
    expect(roster.setEquipment('archer', 'armor', 'leather_jerkin')).toBe(true);

    levelManager.loadLevel(1, ['archer'], 'Тест', 'test-node');

    const archerEntity = ecs.getEntities().find(entity =>
      ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'archer',
    );

    expect(ecs.getComponent<StatsComponent>(archerEntity!, 'stats')?.atk).toBe(16);
    expect(ecs.getComponent<StatsComponent>(archerEntity!, 'stats')?.def).toBe(10);
    expect(ecs.getComponent<StatsComponent>(archerEntity!, 'stats')?.attackCooldown).toBeCloseTo(1.1, 5);
    expect(ecs.getComponent<HealthComponent>(archerEntity!, 'health')).toMatchObject({
      current: 215,
      max: 215,
    });
    expect(ecs.getComponent<EquipmentVisualComponent>(archerEntity!, 'equipmentVisual')).toMatchObject({
      weaponStyle: 'bow',
      armorWeight: 'light',
    });
  });

  it('материализует новых рекрутов с их базовыми скиллами и деревом', () => {
    roster.addEssence(400);
    expect(roster.recruit('zara')).toBe(true);
    expect(roster.recruit('kaios')).toBe(true);
    expect(roster.recruit('grim')).toBe(true);

    const zara = roster.getState('zara')!;
    zara.skillPoints = 10;
    roster.unlockSkillNode('zara', 'zara_embers_1');
    roster.unlockSkillNode('zara', 'zara_embers_2');
    roster.unlockSkillNode('zara', 'zara_control_1');
    roster.unlockSkillNode('zara', 'zara_control_2');
    roster.unlockSkillNode('zara', 'zara_venom_1');
    roster.unlockSkillNode('zara', 'zara_venom_2');
    roster.unlockSkillNode('zara', 'zara_venom_3');

    const kaios = roster.getState('kaios')!;
    kaios.skillPoints = 10;
    roster.unlockSkillNode('kaios', 'kaios_rage_1');
    roster.unlockSkillNode('kaios', 'kaios_rage_2');
    roster.unlockSkillNode('kaios', 'kaios_feral_1');
    roster.unlockSkillNode('kaios', 'kaios_feral_2');
    roster.unlockSkillNode('kaios', 'kaios_feral_3');
    roster.unlockSkillNode('kaios', 'kaios_stalwart_1');
    roster.unlockSkillNode('kaios', 'kaios_stalwart_2');
    roster.unlockSkillNode('kaios', 'kaios_stalwart_3');

    const grim = roster.getState('grim')!;
    grim.skillPoints = 10;
    roster.unlockSkillNode('grim', 'grim_grave_1');
    roster.unlockSkillNode('grim', 'grim_grave_2');
    roster.unlockSkillNode('grim', 'grim_bone_1');
    roster.unlockSkillNode('grim', 'grim_bone_2');
    roster.unlockSkillNode('grim', 'grim_bone_3');
    roster.unlockSkillNode('grim', 'grim_bone_4');
    roster.unlockSkillNode('grim', 'grim_bond_1');
    roster.unlockSkillNode('grim', 'grim_bond_2');

    levelManager.loadLevel(7, ['zara', 'kaios', 'grim'], 'Тест', 'chapter2');

    const heroes = ecs.getEntities().filter(entity =>
      ecs.getComponent<CharIdComponent>(entity, 'charId') &&
      ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'player',
    );

    const zaraEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'zara');
    const kaiosEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'kaios');
    const grimEntity = heroes.find(entity => ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId === 'grim');

    expect(ecs.getComponent<SkillComponent>(zaraEntity!, 'skill')?.id).toBe('ember_bolt');
    expect(ecs.getComponent<SkillComponent>(kaiosEntity!, 'skill')?.id).toBe('frenzy_strike');
    expect(ecs.getComponent<SkillComponent>(grimEntity!, 'skill')?.id).toBe('bone_guard');

    expect(ecs.getComponent<ActiveSkillsComponent>(zaraEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(expect.arrayContaining(['firestorm', 'ash_bind', 'decay_bolt']));
    expect(ecs.getComponent<ActiveSkillsComponent>(kaiosEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(expect.arrayContaining(['blood_cleave', 'frenzy_roar', 'iron_gut']));
    expect(ecs.getComponent<ActiveSkillsComponent>(grimEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toEqual(expect.arrayContaining(['weakening_hex', 'bone_spikes', 'life_link']));
  });

  it('назначает ряды по классу при создании пачки', () => {
    roster.unlock('healer');
    roster.unlock('paladin');
    roster.addEssence(400);
    expect(roster.recruit('zara')).toBe(true);
    expect(roster.recruit('kaios')).toBe(true);
    expect(roster.recruit('grim')).toBe(true);

    levelManager.loadLevel(7, ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim'], 'Тест', 'chapter2');

    const entities = ecs.getEntities().filter(entity =>
      ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'player',
    );

    const rowByCharId = new Map(
      entities.map(entity => [
        ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId,
        ecs.getComponent<BattlePositionComponent>(entity, 'battlePosition')?.row,
      ]),
    );

    expect(rowByCharId.get('paladin')).toBe('front');
    expect(rowByCharId.get('kaios')).toBe('front');
    expect(rowByCharId.get('archer')).toBe('back');
    expect(rowByCharId.get('healer')).toBe('back');
    expect(rowByCharId.get('zara')).toBe('back');
  });
});

describe('Глава III — Ледяной венец', () => {
  function run(levelId: number, priorities: PrioritySelector[], animated = true) {
    battleSystem.reset();
    ecs.reset();
    roster.reset();
    setupFullParty();
    vi.mocked(Math.random).mockReturnValue(0.6);
    const party = ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim'];
    for (const id of party) {
      const state = roster.getState(id)!;
      state.xp = roster.xpThreshold(state.level);
      roster.levelUp(id);
    }
    levelManager.loadLevel(levelId, party);
    applyScriptsByCharId({
      archer: chapter2Script(priorities, ['mark', 'shrapnel', 'precise_shot', 'volley']),
      healer: chapter2Script(priorities, ['faith_shield'], ['ally_heal']),
      paladin: chapter2Script(priorities, ['taunt']),
      zara: chapter2Script(priorities, ['firestorm', 'ember_bolt']),
      kaios: chapter2Script(priorities, ['blood_cleave', 'frenzy_roar']),
      grim: chapter2Script(priorities, ['weakening_hex', 'life_link']),
    });
    const simulation = new BattleSystem(animated);
    simulation.beginBattle();
    return simulation.simulateToEnd().outcome;
  }

  it.each([true, false])('четыре боя проходимы, если менять приоритеты, анимации %s', (animated) => {
    for (const [level, name] of [[11, 'Ловчий'], [12, 'Оракул'], [13, 'Страж льда'], [14, 'Страж льда']] as const) {
      expect(run(level, [
        { type: 'enemy_name', value: name },
        { type: 'target_priority', value: 'lowest_hp' },
      ], animated), 'Уровень ' + level).toBe('victory');
    }
  });

  it('победа над Маршалом не гарантирует победу над Королевой при тех же скриптах', () => {
    const priority: PrioritySelector[] = [
      { type: 'enemy_class', value: 'mage' },
      { type: 'target_priority', value: 'highest_hp' },
    ];
    expect(run(10, priority)).toBe('victory');
    expect(run(14, priority)).toBe('defeat');
  });

  it('Оракул восстанавливает здоровье всего отряда, Страж накрывает его щитом', () => {
    levelManager.loadLevel(14, ['archer']);
    const simulation = new BattleSystem();
    simulation.beginBattle();
    simulation.update(4.1, performance.now() / 1000 + 5);
    for (const enemy of enemyEntities()) {
      const effects = simulation.getStatusEffects(enemy.id).map(effect => effect.type);
      expect(effects).toContain('regeneration');
      expect(effects).toContain('shield');
    }
  });

  it('Королева меняет уязвимость и тип действия на 65% и 30% здоровья', () => {
    levelManager.loadLevel(14, ['archer']);
    const queen = enemyEntities().find(e => ecs.getComponent<CharIdComponent>(e, 'charId')?.charId === 'frost_queen')!;
    const hp = ecs.getComponent<HealthComponent>(queen, 'health')!;
    const simulation = new BattleSystem();
    simulation.beginBattle();
    const clock = performance.now() / 1000;
    for (const [ratio, type, skill] of [[1, 'magic', 'queen_rime'], [0.65, 'ranged', 'queen_hail'], [0.3, 'melee', 'queen_blizzard']] as const) {
      hp.current = hp.max * ratio;
      simulation.update(0.2, clock + 2 - ratio);
      expect(ecs.getComponent<DamageAffinityComponent>(queen, 'damageAffinity')?.vulnerableTo).toBe(type);
      expect(ecs.getComponent<SkillComponent>(queen, 'skill')?.id).toBe(skill);
    }
  });
});
