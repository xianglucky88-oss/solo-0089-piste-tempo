import { actions, actionIds } from '../domain/actions.js';
import { legalActions } from '../domain/legal-actions.js';
import { loanAction } from '../domain/loan.js';
export function drawButtons(container, frame, inReview, choose, chooseLoan) {
  const available = inReview ? [] : legalActions(frame, 0);
  const buttons = actionIds.map(id => {
    const button = document.createElement('button');
    const action = actions[id];
    button.type = 'button';
    button.textContent = `${action.label} · ${action.cost ? `耗 ${action.cost}` : '恢复'}`;
    button.disabled = !available.includes(id);
    button.onclick = () => choose(id);
    return button;
  });
  if (!inReview && frame.outcome === 'live' && frame.loan && frame.loan.seat === 0 && !available.includes(loanAction)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '借力突进 · 申请借支';
    button.onclick = () => chooseLoan();
    buttons.push(button);
  }
  container.replaceChildren(...buttons);
}
