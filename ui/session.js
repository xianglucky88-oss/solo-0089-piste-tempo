import { createMatch } from '../domain/initial.js';
export function freshSession(preset, seat = 0) {
  return { preset, seat, commands: [], frames: [{ state:createMatch(preset, { seat }), event:null }], cursor:0 };
}
