import { actions } from './actions.js';
import { legalActions } from './legal-actions.js';
import { projectMotion, settleMotion } from './motion.js';
import { boundaryDecision, exits } from './boundaries.js';
import { threats } from './reach.js';
import { resolveLights } from './resolution.js';
import { claimPriority } from './priority.js';
import { nextEnergy, maxEnergy } from './energy.js';
import { addPoint } from './score.js';
import { nextTick } from './clock.js';
import { opening } from './reset-strip.js';
import { outcome } from './match-end.js';
import { loanAction, loanErrors, loanGap, loanStatus, repayTicks } from './loan.js';

export function advance(state, player, opponent) {
  const selected = [player, opponent];
  const loans = selected.map((id, side) => {
    if (legalActions(state, side).includes(id)) return false;
    if (id === loanAction && state.loan && state.loan.seat === side) {
      const status = loanStatus(state, side);
      if (status === 'ok') return true;
      throw new Error(loanErrors[status] ?? '当前拍不能借支');
    }
    throw new Error('当前拍不能使用该步法');
  });
  return settle(state, selected, loans);
}

export function settle(state, selected, loans = [false, false]) {
  const steps = selected.map(id => actions[id]);
  const desired = projectMotion(state.positions, steps);
  const boundary = boundaryDecision(exits(desired, state.rules.length));
  const positions = settleMotion(state.positions, desired);
  const range = boundary ? [false, false] : threats(steps, positions);
  const result = boundary ? { ...boundary, lamps: [false, false] } : resolveLights(range, selected, state.priority);
  const reset = result.reset || result.point !== null;
  const loan = state.loan ?? null;
  const repaid = [false, false];
  let nextLoan = loan;
  if (loan) {
    nextLoan = { ...loan };
    for (const side of [0, 1]) {
      if (loans[side]) {
        nextLoan.used = true;
        nextLoan.debt = loanGap(state, side);
        nextLoan.due = state.tick + repayTicks;
      }
    }
    const seat = loan.seat;
    // 有效还款需选蓄势且对手当拍未亮灯；借支当拍不能还
    if (nextLoan.debt > 0 && !loans[seat] && selected[seat] === 'ready' && !result.lamps[1 - seat]) {
      nextLoan.debt -= 1;
      repaid[seat] = true;
    }
  }
  const next = {
    ...state,
    score: addPoint(state.score, result.point),
    tick: nextTick(state.tick),
    ...(nextLoan ? { loan: nextLoan } : {}),
    // 得分或双退复位照旧，欠额和已过的还款拍数接着算
    ...(reset ? opening(state.rules) : {
      positions,
      energy: steps.map((step, side) => repaid[side]
        ? Math.min(maxEnergy, state.energy[side] + 1) // 本次回复中的一点抵债，其他回气照常入账
        : nextEnergy(state.energy[side] + (loans[side] ? loanGap(state, side) : 0), step)),
      priority: claimPriority(state.priority, selected, range),
    }),
  };
  next.outcome = outcome(next);
  // 最后一拍的还款先入账，尚有欠额才判罚：期限已过或比赛结束仍欠钱，借支席判负
  if (nextLoan && nextLoan.debt > 0 && (next.tick > nextLoan.due || next.outcome !== 'live')) {
    next.forfeit = nextLoan.seat;
    next.outcome = nextLoan.seat === 0 ? 'right' : 'left';
  }
  const event = { selected, contact: positions, range, usedPriority: state.priority, ...result };
  if (nextLoan && (loans.some(Boolean) || repaid.some(Boolean) || next.forfeit != null)) {
    event.loan = {
      side: nextLoan.seat,
      borrowed: loans[nextLoan.seat] ? loanGap(state, nextLoan.seat) : 0,
      repaid: repaid[nextLoan.seat] ? 1 : 0,
      debt: nextLoan.debt,
      due: nextLoan.due,
      forfeit: next.forfeit === nextLoan.seat,
    };
  }
  return { next, event };
}
