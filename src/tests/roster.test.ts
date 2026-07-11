import { describe, it, expect, beforeEach } from 'vitest';
import { roster, CHARACTER_DEFS, Roster } from '../core/roster';
import { canUnlock } from '../core/skillTree';
import { ROSTER_STORAGE_KEY } from '../core/storageRegistry';

beforeEach(() => {
  roster.reset();
});

describe('Начальное состояние', () => {
  it('автоматизация по умолчанию закрыта', () => {
    expect(roster.isAutomationUnlocked()).toBe(false);
  });

  it('Стрелок разблокирован с начала', () => {
    const s = roster.getState('archer');
    expect(s?.unlocked).toBe(true);
    expect(s?.level).toBe(1);
    expect(s?.xp).toBe(0);
  });

  it('Лекарь и Паладин заблокированы', () => {
    expect(roster.getState('healer')?.unlocked).toBe(false);
    expect(roster.getState('paladin')?.unlocked).toBe(false);
    expect(roster.getState('zara')?.unlocked).toBe(false);
  });

  it('getUnlocked возвращает только Стрелка', () => {
    const unlocked = roster.getUnlocked();
    expect(unlocked).toHaveLength(1);
    expect(unlocked[0].id).toBe('archer');
  });

  it('базовые статы соответствуют CHARACTER_DEFS', () => {
    const def = CHARACTER_DEFS.find(d => d.id === 'archer')!;
    const s = roster.getState('archer')!;
    expect(s.maxHp).toBe(def.baseHp);
    expect(s.atk).toBe(def.baseAtk);
    expect(s.def).toBe(def.baseDef);
    expect(s.cd).toBe(def.baseCd);
  });

  it('skillPoints и unlockedNodes начинаются с 0 / []', () => {
    const s = roster.getState('archer')!;
    expect(s.skillPoints).toBe(0);
    expect(s.unlockedNodes).toEqual([]);
  });
});

describe('Порог XP', () => {
  it('level 1 → 2: 100 XP', () => {
    expect(roster.xpThreshold(1)).toBe(100);
  });

  it('level 2 → 3: 282 XP', () => {
    expect(roster.xpThreshold(2)).toBe(282);
  });
});

describe('Начисление XP', () => {
  it('addXp возвращает false если не достиг порога', () => {
    expect(roster.addXp('archer', 50)).toBe(false);
    expect(roster.getState('archer')?.xp).toBe(50);
  });

  it('addXp возвращает true при достижении порога', () => {
    expect(roster.addXp('archer', 100)).toBe(true);
  });

  it('addXp накапливается от нескольких вызовов', () => {
    roster.addXp('archer', 60);
    const crossed = roster.addXp('archer', 60);
    expect(crossed).toBe(true);
    expect(roster.getState('archer')?.xp).toBe(120);
  });
});

describe('Повышение уровня', () => {
  it('levelUp без достаточного XP возвращает null', () => {
    roster.addXp('archer', 50);
    expect(roster.levelUp('archer')).toBeNull();
  });

  it('levelUp повышает уровень и списывает XP', () => {
    roster.addXp('archer', 100);
    const result = roster.levelUp('archer');
    expect(result).not.toBeNull();
    expect(result?.newLevel).toBe(2);
    expect(roster.getState('archer')?.level).toBe(2);
    expect(roster.getState('archer')?.xp).toBe(0);
  });

  it('levelUp начисляет 1 очко скиллов', () => {
    roster.addXp('archer', 100);
    roster.levelUp('archer');
    expect(roster.getState('archer')?.skillPoints).toBe(1);
  });

  it('levelUp увеличивает статы согласно CHARACTER_DEFS', () => {
    const def = CHARACTER_DEFS.find(d => d.id === 'archer')!;
    const before = { ...roster.getState('archer')! };
    roster.addXp('archer', 100);
    roster.levelUp('archer');
    const after = roster.getState('archer')!;
    expect(after.maxHp).toBeCloseTo(before.maxHp + def.hpPerLevel);
    expect(after.atk).toBeCloseTo(before.atk + def.atkPerLevel);
    expect(after.def).toBeCloseTo(before.def + def.defPerLevel);
  });

  it('XP сверх порога остаётся после level up', () => {
    roster.addXp('archer', 150); // 150 > 100
    roster.levelUp('archer');
    expect(roster.getState('archer')?.xp).toBe(50);
  });
});

