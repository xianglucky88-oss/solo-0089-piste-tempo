export function exits(positions, length) {
  return [positions[0] < 0, positions[1] >= length];
}
export function boundaryDecision(flags) {
  if (flags[0] && flags[1]) return { point: null, reason: 'mutualExit', reset: true };
  if (flags[0] || flags[1]) return { point: flags[0] ? 1 : 0, reason: 'exit', reset: true };
  return null;
}
