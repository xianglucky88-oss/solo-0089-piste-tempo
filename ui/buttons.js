import { actions, actionIds } from '../domain/actions.js';
import { legalActions } from '../domain/legal-actions.js';

export function drawButtons(container, frame, inReview, choose) {
  const state = frame.state;
  // 加赛第二场玩家站在物理右侧（side 1）；其余阶段玩家在左（side 0）。
  const playerSide = frame.orientation === 'playerRight' ? 1 : 0;
  const available = inReview ? [] : legalActions(state, playerSide);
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
