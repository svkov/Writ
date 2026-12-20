export const oilReward = 30;

export function fameDiscount(fame: number) {
  return Math.min(20, Math.max(0, Math.floor(fame / 50) * 5));
}

export function purchasePrice(base: number, fame = 0, tikhon = false) {
  const discount = fameDiscount(fame) + (tikhon ? 10 : 0);
  return Math.max(1, Math.round((base * (100 - discount)) / 100));
}
