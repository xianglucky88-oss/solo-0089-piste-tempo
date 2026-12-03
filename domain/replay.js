import { createMatch } from './initial.js';
import { advance } from './advance.js';
export function replay(preset, commands) {
  const frames = [{ state: createMatch(preset), event: null }];
  for (const [left, right] of commands) {
    const { next, event } = advance(frames.at(-1).state, left, right);
    frames.push({ state: next, event });
  }
  return frames;
}
