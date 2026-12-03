import { legalActions } from './legal-actions.js';
export function opponentAction(state) {
  const gap = state.positions[1] - state.positions[0];
  const legal = legalActions(state, 1);
  const variation = (state.tick + state.score[0] * 2 + state.score[1]) % 4;
  const options = gap <= 2
    ? (variation === 0 ? ['cover', 'touch'] : ['touch', 'cover'])
    : gap <= 4 ? (variation === 1 ? ['close', 'drive'] : ['drive', 'close']) : ['close'];
  if (state.energy[1] < 2 && gap > 2) return 'ready';
  return options.find(id => legal.includes(id)) ?? 'ready';
}
