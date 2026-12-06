import { actions } from './actions.js';
import { legalActions } from './legal-actions.js';
import { settle } from './advance.js';

export const loanAction = 'drive'; // 借力突进：以借支体力出突进
export const maxLoanGap = 2; // 体力差一至两点才可申请补足
export const repayTicks = 3; // 借支当拍不能还，接下来的三拍内得还清

export const loanErrors = Object.freeze({
  used: '借支额度已用',
  range: '体力缺口不在范围内',
  unguaranteed: '无法保证按期还清',
});

export function loanGap(state, side) {
  return actions[loanAction].cost - state.energy[side];
}

// 申请资格：'ok' 可借支；其余为被拒原因（额度已用 / 缺口越界 / 无法保证还款）
export function loanStatus(state, side) {
  const loan = state.loan;
  if (!loan || state.outcome !== 'live' || loan.seat !== side) return 'unavailable';
  if (loan.used) return 'used';
  const gap = loanGap(state, side);
  if (gap < 1 || gap > maxLoanGap) return 'range';
  return guaranteed(state, side) ? 'ok' : 'unguaranteed';
}

// 是否能借由当前公开局面决定：从借支当拍起，对手每拍可选任一原本合法的步法，
// 借支席必须存在一套只根据过去已公开结果调整的合法打法，能在期限内还清。
export function guaranteed(state, side) {
  const foe = 1 - side;
  return legalActions(state, foe).every(their => {
    const loans = [false, false];
    loans[side] = true;
    return repayable(settle(state, side === 0 ? [loanAction, their] : [their, loanAction], loans).next);
  });
}

const memo = new Map();
export function repayable(state) {
  const loan = state.loan;
  if (loan.debt <= 0) return true;
  if (state.outcome !== 'live' || state.tick > loan.due) return false;
  const key = [state.preset, state.positions, state.energy, state.priority, state.score, state.tick, state.outcome, loan.debt, loan.due, loan.seat].flat().join(',');
  if (memo.has(key)) return memo.get(key);
  const seat = loan.seat;
  const theirs = legalActions(state, 1 - seat);
  const ok = legalActions(state, seat).some(my =>
    theirs.every(their => repayable(settle(state, seat === 0 ? [my, their] : [their, my]).next)));
  memo.set(key, ok);
  return ok;
}

// 借支席在 state 走 my（首拍可为借支突进），返回一个能阻止该打法偿清的合法对手应对；无法阻止则返回 null
export function refutation(state, my) {
  const loan = state.loan;
  const seat = loan.seat;
  const legal = legalActions(state, seat);
  const borrowing = !legal.includes(my);
  if (borrowing && !(my === loanAction && !loan.used && loanGap(state, seat) >= 1 && loanGap(state, seat) <= maxLoanGap)) {
    throw new Error('当前拍不能使用该步法');
  }
  for (const their of legalActions(state, 1 - seat)) {
    const loans = [false, false];
    loans[seat] = borrowing;
    const { next } = settle(state, seat === 0 ? [my, their] : [their, my], loans);
    if (!repayable(next)) return { opponent: their, next };
  }
  return null;
}

// 选一步能保住还清保证的合法步法（供电脑借支席还债）
export function repayMove(state, side) {
  const theirs = legalActions(state, 1 - side);
  return legalActions(state, side).find(my =>
    theirs.every(their => repayable(settle(state, side === 0 ? [my, their] : [their, my]).next))) ?? null;
}
