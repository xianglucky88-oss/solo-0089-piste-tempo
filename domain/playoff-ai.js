import { actionIds } from './actions.js';
import { legalActions } from './legal-actions.js';
import { advance } from './advance.js';
import { participantNet, computerSide } from './playoff.js';

// 第二场专用电脑策略：
// 每一拍从合法步法中选择这样一步——无论玩家本拍及今后每拍任意选择何种合法步法反制，
// 都能使“整对（本场剩余拍 + 第一场已定格净胜）电脑净胜分”的最低值最大。
// 第一场的净胜差对所有候选是同一常数，不影响选择；这里递归的是本场净胜分。
// 电脑只使用拍前公开局面，决策树中把玩家当拍的所有合法选择都视为最坏情况，
// 因此不会读取玩家本拍已经选定的动作。

function immediateNet(event, orientation) {
  return participantNet(event, orientation);
}

// 给定拍前局面与剩余拍数，返回电脑采取稳健策略时可保证的本场最低净胜分。
function guaranteedValue(state, orientation) {
  const remaining = state.rules.ticks - state.tick;
  if (remaining <= 0 || state.outcome !== 'live') return 0;
  const cSide = computerSide(orientation);
  const pSide = 1 - cSide;
  const computerLegal = legalActions(state, cSide);
  let best = Number.NEGATIVE_INFINITY;
  for (const computerAction of actionIds) {
    if (!computerLegal.includes(computerAction)) continue;
    const playerLegal = legalActions(state, pSide);
    let worst = Number.POSITIVE_INFINITY;
    for (const playerAction of actionIds) {
      if (!playerLegal.includes(playerAction)) continue;
      const pair = [null, null];
      pair[cSide] = computerAction;
      pair[pSide] = playerAction;
      const { next, event } = advance(state, pair[0], pair[1]);
      const value = immediateNet(event, orientation) + guaranteedValue(next, orientation);
      if (value < worst) worst = value;
    }
    if (worst > best) best = worst;
  }
  return best;
}

// 返回本拍电脑应选步法。候选按工作台原步法顺序 actionIds 遍历，
// 保证值持平时保留最先出现的步法（ready, close, slip, touch, drive, cover）。
export function chooseRobustAction(state, orientation = 'playerRight') {
  const cSide = computerSide(orientation);
  const computerLegal = legalActions(state, cSide);
  let chosen = null;
  let bestWorst = Number.NEGATIVE_INFINITY;
  for (const computerAction of actionIds) {
    if (!computerLegal.includes(computerAction)) continue;
    const pSide = 1 - cSide;
    const playerLegal = legalActions(state, pSide);
    let worst = Number.POSITIVE_INFINITY;
    for (const playerAction of actionIds) {
      if (!playerLegal.includes(playerAction)) continue;
      const pair = [null, null];
      pair[cSide] = computerAction;
      pair[pSide] = playerAction;
      const { next, event } = advance(state, pair[0], pair[1]);
      const value = immediateNet(event, orientation) + guaranteedValue(next, orientation);
      if (value < worst) worst = value;
    }
    // 严格大于：保证值持平沿用原顺序中更靠前的步法。
    if (worst > bestWorst) {
      bestWorst = worst;
      chosen = computerAction;
    }
  }
  return chosen ?? 'ready';
}

// 供演示/测试观察某候选步的保证净胜值。
export function guaranteedNetFor(state, computerAction, orientation = 'playerRight') {
  const cSide = computerSide(orientation);
  const pSide = 1 - cSide;
  const playerLegal = legalActions(state, pSide);
  let worst = Number.POSITIVE_INFINITY;
  for (const playerAction of actionIds) {
    if (!playerLegal.includes(playerAction)) continue;
    const pair = [null, null];
    pair[cSide] = computerAction;
    pair[pSide] = playerAction;
    const { next, event } = advance(state, pair[0], pair[1]);
    const value = immediateNet(event, orientation) + guaranteedValue(next, orientation);
    if (value < worst) worst = value;
  }
  return worst;
}
