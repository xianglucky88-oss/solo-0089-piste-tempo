export function drawPiste(container, frame, event) {
  container.style.setProperty('--length', frame.rules.length);
  container.replaceChildren(...Array.from({ length: frame.rules.length }, (_, index) => {
    const slot = document.createElement('div');
    const side = frame.positions.indexOf(index);
    slot.className = 'slot';
    slot.textContent = side === -1 ? `${index + 1}` : ['你', '敌'][side];
    if (side !== -1) slot.dataset.side = side;
    if (event?.contact.includes(index)) slot.dataset.contact = 'yes';
    return slot;
  }));
}