describe('Скилл-дерево', () => {
  it('unlockSkillNode без очков возвращает false', () => {
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_1')).toBe(false);
  });

  it('unlockSkillNode с очком разблокирует узел T1 и применяет бонус', () => {
    roster.addXp('archer', 100);
    roster.levelUp('archer'); // +1 skillPoint
    const before = roster.getState('archer')!.atk;
    const ok = roster.unlockSkillNode('archer', 'archer_accuracy_1');
    expect(ok).toBe(true);
    expect(roster.getState('archer')?.skillPoints).toBe(0);
    expect(roster.getState('archer')?.unlockedNodes).toContain('archer_accuracy_1');
    expect(roster.getState('archer')!.atk).toBeCloseTo(before + 2);
  });

  it('unlockSkillNode T2 без T1 возвращает false', () => {
    roster.addXp('archer', 100);
    roster.levelUp('archer');
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_2')).toBe(false);
  });

  it('unlockSkillNode T2 после T1 работает', () => {
    roster.addXp('archer', 100);
    roster.levelUp('archer');
    roster.addXp('archer', 282); // level 3
    roster.levelUp('archer');
    roster.unlockSkillNode('archer', 'archer_accuracy_1');
    const ok = roster.unlockSkillNode('archer', 'archer_accuracy_2');
    expect(ok).toBe(true);
    expect(roster.getState('archer')?.unlockedNodes).toContain('archer_accuracy_2');
  });

  it('unlockSkillNode depth 4 требует depth 3 той же ветки', () => {
    const state = roster.getState('archer')!;
    state.skillPoints = 4;
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_1')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_2')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_4')).toBe(false);
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_3')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_4')).toBe(true);
  });

  it('нельзя разблокировать один и тот же узел дважды', () => {
    roster.addXp('archer', 100);
    roster.levelUp('archer');
    roster.addXp('archer', 282);
    roster.levelUp('archer');
    roster.unlockSkillNode('archer', 'archer_accuracy_1');
    const second = roster.unlockSkillNode('archer', 'archer_accuracy_1');
    expect(second).toBe(false);
  });
});

