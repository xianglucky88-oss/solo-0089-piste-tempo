import { replay, replayCampaign } from './replay.js';
import { presets } from './presets.js';

export function record(preset, commands) { return { version: 1, preset, commands }; }

// v2 录像：正赛 commands 仍为物理左右顺序（正赛玩家恒在左）；
// playoff.legs 两场的 commands 也一律按物理左右顺序记录，orientation 标明该场谁站在右。
export function playoffRecord(preset, regulation, config, legs) {
  return {
    version: 2,
    preset,
    regulation: regulation.map(pair => [pair[0], pair[1]]),
    playoff: {
      config: { ...config },
      legs: legs.map(leg => ({
        orientation: leg.orientation,
        commands: leg.commands.map(pair => [pair[0], pair[1]]),
      })),
    },
  };
}

export function readRecord(value) {
  if (!value || typeof value !== 'object') throw new Error('无法读取剑线录像');
  if (value.version === 1) {
    if (!Object.hasOwn(presets, value.preset) || !Array.isArray(value.commands)
        || value.commands.length > presets[value.preset].ticks
        || value.commands.some(pair => !Array.isArray(pair) || pair.length !== 2)) throw new Error('无法读取剑线录像');
    return { ...record(value.preset, value.commands), frames: replay(value.preset, value.commands) };
  }
  if (value.version === 2) {
    const timeline = replayCampaign(value); // 结构、格位、换场顺序与实际步法都会校验
    return { ...value, ...timeline };
  }
  throw new Error('无法读取剑线录像');
}
