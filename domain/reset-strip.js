import { maxEnergy } from './energy.js';
export function opening(rules) {
  return { positions: [rules.home, rules.length - 1 - rules.home], energy: [maxEnergy, maxEnergy], priority: null };
}
// 换侧加赛的指定开线格：格位与起始体力都按物理左右两侧给出，复位时回到同一配置。
export function customOpening(config) {
  return { positions: [config.leftCell, config.rightCell], energy: [config.leftEnergy, config.rightEnergy], priority: null };
}
