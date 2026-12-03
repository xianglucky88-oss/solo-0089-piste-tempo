import { remaining } from '../domain/clock.js';
import { outcomes, players } from './names.js';
export function drawScore(ui, current) {
  ui.score.textContent = current.score.join(' : ');
  ui.status.textContent = `${outcomes[current.outcome]} · 剩 ${remaining(current)} 拍 · ${current.rules.target} 分胜`;
  ui.energy.textContent = `体力 ${current.energy.join(' : ')} · ${current.priority === null ? '先机未定' : `${players[current.priority]}占先`}`;
}
