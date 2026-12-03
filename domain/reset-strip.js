import { maxEnergy } from './energy.js';
export function opening(rules) {
  return { positions: [rules.home, rules.length - 1 - rules.home], energy: [maxEnergy, maxEnergy], priority: null };
}