describe('Миграция unlockedNodes', () => {
  it('не сбрасывает saved profile при загрузке unlocked automation state', () => {
    const storage = createStorage({
      [ROSTER_STORAGE_KEY]: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 50,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
          {
            id: 'healer',
            level: 1,
            xp: 0,
            maxHp: 80,
            atk: 5,
            def: 3,
            cd: 2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
        firstAutoWinShown: true,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.isAutomationUnlocked()).toBe(true);
    expect(migratedRoster.getUnlocked().map(state => state.id)).toEqual(['archer', 'healer']);
    expect(migratedRoster.getState('archer')?.xp).toBe(50);
  });

  it('сохраняет old canonical node ids и новые Лирины nodes из старого save', () => {
    const storage = createStorage({
      [ROSTER_STORAGE_KEY]: JSON.stringify({
        states: [{
          id: 'archer',
          level: 5,
          xp: 0,
          maxHp: 200,
          atk: 12,
          def: 8,
          cd: 1.2,
          unlocked: true,
          skillPoints: 0,
          unlockedNodes: ['archer_accuracy_1', 'archer_accuracy_2', 'archer_accuracy_3'],
          equipment: { weapon: null, armor: null, relic: null },
        }],
        inventory: [],
        essence: 0,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.getState('archer')?.unlockedNodes).toEqual([
      'archer_accuracy_1',
      'archer_accuracy_2',
      'archer_accuracy_3',
    ]);
    expect(migratedRoster.getState('archer')?.orphanedUnlockedNodes).toEqual([]);
  });

  it('не выбрасывает unknown node ids молча при загрузке старого save', () => {
    const storage = createStorage({
      [ROSTER_STORAGE_KEY]: JSON.stringify({
        states: [{
          id: 'archer',
          level: 4,
          xp: 0,
          maxHp: 200,
          atk: 12,
          def: 8,
          cd: 1.2,
          unlocked: true,
          skillPoints: 1,
          unlockedNodes: ['archer_shadow_1', 'legacy_shadow_bonus', 'zara_embers_1'],
          equipment: { weapon: null, armor: null, relic: null },
        }],
        inventory: [],
        essence: 0,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.getState('archer')?.unlockedNodes).toEqual(['archer_shadow_1']);
    expect(migratedRoster.getState('archer')?.orphanedUnlockedNodes).toEqual([
      'legacy_shadow_bonus',
      'zara_embers_1',
    ]);
  });
});

describe('Разблокировка персонажей', () => {
  it('getToUnlock возвращает персонажей для данного уровня', () => {
    const toUnlock = roster.getToUnlock(1);
    expect(toUnlock).toHaveLength(1);
    expect(toUnlock[0].id).toBe('healer');
  });

  it('unlock меняет флаг unlocked', () => {
    roster.unlock('healer');
    expect(roster.getState('healer')?.unlocked).toBe(true);
  });

  it('getToUnlock не возвращает уже разблокированного персонажа', () => {
    roster.unlock('healer');
    expect(roster.getToUnlock(1)).toHaveLength(0);
  });

  it('герои главы 2 не разблокируются автоматически по уровню', () => {
    expect(roster.getToUnlock(5)).toHaveLength(0);
    expect(roster.getState('zara')?.unlocked).toBe(false);
    expect(roster.getState('kaios')?.unlocked).toBe(false);
    expect(roster.getState('grim')?.unlocked).toBe(false);
  });
});

describe('Автоматизация', () => {
  it('видит наличие сохранённого профиля по storage key', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [],
        inventory: [],
        essence: 0,
      }),
    });

    const savedRoster = new Roster(storage);
    expect(savedRoster.hasSavedProfile()).toBe(true);
    expect(new Roster(createStorage()).hasSavedProfile()).toBe(false);
  });

  it('unlockAutomation открывает авто-режим и сохраняет флаг', () => {
    expect(roster.unlockAutomation()).toBe(true);
    expect(roster.isAutomationUnlocked()).toBe(true);
    expect(roster.unlockAutomation()).toBe(false);
  });

  it('мигрирует старый прогресс в automationUnlocked', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 50,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.isAutomationUnlocked()).toBe(true);
  });

  it('уважает явный automationUnlocked=false в сохранении', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 50,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: false,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.isAutomationUnlocked()).toBe(false);
  });

  it('мигрирует старый прогресс в firstAutoWinShown, чтобы не праздновать задним числом', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 2,
            xp: 10,
            maxHp: 215,
            atk: 13.5,
            def: 8.5,
            cd: 1.2,
            unlocked: true,
            skillPoints: 1,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.hasSeenFirstAutoWin()).toBe(true);
  });

  it('уважает явный firstAutoWinShown=false в сохранении', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 0,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
        firstAutoWinShown: false,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.hasSeenFirstAutoWin()).toBe(false);
  });

  it('markFirstAutoWinShown сохраняет флаг только один раз', () => {
    expect(roster.hasSeenFirstAutoWin()).toBe(false);
    expect(roster.markFirstAutoWinShown()).toBe(true);
    expect(roster.hasSeenFirstAutoWin()).toBe(true);
    expect(roster.markFirstAutoWinShown()).toBe(false);
  });

  it('мигрирует старый прогресс в skillAutomationLessonSeen, чтобы не навязывать tutorial старым сейвам', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 0,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.hasSeenFirstEditorTutorial()).toBe(true);
    expect(migratedRoster.hasSeenSkillAutomationLesson()).toBe(true);
  });

  it('уважает явный skillAutomationLessonSeen=false в сохранении', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 0,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
        skillAutomationLessonSeen: false,
        firstEditorTutorialSeen: false,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.hasSeenFirstEditorTutorial()).toBe(false);
    expect(migratedRoster.hasSeenSkillAutomationLesson()).toBe(false);
  });

  it('markSkillAutomationLessonSeen сохраняет флаг только один раз', () => {
    expect(roster.hasSeenFirstEditorTutorial()).toBe(false);
    expect(roster.hasSeenSkillAutomationLesson()).toBe(false);
    expect(roster.markSkillAutomationLessonSeen()).toBe(true);
    expect(roster.hasSeenFirstEditorTutorial()).toBe(true);
    expect(roster.hasSeenSkillAutomationLesson()).toBe(true);
    expect(roster.markSkillAutomationLessonSeen()).toBe(false);
  });

  it('fresh profile начинает Sprint 78 onboarding без пройденных guided-шагов', () => {
    expect(roster.hasConfirmedFirstOrder()).toBe(false);
    expect(roster.hasSeenTargetPriorityLesson()).toBe(false);
    expect(roster.hasSeenReactiveHealLesson()).toBe(false);
  });

  it('markFirstOrderConfirmed также закрывает legacy first script lesson', () => {
    expect(roster.markFirstOrderConfirmed()).toBe(true);
    expect(roster.hasConfirmedFirstOrder()).toBe(true);
    expect(roster.hasSeenSkillAutomationLesson()).toBe(true);
    expect(roster.hasSeenFirstEditorTutorial()).toBe(true);
    expect(roster.markFirstOrderConfirmed()).toBe(false);
  });

  it('markTargetPriorityLessonSeen и markReactiveHealLessonSeen сохраняют отдельные шаги', () => {
    expect(roster.markTargetPriorityLessonSeen()).toBe(true);
    expect(roster.hasSeenTargetPriorityLesson()).toBe(true);
    expect(roster.markTargetPriorityLessonSeen()).toBe(false);

    expect(roster.markReactiveHealLessonSeen()).toBe(true);
    expect(roster.hasSeenReactiveHealLesson()).toBe(true);
    expect(roster.markReactiveHealLessonSeen()).toBe(false);
  });

  it('мигрирует старый automation save как прошедший Sprint 78 guided-шаги', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 0,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.hasConfirmedFirstOrder()).toBe(true);
    expect(migratedRoster.hasSeenTargetPriorityLesson()).toBe(true);
    expect(migratedRoster.hasSeenReactiveHealLesson()).toBe(true);
  });

  it('уважает явные false для новых Sprint 78 tutorial flags', () => {
    const storage = createStorage({
      automate_rpg_roster_v1: JSON.stringify({
        states: [
          {
            id: 'archer',
            level: 1,
            xp: 0,
            maxHp: 200,
            atk: 12,
            def: 8,
            cd: 1.2,
            unlocked: true,
            skillPoints: 0,
            unlockedNodes: [],
            equipment: { weapon: null, armor: null, relic: null },
          },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
        firstOrderConfirmed: false,
        targetPriorityLessonSeen: false,
        reactiveHealLessonSeen: false,
      }),
    });

    const migratedRoster = new Roster(storage);
    expect(migratedRoster.hasConfirmedFirstOrder()).toBe(false);
    expect(migratedRoster.hasSeenTargetPriorityLesson()).toBe(false);
    expect(migratedRoster.hasSeenReactiveHealLesson()).toBe(false);
  });
});

