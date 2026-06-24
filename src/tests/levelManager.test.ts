import { beforeEach, describe, expect, it } from 'vitest';
import { ecs } from '../core/ecs';
import {
  ActiveSkillsComponent,
  BattlePositionComponent,
  CharacterClassComponent,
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
  isAutomationTutorialLocked,
  layoutParty,
  levelManager,
} from '../core/levelManager';
import { roster } from '../core/roster';
import { hasProceduralRenderer } from '../render/characterRenderer';

beforeEach(() => {
  ecs.reset();
  roster.reset();
  levelManager.init({
    onBeforeLoad: () => {},
    onHeroCreated: () => {},
  });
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

describe('enemy card golden fixtures before Content enemy view-model', () => {
  it('фиксирует L2 healer preview как baseline для будущего EnemyViewModel', () => {
    expect(getLevelEnemyCards(2)).toEqual([
      {
        name: 'Лекарь',
        roleLabel: 'Лечит',
        summary: 'Возвращает здоровье союзникам. Если оставить его в живых, бой затянется.',
        focusHint: 'Сначала выбери его целью.',
        count: 1,
        hp: 90,
        atk: 6,
        def: 4,
        characterClass: 'support',
        attackType: 'magic',
        rank: undefined,
        tactics: ['Возвращает здоровье союзникам. Если оставить его в живых, бой затянется.'],
        weaknesses: undefined,
      },
    ]);
  });

  it('фиксирует L4 duplicate enemy cards: aggregate preview и per-entity факты', () => {
    expect(getLevelEnemyCards(4)).toEqual([
      {
        name: 'Лекарь ×2',
        roleLabel: 'Лечит',
        summary: 'Возвращает здоровье всей передней линии, пока стоит в живых.',
        focusHint: 'Двух лекарей выгодно снимать как можно раньше.',
        count: 2,
        hp: 88,
        atk: 6,
        def: 4,
        characterClass: 'support',
        attackType: 'magic',
        rank: undefined,
        tactics: ['Возвращает здоровье всей передней линии, пока стоит в живых.'],
        weaknesses: undefined,
      },
    ]);

    levelManager.loadLevel(4, ['archer'], 'Тест', 's4');
    const cardsByName = new Map(
      ecs.getEntities()
        .filter(entity => ecs.getComponent<FactionComponent>(entity, 'faction')?.side === 'enemy')
        .map(entity => [
          ecs.getComponent<NameComponent>(entity, 'name')?.name ?? '',
          levelManager.getEnemyCardByEntityId(entity.id),
        ]),
    );

    expect(cardsByName.get('Громила')).toMatchObject({ name: 'Громила', count: 1, hp: 150, atk: 17, def: 8 });
    expect(cardsByName.get('Громила 2')).toMatchObject({ name: 'Громила 2', count: 1, hp: 145, atk: 17, def: 8 });
    expect(cardsByName.get('Лекарь')).toMatchObject({ name: 'Лекарь', count: 1, hp: 88, roleLabel: 'Лечит' });
    expect(cardsByName.get('Лекарь 2')).toMatchObject({ name: 'Лекарь 2', count: 1, hp: 88, roleLabel: 'Лечит' });
  });

  it('фиксирует Chapter 2 boss card без изменения boss facts', () => {
    expect(getLevelEnemyCards(10)).toEqual([
      {
        name: 'Маршал бездны',
        roleLabel: 'Фазовый босс',
        summary: 'Меняет стойку по HP: сначала жжёт, потом уходит в summon+shield, а в финале травит.',
        focusHint: 'Смотри на текущую фазу и меняй тип ответа по уязвимости босса.',
        count: 1,
        hp: 430,
        atk: 24,
        def: 14,
        characterClass: 'mage',
        attackType: 'magic',
        rank: 'boss',
        tactics: [
          'Меняет стойку по HP: burn → summon+shield → poison',
          'В каждой фазе уязвим к своему типу контр-атаки',
        ],
        weaknesses: ['Подстраивать фокус по фазе', 'Срывать щит до бурста'],
      },
    ]);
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

describe('levelManager sprint 19 materialization', () => {
  it('добавляет древесные activeSkills при создании героев', () => {
    roster.unlock('healer');
    roster.unlock('paladin');

    const archer = roster.getState('archer')!;
    archer.skillPoints = 4;
    roster.unlockSkillNode('archer', 'archer_shadow_1');
    roster.unlockSkillNode('archer', 'archer_shadow_2');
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
    expect(archerSkillIds?.slice(2)).toEqual(expect.arrayContaining(['shrapnel', 'mark']));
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
    zara.skillPoints = 2;
    roster.unlockSkillNode('zara', 'zara_embers_1');
    roster.unlockSkillNode('zara', 'zara_embers_2');

    const kaios = roster.getState('kaios')!;
    kaios.skillPoints = 2;
    roster.unlockSkillNode('kaios', 'kaios_rage_1');
    roster.unlockSkillNode('kaios', 'kaios_rage_2');

    const grim = roster.getState('grim')!;
    grim.skillPoints = 2;
    roster.unlockSkillNode('grim', 'grim_grave_1');
    roster.unlockSkillNode('grim', 'grim_grave_2');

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
      .toContain('firestorm');
    expect(ecs.getComponent<ActiveSkillsComponent>(kaiosEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toContain('blood_cleave');
    expect(ecs.getComponent<ActiveSkillsComponent>(grimEntity!, 'activeSkills')?.skills.map(skill => skill.id))
      .toContain('weakening_hex');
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
