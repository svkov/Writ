import { CharacterDef } from '../core/roster';

export function formatUnlockSummary(def: CharacterDef): string {
  return `${def.name} · ${def.passiveName}: ${def.passiveDesc}`;
}
