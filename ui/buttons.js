import { actions, actionIds } from '../domain/actions.js';
import { legalActions } from '../domain/legal-actions.js';
export function drawButtons(container, frame, inReview, choose) {
  const available = inReview ? [] : legalActions(frame, 0);
  container.replaceChildren(...actionIds.map(id => {
    const button = document.createElement('button');
    const action = actions[id];
    button.type = 'button';
    button.textContent = `${action.label} · ${action.cost ? `耗 ${action.cost}` : '恢复'}`;
    button.disabled = !available.includes(id);
    button.onclick = () => choose(id);
    return button;
  }));
}
