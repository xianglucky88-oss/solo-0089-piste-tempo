import { actions } from '../domain/actions.js';
import { reasons, sideParticipant } from './names.js';

export function drawDecision(container, frame) {
  const event = frame.event;
  if (!event) {
    if (frame.phase === 'playoff1' || frame.phase === 'playoff2') {
      container.textContent = `${frame.phase === 'playoff1' ? '加赛第一场开始，你站左侧。' : '换场：加赛第二场开始，你站右侧。'}双方在这一拍同时行动。`;
    } else {
      container.textContent = '选择步法，双方在这一拍同时行动。';
    }
    return;
  }
  const [leftId, rightId] = event.selected;
  const leftText = `左·${sideParticipant(frame, 0)} ${actions[leftId].label}`;
  const rightText = `右·${sideParticipant(frame, 1)} ${actions[rightId].label}`;
  let scoreText = '';
  if (event.point !== null && event.point !== undefined) {
    const scorer = sideParticipant(frame, event.point);
    scoreText = ` · ${scorer}得分（按物理${event.point === 0 ? '左' : '右'}侧裁判）`;
  }
  container.textContent = `${leftText} / ${rightText} · ${reasons[event.reason]}${scoreText}`;
}
