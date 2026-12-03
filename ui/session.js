import { createMatch } from '../domain/initial.js';
export function freshSession(preset) {
  return { preset, commands: [], frames: [{ state:createMatch(preset), event:null }], cursor:0 };
}
