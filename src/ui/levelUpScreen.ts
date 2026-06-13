export interface LevelUpArgs {
  characterName: string;
  newLevel: number;
  hpGain: number;
  atkGain: number;
  defGain: number;
}

export function formatLevelUpSummary(args: LevelUpArgs): string {
  return `Ур. ${args.newLevel} · +${args.hpGain} HP · +${args.atkGain} ATK · +${args.defGain} DEF · +1 очко скиллов`;
}
