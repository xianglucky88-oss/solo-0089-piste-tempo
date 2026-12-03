export function threats(steps, positions) {
  const gap = positions[1] - positions[0];
  return steps.map(action => Boolean(action.reach && gap <= action.reach));
}
