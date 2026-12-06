import { createMatch } from './initial.js';
import { advance } from './advance.js';
export function replay(preset, commands, seat = 0) {
  const frames = [{ state: createMatch(preset, { seat }), event: null }];
  for (const [left, right] of commands) {
    const { next, event } = advance(frames.at(-1).state, left, right);
    frames.push({ state: next, event });
  }
  return frames;
}
