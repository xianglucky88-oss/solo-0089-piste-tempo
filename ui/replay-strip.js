export function drawReplay(ui, session) {
  ui.frame.max = session.frames.length - 1;
  ui.frame.value = session.cursor;
  ui.frame.disabled = session.frames.length === 1;
  ui.frameLabel.textContent = `第 ${session.cursor} / ${ui.frame.max} 拍`;
  ui.live.disabled = session.cursor === session.frames.length - 1;
}
