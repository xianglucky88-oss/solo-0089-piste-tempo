import { remaining } from './clock.js';
export function outcome(state) {
  const [left, right] = state.score;
  if (Math.max(left, right) < state.rules.target && remaining(state) > 0) return 'live';
  if (left === right) return 'draw';
  return left > right ? 'left' : 'right';
}
