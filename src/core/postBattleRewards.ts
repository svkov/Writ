import type { EquipmentItem } from './equipment';

interface PostBattleLootResolution {
  autoGrantedItems: EquipmentItem[];
  choiceItems: EquipmentItem[];
}

export function resolvePostBattleLoot(items: EquipmentItem[]): PostBattleLootResolution {
  if (items.length <= 1) {
    return {
      autoGrantedItems: [...items],
      choiceItems: [],
    };
  }

  return {
    autoGrantedItems: [],
    choiceItems: [...items],
  };
}
