import { actions } from '../domain/actions.js';
import { reasons, players } from './names.js';
export function drawDecision(container, event) {
  if (!event) {
    container.textContent = '选择步法，双方在这一拍同时行动。';
    return;
  }
  let text = `${event.selected.map(id => actions[id].label).join(' / ')} · ${reasons[event.reason]}${event.point !== null ? ` · ${players[event.point]}得分` : ''}`;
  if (event.loan) {
    const notes = [];
    if (event.loan.borrowed) notes.push(`借支 ${event.loan.borrowed} 点`);
    if (event.loan.repaid) notes.push('还债 1 点');
    if (event.loan.forfeit) notes.push(`${players[event.loan.side]}借支违约判负`);
    if (notes.length) text += ` · ${notes.join(' · ')}`;
  }
  container.textContent = text;
}
