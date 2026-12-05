import { createMatch } from '../domain/initial.js';
import { createChainMatch } from '../domain/chain-match.js';

export function freshSession(preset) {
  return { mode: 'classic', preset, commands: [], frames: [{ state: createMatch(preset), event: null }], cursor: 0 };
}

export function freshChainSession(chains, preset = 'sprint') {
  return {
    mode: 'chain',
    preset,
    chains,
    commands: [],
    frames: [{ state: createChainMatch({ chains, preset }), event: null }],
    cursor: 0,
  };
}
