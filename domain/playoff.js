import { presets } from './presets.js';
import { maxEnergy } from './energy.js';
import { customOpening } from './reset-strip.js';

// 换侧加赛：两场各打 1–3 拍；格号采用界面上的 1 基编号（第 1 格 … 第 length 格），
// 领域状态 positions 仍使用 0 基下标，建场时换算。
export const PLAYOFF_BEATS_MIN = 1;
export const PLAYOFF_BEATS_MAX = 3;
export const ORIENTATION_PLAYER_LEFT = 'playerLeft';
export const ORIENTATION_PLAYER_RIGHT = 'playerRight';

export function normalizePlayoffConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('缺少换侧加赛设置');
  const preset = input.preset;
  const rules = presets[preset];
  if (!rules) throw new Error('没有这条赛道');
  const integerIn = (value, min, max, label) => {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${label}必须是 ${min}–${max} 之间的整数`);
    }
    return value;
  };
  const leftCell = integerIn(input.leftCell, 1, rules.length, '左开线格');
  const rightCell = integerIn(input.rightCell, 1, rules.length, '右开线格');
  if (leftCell >= rightCell) throw new Error('左开线格必须在右开线格左侧');
  const leftEnergy = integerIn(input.leftEnergy, 0, maxEnergy, '左格起始体力');
  const rightEnergy = integerIn(input.rightEnergy, 0, maxEnergy, '右格起始体力');
  const beats = integerIn(input.beats, PLAYOFF_BEATS_MIN, PLAYOFF_BEATS_MAX, '每场拍数');
  return Object.freeze({ preset, leftCell, rightCell, leftEnergy, rightEnergy, beats });
}

// 加赛场次规则：沿用赛道长度，拍数固定为配置值，不设目标分——两场都必须打满。
export function legRules(config) {
  const cfg = normalizePlayoffConfig(config);
  const base = presets[cfg.preset];
  return Object.freeze({ ...base, ticks: cfg.beats, target: Number.POSITIVE_INFINITY });
}

// 建立某一场的独立局面：拍数、体力、先机都在本场单独计算，正赛分不带入。
export function createLegState(config, orientation) {
  const cfg = normalizePlayoffConfig(config);
  if (orientation !== ORIENTATION_PLAYER_LEFT && orientation !== ORIENTATION_PLAYER_RIGHT) {
    throw new Error('加赛场次朝向无效');
  }
  const opening = customOpening({
    leftCell: cfg.leftCell - 1,
    rightCell: cfg.rightCell - 1,
    leftEnergy: cfg.leftEnergy,
    rightEnergy: cfg.rightEnergy,
  });
  return {
    preset: cfg.preset,
    rules: legRules(cfg),
    phase: 'playoff',
    leg: orientation === ORIENTATION_PLAYER_LEFT ? 1 : 2,
    orientation,
    tick: 0,
    score: [0, 0],
    ...opening,
    // 得分或双方越线复位时，回到指定格位与对应的起始体力。
    restart: { ...opening },
    outcome: 'live',
  };
}

// 玩家在该场占据的物理侧（0=赛道左端，1=赛道右端）。
export function playerSide(orientation) {
  return orientation === ORIENTATION_PLAYER_RIGHT ? 1 : 0;
}
export function computerSide(orientation) {
  return 1 - playerSide(orientation);
}

// 把按参与者给出的 [玩家步法, 电脑步法] 转成 advance 使用的物理左右顺序。
export function toPhysicalPair(orientation, playerAction, computerAction) {
  return playerSide(orientation) === 0 ? [playerAction, computerAction] : [computerAction, playerAction];
}

// 一场结束后按实际参赛者统计比分（分记给实际参赛者，而不是固定的左右侧）。
export function participantScores(state, orientation) {
  const ps = playerSide(orientation);
  return { player: state.score[ps], computer: state.score[1 - ps] };
}

// 把一次裁决的物理侧得分换算为“电脑得分 − 玩家得分”的净胜增量。
export function participantNet(event, orientation) {
  if (!event || event.point === null || event.point === undefined) return 0;
  return event.point === computerSide(orientation) ? 1 : -1;
}

// 两场总分判胜平负，仅在第二场结束后调用。
export function pairVerdict(legResults) {
  const totals = { player: 0, computer: 0 };
  for (const leg of legResults) {
    const scores = leg.scores ?? participantScores(leg.state, leg.orientation);
    totals.player += scores.player;
    totals.computer += scores.computer;
  }
  const outcome = totals.player === totals.computer
    ? 'draw'
    : totals.player > totals.computer ? 'player' : 'computer';
  return { ...totals, outcome };
}

export const pairOutcomeLabels = { draw: '整对打平', player: '你赢下整对', computer: '对手赢下整对' };
