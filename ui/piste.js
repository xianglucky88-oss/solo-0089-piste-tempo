export function drawPiste(container, frame) {
  const state = frame.state;
  const playerSide = frame.orientation === 'playerRight' ? 1 : 0;
  container.style.setProperty('--length', state.rules.length);
  const opening = new Set(frame.openingCells ?? []);
  container.replaceChildren(...Array.from({ length: state.rules.length }, (_, index) => {
    const slot = document.createElement('div');
    const side = state.positions.indexOf(index);
    slot.className = 'slot';
    if (side === -1) {
      slot.textContent = `${index + 1}`;
    } else {
      // 颜色仍按身体实际所在物理侧；文字记给实际参赛者（换侧后第二场你在右）。
      slot.textContent = side === playerSide ? '你' : '敌';
      slot.dataset.side = String(side);
    }
    if (frame.event?.contact?.includes(index)) slot.dataset.contact = 'yes';
    if (opening.has(index)) slot.dataset.opening = 'yes';
    return slot;
  }));
}
