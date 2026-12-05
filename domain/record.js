import { replay } from './replay.js';
import { presets } from './presets.js';
import { normalizeChains } from './chain.js';
import { replayChain } from './chain-match.js';

export function record(preset, commands) { return { version: 1, preset, commands }; }

export function recordChain(chains, commands, preset = 'sprint') {
  return { version: 2, mode: 'chain', preset, chains, commands };
}

function readClassicRecord(value) {
  if (value?.version !== 1 || !Object.hasOwn(presets, value.preset) || !Array.isArray(value.commands)
      || value.commands.length > presets[value.preset].ticks
      || value.commands.some(pair => !Array.isArray(pair) || pair.length !== 2)) {
    throw new Error('无法读取剑线录像');
  }
  return { ...record(value.preset, value.commands), frames: replay(value.preset, value.commands) };
}

function readChainRecord(value) {
  const preset = value.preset ?? 'sprint';
  if (value?.version !== 2 || value.mode !== 'chain'
      || preset !== 'sprint'
      || !Object.hasOwn(presets, preset)
      || !Array.isArray(value.commands)
      || value.commands.length > presets[preset].ticks
      || value.commands.some(pair => !Array.isArray(pair) || pair.length !== 2)) {
    throw new Error('无法读取连段赛录像');
  }
  let chains;
  try {
    chains = normalizeChains(value.chains);
  } catch {
    throw new Error('连段配置无效，无法读取录像');
  }
  const frames = replayChain(chains, value.commands, preset);
  return { ...recordChain(chains, value.commands, preset), frames };
}

// 原赛制录像（version 1）与连段赛录像（version 2）均可读回并逐拍重建。
export function readRecord(value) {
  if (value?.version === 1) return readClassicRecord(value);
  if (value?.version === 2) return readChainRecord(value);
  throw new Error('无法读取剑线录像');
}