describe('Эссенция и найм', () => {
  it('копит эссенцию и тратит её на найм', () => {
    expect(roster.getEssence()).toBe(0);
    roster.addEssence(120);
    expect(roster.getEssence()).toBe(120);
    expect(roster.recruit('zara')).toBe(true);
    expect(roster.getState('zara')?.unlocked).toBe(true);
    expect(roster.getEssence()).toBe(40);
  });

  it('не даёт нанять героя без эссенции', () => {
    expect(roster.recruit('grim')).toBe(false);
    expect(roster.getState('grim')?.unlocked).toBe(false);
  });

  it('покупает Возвышение ветки только после capstone и списывает растущую цену', () => {
    const archer = roster.getState('archer')!;
    archer.unlockedNodes = [
      'archer_accuracy_1',
      'archer_accuracy_2',
      'archer_accuracy_3',
      'archer_accuracy_4',
    ];
    roster.addEssence(500);

    expect(roster.ascendBranch('archer', 'accuracy')).toBe(false);
    expect(roster.getBranchAscensionStep('archer', 'accuracy')).toBe(0);
    expect(roster.getEssence()).toBe(500);

    archer.unlockedNodes.push('archer_accuracy_5');
    expect(roster.ascendBranch('archer', 'accuracy')).toBe(true);
    expect(roster.getBranchAscensionStep('archer', 'accuracy')).toBe(1);
    expect(roster.getEssence()).toBe(420);

    expect(roster.ascendBranch('archer', 'accuracy')).toBe(true);
    expect(roster.getBranchAscensionStep('archer', 'accuracy')).toBe(2);
    expect(roster.getEssence()).toBe(300);
  });

  it('блокирует Возвышение при нехватке Эссенции и после 3 шагов', () => {
    const archer = roster.getState('archer')!;
    archer.unlockedNodes = [
      'archer_accuracy_1',
      'archer_accuracy_2',
      'archer_accuracy_3',
      'archer_accuracy_4',
      'archer_accuracy_5',
    ];
    roster.addEssence(79);

    expect(roster.getBranchAscensionStatus('archer', 'accuracy')).toMatchObject({
      nextCost: 80,
      canPurchase: false,
      blockReason: 'insufficient_essence',
    });
    expect(roster.ascendBranch('archer', 'accuracy')).toBe(false);

    roster.addEssence(301);
    expect(roster.ascendBranch('archer', 'accuracy')).toBe(true);
    expect(roster.ascendBranch('archer', 'accuracy')).toBe(true);
    expect(roster.ascendBranch('archer', 'accuracy')).toBe(true);
    expect(roster.ascendBranch('archer', 'accuracy')).toBe(false);
    expect(roster.getBranchAscensionStatus('archer', 'accuracy')).toMatchObject({
      step: 3,
      nextCost: null,
      blockReason: 'maxed',
    });
  });

  it('сохраняет branchAscension в старом save key и мигрирует old saves в пустой state', () => {
    const legacyStorage = createStorage({
      [ROSTER_STORAGE_KEY]: JSON.stringify({
        states: [{
          id: 'archer',
          level: 5,
          xp: 0,
          maxHp: 200,
          atk: 12,
          def: 8,
          cd: 1.2,
          unlocked: true,
          skillPoints: 0,
          unlockedNodes: ['archer_accuracy_1', 'archer_accuracy_2', 'archer_accuracy_3', 'archer_accuracy_4', 'archer_accuracy_5'],
          equipment: { weapon: null, armor: null, relic: null },
        }],
        inventory: [],
        essence: 500,
      }),
    });
    const legacyRoster = new Roster(legacyStorage);
    expect(legacyRoster.getState('archer')?.branchAscension).toEqual({});

    expect(legacyRoster.ascendBranch('archer', 'accuracy')).toBe(true);
    const loadedRoster = new Roster(legacyStorage);
    expect(loadedRoster.getBranchAscensionStep('archer', 'accuracy')).toBe(1);
    expect(loadedRoster.getEssence()).toBe(420);
  });
});

