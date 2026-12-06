import { remaining } from '../domain/clock.js';
import { outcomes, players } from './names.js';
export function drawScore(ui, current) {
  ui.score.textContent = current.score.join(' : ');
  ui.status.textContent = `${outcomes[current.outcome]}${current.forfeit != null ? ' · 借支违约判负' : ''} · 剩 ${remaining(current)} 拍 · ${current.rules.target} 分胜`;
  ui.energy.textContent = `体力 ${current.energy.join(' : ')} · ${current.priority === null ? '先机未定' : `${players[current.priority]}占先`}`;
  if (ui.loan) ui.loan.textContent = current.loan ? loanLine(current) : '';
}
function loanLine(state) {
  const { seat, used, debt, due } = state.loan;
  if (debt > 0) return `借支席 ${players[seat]} · 欠 ${debt} 点 · 剩 ${due - state.tick + 1} 拍内还清`;
  return `借支席 ${players[seat]} · ${used ? '借支额度已用' : '借支额度未用'}`;
}
