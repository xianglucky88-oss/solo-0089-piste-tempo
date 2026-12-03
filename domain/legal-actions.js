import { actionIds, actions } from './actions.js';
export function legalActions(state, side) {
  if (state.outcome !== 'live') return [];
  return actionIds.filter(id => actions[id].cost <= state.energy[side]);
}
