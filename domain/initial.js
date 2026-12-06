import { presets } from './presets.js';
import { opening } from './reset-strip.js';
export function createMatch(preset = 'standard', { seat = 0 } = {}) {
  if (!Object.hasOwn(presets, preset)) throw new Error('没有这条赛道');
  const rules = presets[preset];
  const state = { preset, rules, tick: 0, score: [0, 0], ...opening(rules), outcome: 'live' };
  // 每场指定一个借支席，借力突进只在标准道开放
  if (rules.loan) state.loan = { seat, used: false, debt: 0, due: 0 };
  return state;
}
