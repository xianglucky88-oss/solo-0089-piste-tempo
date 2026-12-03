import { replay } from './replay.js';
import { presets } from './presets.js';
export function record(preset, commands) { return { version: 1, preset, commands }; }
export function readRecord(value) {
  if (value?.version !== 1 || !Object.hasOwn(presets, value.preset) || !Array.isArray(value.commands)
      || value.commands.length > presets[value.preset].ticks
      || value.commands.some(pair => !Array.isArray(pair) || pair.length !== 2)) throw new Error('无法读取剑线录像');
  return { ...record(value.preset, value.commands), frames: replay(value.preset, value.commands) };
}
