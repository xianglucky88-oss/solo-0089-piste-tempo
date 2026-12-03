export function projectMotion(positions, steps) {
  return [positions[0] + steps[0].move, positions[1] - steps[1].move];
}
export function settleMotion(before, desired) {
  if (desired[0] < desired[1]) return desired;
  return before.slice();
}
