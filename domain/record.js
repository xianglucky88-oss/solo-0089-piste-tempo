import { replay } from './replay.js';
import { presets } from './presets.js';
export function record(preset, commands, seat = 0) { return { version: 1, preset, seat, commands }; }
export function readRecord(value) {
  const seat = value?.seat ?? 0;
  if (value?.version !== 1 || !Object.hasOwn(presets, value.preset) || ![0, 1].includes(seat)
      || !Array.isArray(value.commands)
      || value.commands.length > presets[value.preset].ticks
      || value.commands.some(pair => !Array.isArray(pair) || pair.length !== 2)) throw new Error('无法读取剑线录像');
  return { ...record(value.preset, value.commands, seat), frames: replay(value.preset, value.commands, seat) };
}
