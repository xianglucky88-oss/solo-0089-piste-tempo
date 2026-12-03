import { presets } from './presets.js';
import { opening } from './reset-strip.js';
export function createMatch(preset = 'standard') {
  if (!Object.hasOwn(presets, preset)) throw new Error('没有这条赛道');
  const rules = presets[preset];
  return { preset, rules, tick: 0, score: [0, 0], ...opening(rules), outcome: 'live' };
}
