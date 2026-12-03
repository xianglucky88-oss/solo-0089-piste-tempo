import { actions } from '../domain/actions.js';
import { reasons, players } from './names.js';
export function drawDecision(container, event) {
  container.textContent = event ? `${event.selected.map(id => actions[id].label).join(' / ')} · ${reasons[event.reason]}${event.point !== null ? ` · ${players[event.point]}得分` : ''}` : '选择步法，双方在这一拍同时行动。';
}
