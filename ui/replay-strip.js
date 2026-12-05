import { phaseNames } from './names.js';

function frameLabel(frame, cursor, max) {
  const phase = frame.phase === 'playoff1' || frame.phase === 'playoff2'
    ? phaseNames[frame.phase]
    : '正赛';
  if (!frame.event) {
    return `${phase}开局 · 本场共 ${frame.state.rules.ticks} 拍（帧 ${cursor}/${max}）`;
  }
  return `${phase} · 第 ${frame.state.tick} / ${frame.state.rules.ticks} 拍（帧 ${cursor}/${max}）`;
}

export function drawReplay(ui, session) {
  ui.frame.max = session.frames.length - 1;
  ui.frame.value = session.cursor;
  ui.frame.disabled = session.frames.length === 1;
  const frame = session.frames[session.cursor];
  ui.frameLabel.textContent = frameLabel(frame, session.cursor, session.frames.length - 1);
  ui.live.disabled = session.cursor === session.frames.length - 1;
}
