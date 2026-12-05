import { actions } from './actions.js';
import { legalActions } from './legal-actions.js';
import { projectMotion, settleMotion } from './motion.js';
import { boundaryDecision, exits } from './boundaries.js';
import { threats } from './reach.js';
import { resolveLights } from './resolution.js';
import { claimPriority } from './priority.js';
import { nextEnergy } from './energy.js';

// 一次双方同时出招的完整裁决：动作合法性、位移、端线、灯态、先机与体力接续。
// 只产出裁决事件与“不复位时”的接续局面，是否复位由调用方按赛制决定。
export function adjudicate(state, player, opponent) {
  const selected = [player, opponent];
  if (!selected.every((id, side) => legalActions(state, side).includes(id))) {
    throw new Error('当前拍不能使用该步法');
  }
  const steps = selected.map(id => actions[id]);
  const desired = projectMotion(state.positions, steps);
  const boundary = boundaryDecision(exits(desired, state.rules.length));
  const positions = settleMotion(state.positions, desired);
  const range = boundary ? [false, false] : threats(steps, positions);
  const result = boundary
    ? { ...boundary, lamps: [false, false] }
    : resolveLights(range, selected, state.priority);
  const event = {
    selected,
    contact: positions,
    range,
    usedPriority: state.priority,
    ...result,
  };
  const continued = {
    positions,
    energy: steps.map((step, side) => nextEnergy(state.energy[side], step)),
    priority: claimPriority(state.priority, selected, range),
  };
  const resetByRuling = Boolean(event.reset || event.point !== null);
  return { event, continued, resetByRuling };
}