describe('Контекст экипировки', () => {
  it('помечает предмет другого героя как занятый', () => {
    roster.unlock('healer');
    roster.addItem('bloodstone');
    roster.setEquipment('archer', 'relic', 'bloodstone');

    const healerItems = roster.getOwnedItemsForCharacter('healer');
    expect(healerItems).toEqual(expect.arrayContaining([
      expect.objectContaining({
        item: expect.objectContaining({ id: 'bloodstone' }),
        ownerId: 'archer',
        canEquip: false,
        isEquippedByChar: false,
        reason: 'Надето на Лире',
      }),
    ]));
  });

  it('объясняет class restriction для неподходящего предмета', () => {
    roster.unlock('healer');
    roster.addItem('hunter_bow');

    const healerItems = roster.getOwnedItemsForCharacter('healer');
    expect(healerItems).toEqual(expect.arrayContaining([
      expect.objectContaining({
        item: expect.objectContaining({ id: 'hunter_bow' }),
        canEquip: false,
        reason: 'Только для Стрелок',
      }),
    ]));
  });

  it('считает предмет надетым и доступным для снятия на выбранном герое', () => {
    roster.addItem('leather_jerkin');
    roster.setEquipment('archer', 'armor', 'leather_jerkin');

    const archerItems = roster.getOwnedItemsForCharacter('archer');
    expect(archerItems).toEqual(expect.arrayContaining([
      expect.objectContaining({
        item: expect.objectContaining({ id: 'leather_jerkin' }),
        ownerId: 'archer',
        canEquip: true,
        isEquippedByChar: true,
        reason: null,
      }),
    ]));
  });
});

