export const maxEnergy = 6;
export function nextEnergy(previous, action) {
  const recovery = action.cost === 0 ? (action.move === 0 ? 2 : 1) : 0;
  return Math.min(maxEnergy, previous - action.cost + recovery);
}
