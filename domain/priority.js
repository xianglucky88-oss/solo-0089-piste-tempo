export function claimPriority(previous, selected, threats) {
  const saved = selected.map((action, side) => action === 'cover' && threats[1 - side]);
  if (saved[0] !== saved[1]) return saved[0] ? 0 : 1;
  if (selected[0] === 'close' && selected[1] !== 'close') return 0;
  if (selected[1] === 'close' && selected[0] !== 'close') return 1;
  if (previous !== null && ['cover', 'slip'].includes(selected[previous])) return null;
  return previous;
}