describe('Быстрые апгрейды мастерской', () => {
  it('ведёт сначала к первому доступному очку навыка', () => {
    roster.unlock('healer');
    roster.addXp('healer', 100);
    roster.levelUp('healer');
    roster.addItem('hunter_bow');

    expect(roster.getNextWorkshopActionable()).toEqual(expect.objectContaining({
      charId: 'healer',
      section: 'skills',
      kind: 'skill',
      nodeId: 'healer_light_1',
    }));
  });

  it('оставляет recommendation подсказкой: Фрея может выбрать Природу вместо Света', () => {
    roster.unlock('healer');
    const healer = roster.getState('healer')!;
    healer.skillPoints = 1;

    expect(roster.getNextWorkshopActionable()).toEqual(expect.objectContaining({
      charId: 'healer',
      section: 'skills',
      kind: 'skill',
      nodeId: 'healer_light_1',
    }));
    expect(canUnlock(healer, 'healer_nature_1')).toBe(true);

    expect(roster.unlockSkillNode('healer', 'healer_nature_1')).toBe(true);
    expect(healer.unlockedNodes).toContain('healer_nature_1');
    expect(healer.unlockedNodes).not.toContain('healer_light_1');
  });

  it('подсвечивает очевидный предмет, если слот пустой', () => {
    roster.addItem('hunter_bow');

    expect(roster.getNextWorkshopActionable()).toEqual(expect.objectContaining({
      charId: 'archer',
      section: 'equipment',
      kind: 'equipment',
      itemId: 'hunter_bow',
      slot: 'weapon',
    }));
  });

  it('после экипировки очевидного предмета actionable исчезает', () => {
    roster.addItem('hunter_bow');
    roster.setEquipment('archer', 'weapon', 'hunter_bow');

    expect(roster.getNextWorkshopActionable()).toBeNull();
  });

  it('видит доступного рекрута для кнопки + Добавить', () => {
    roster.addEssence(80);

    expect(roster.getRecruitOpportunity()?.id).toBe('zara');
  });
});

