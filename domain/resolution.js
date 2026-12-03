export function resolveLights(threats, selected, priority) {
  const lamps = threats.map((hit, side) => hit && selected[1 - side] !== 'cover');
  if (lamps[0] && lamps[1]) return { point: priority, reason: priority === null ? 'double' : 'priority', lamps };
  if (lamps[0] || lamps[1]) return { point: lamps[0] ? 0 : 1, reason: 'touch', lamps };
  return { point: null, reason: threats.some(Boolean) ? 'cover' : 'empty', lamps };
}
