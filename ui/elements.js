export const elements = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