describe('reset', () => {
  it('сбрасывает XP, уровни, разблокировки и скилл-очки', () => {
    roster.addXp('archer', 150);
    roster.levelUp('archer');
    roster.unlock('healer');
    roster.markSpeedHotkeysLessonSeen();
    roster.reset();

    expect(roster.getState('archer')?.level).toBe(1);
    expect(roster.getState('archer')?.xp).toBe(0);
    expect(roster.getState('healer')?.unlocked).toBe(false);
    expect(roster.getState('archer')?.skillPoints).toBe(0);
    expect(roster.getState('archer')?.unlockedNodes).toEqual([]);
    expect(roster.hasSeenSpeedHotkeysLesson()).toBe(false);
  });
});

describe('speed hotkeys lesson flag (Sprint 53.3)', () => {
  it('новый профиль начинает с unseen-флагом', () => {
    expect(roster.hasSeenSpeedHotkeysLesson()).toBe(false);
  });

  it('markSpeedHotkeysLessonSeen сохраняет флаг и второй вызов не меняет состояние', () => {
    const storage = createStorage();
    const r1 = new Roster(storage);

    expect(r1.hasSeenSpeedHotkeysLesson()).toBe(false);
    expect(r1.markSpeedHotkeysLessonSeen()).toBe(true);
    expect(r1.markSpeedHotkeysLessonSeen()).toBe(false);

    const r2 = new Roster(storage);
    expect(r2.hasSeenSpeedHotkeysLesson()).toBe(true);
  });

  it('старый save без speedHotkeysLessonSeen мигрирует в seen, чтобы не навязывать урок', () => {
    const legacySave = {
      states: CHARACTER_DEFS.map(def => ({
        id: def.id,
        level: 1,
        xp: 0,
        maxHp: def.baseHp,
        atk: def.baseAtk,
        def: def.baseDef,
        cd: def.baseCd,
        unlocked: def.unlockAfterLevel === 0,
        skillPoints: 0,
        unlockedNodes: [],
        equipment: { weapon: null, armor: null, relic: null },
      })),
      inventory: [],
      essence: 0,
    };
    const storage = createStorage({
      [ROSTER_STORAGE_KEY]: JSON.stringify(legacySave),
    });

    const r = new Roster(storage);

    expect(r.hasSeenSpeedHotkeysLesson()).toBe(true);
  });
});

describe('consecutive loss-streak (F-53/F-32)', () => {
  it('инкрементируется при проигрыше на уровне', () => {
    roster.recordLoss(4);
    expect(roster.getConsecutiveLosses(4)).toBe(1);
    roster.recordLoss(4);
    expect(roster.getConsecutiveLosses(4)).toBe(2);
  });

  it('сбрасывается при победе на этом уровне', () => {
    roster.recordLoss(4);
    roster.recordLoss(4);
    expect(roster.getConsecutiveLosses(4)).toBe(2);
    roster.recordVictory(4);
    expect(roster.getConsecutiveLosses(4)).toBe(0);
  });

  it('не зависит от других уровней', () => {
    roster.recordLoss(4);
    roster.recordLoss(6);
    expect(roster.getConsecutiveLosses(4)).toBe(1);
    expect(roster.getConsecutiveLosses(6)).toBe(1);
    roster.recordVictory(4);
    expect(roster.getConsecutiveLosses(4)).toBe(0);
    expect(roster.getConsecutiveLosses(6)).toBe(1);
  });

  it('persistится в storage и восстанавливается через Roster constructor', () => {
    const storage = createStorage();
    const r1 = new Roster(storage);
    r1.recordLoss(4);
    r1.recordLoss(4);
    expect(r1.getConsecutiveLosses(4)).toBe(2);

    const r2 = new Roster(storage);
    expect(r2.getConsecutiveLosses(4)).toBe(2);
  });

  it('reset обнуляет loss-streak', () => {
    roster.recordLoss(4);
    roster.recordLoss(4);
    roster.reset();
    expect(roster.getConsecutiveLosses(4)).toBe(0);
  });
});

function createStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}
