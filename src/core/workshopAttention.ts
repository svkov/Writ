type WorkshopAttentionSection = 'skills' | 'equipment';

interface WorkshopAttentionItemContext {
  canEquip: boolean;
  isEquippedByChar: boolean;
}

interface WorkshopAttentionHeroInput {
  charId: string;
  charName: string;
  unlocked: boolean;
  skillPoints: number;
  equipmentItems: WorkshopAttentionItemContext[];
}

interface WorkshopAttentionSectionState {
  count: number;
  active: boolean;
}

interface WorkshopHeroAttentionState {
  charId: string;
  charName: string;
  totalCount: number;
  sections: Record<WorkshopAttentionSection, WorkshopAttentionSectionState>;
}

export interface WorkshopAttentionState {
  totalCount: number;
  heroes: WorkshopHeroAttentionState[];
}

export function buildWorkshopAttentionState(input: {
  heroes: WorkshopAttentionHeroInput[];
}): WorkshopAttentionState {
  const heroes = input.heroes
    .filter(hero => hero.unlocked)
    .map((hero): WorkshopHeroAttentionState => {
      const skillCount = Math.max(0, Math.floor(hero.skillPoints));
      const equipmentCount = hero.equipmentItems.filter(item => item.canEquip && !item.isEquippedByChar).length;
      const sections = {
        skills: {
          count: skillCount,
          active: skillCount > 0,
        },
        equipment: {
          count: equipmentCount,
          active: equipmentCount > 0,
        },
      };
      return {
        charId: hero.charId,
        charName: hero.charName,
        totalCount: sections.skills.count + sections.equipment.count,
        sections,
      };
    });

  return {
    totalCount: heroes.reduce((sum, hero) => sum + hero.totalCount, 0),
    heroes,
  };
}
