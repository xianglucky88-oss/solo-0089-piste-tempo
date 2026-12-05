import { addPoint } from './score.js';
import { nextTick } from './clock.js';
import { opening } from './reset-strip.js';
import { outcome } from './match-end.js';
import { adjudicate } from './exchange.js';

export function advance(state, player, opponent) {
  const { event, continued, resetByRuling } = adjudicate(state, player, opponent);
  const next = {
    ...state,
    score: addPoint(state.score, event.point),
    tick: nextTick(state.tick),
    ...(resetByRuling ? opening(state.rules) : continued),
  };
  next.outcome = outcome(next);
  return { next, event };
}
