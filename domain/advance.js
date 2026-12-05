import { actions } from './actions.js';
import { legalActions } from './legal-actions.js';
import { projectMotion, settleMotion } from './motion.js';
import { boundaryDecision, exits } from './boundaries.js';
import { threats } from './reach.js';
import { resolveLights } from './resolution.js';
import { claimPriority } from './priority.js';
import { nextEnergy } from './energy.js';
import { addPoint } from './score.js';
import { nextTick } from './clock.js';
import { opening } from './reset-strip.js';
import { outcome } from './match-end.js';

export function advance(state, player, opponent) {
  const selected = [player, opponent];
  if (!selected.every((id, side) => legalActions(state, side).includes(id))) throw new Error('当前拍不能使用该步法');
  const steps = selected.map(id => actions[id]);
  const desired = projectMotion(state.positions, steps);
  const boundary = boundaryDecision(exits(desired, state.rules.length));
  const positions = settleMotion(state.positions, desired);
  const range = boundary ? [false, false] : threats(steps, positions);
  const result = boundary ? { ...boundary, lamps: [false, false] } : resolveLights(range, selected, state.priority);
  const reset = result.reset || result.point !== null;
  const restart = state.restart ?? opening(state.rules);
  const next = {
    ...state,
    score: addPoint(state.score, result.point),
    tick: nextTick(state.tick),
    ...(reset ? { ...restart } : {
      positions,
      energy: steps.map((step, side) => nextEnergy(state.energy[side], step)),
      priority: claimPriority(state.priority, selected, range),
    }),
  };
  next.outcome = outcome(next);
  return { next, event: { selected, contact: positions, range, usedPriority: state.priority, ...result } };
}
