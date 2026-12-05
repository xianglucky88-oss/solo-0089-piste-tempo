import { presets } from './presets.js';
import { opening } from './reset-strip.js';
import { addPoint } from './score.js';
import { adjudicate } from './exchange.js';
import {
  DEFAULT_CHAINS,
  DEMO_BEATS,
  chainAcceptsAny,
  evaluateProgress,
  methodFromEvent,
  normalizeChains,
  selectChainWinner,
} from './chain.js';

// 短道连段赛局面：在前四拍示范中完全沿用原赛裁决、示范分与复位；
// 第五拍起从示范结束时的站位、体力、先机接续，叠加连段进度层。
export function createChainMatch(config = {}) {
  const chains = normalizeChains(config.chains ?? DEFAULT_CHAINS);
  const preset = config.preset ?? 'sprint';
  if (!Object.hasOwn(presets, preset)) throw new Error('没有这条赛道');
  const rules = presets[preset];
  return {
    mode: 'chain',
    preset,
    rules,
    chainConfig: chains,
    tick: 0,
    phase: 'demo', // demo（前四拍）| main（第五拍起）
    score: [0, 0], // 示范分：仅前四拍累计，正赛冻结用于读回展示
    ...opening(rules), // positions / energy / priority
    demoMethods: [[], []], // 每侧在示范中实际得过分的方式（去重），正赛禁止再用于自己的连段
    cutBeat: [0, 0], // 每侧被对手有效成绩切断的拍号（取最近一次对手有效成绩）
    progress: chains.map(chain => evaluateProgress(chain, [], 0, 0)),
    outcome: 'live', // live | left | right | draw
    winner: null, // { side, beat, tie, paths, beats } 终场采用的拍号
  };
}

export function advanceChain(state, player, opponent) {
  if (state.mode !== 'chain') throw new Error('不是连段赛局面');
  if (state.outcome !== 'live') throw new Error('终场后不能再出招');
  const { event, continued, resetByRuling } = adjudicate(state, player, opponent);
  const beat = state.tick + 1;
  if (beat > state.rules.ticks) throw new Error('每局最多十四拍');

  // —— 前四拍：示范，照常裁决、计示范分、复位；即使示范分达到原赛胜分也继续打满四拍。 ——
  if (beat <= DEMO_BEATS) {
    const score = addPoint(state.score, event.point);
    const demoMethods = state.demoMethods.map(list => list.slice());
    let demoMethod = null;
    if (event.point !== null) {
      demoMethod = methodFromEvent(event, event.point);
      if (demoMethod && !demoMethods[event.point].includes(demoMethod)) {
        demoMethods[event.point].push(demoMethod);
      }
    }
    const next = {
      ...state,
      score,
      demoMethods,
      tick: beat,
      phase: beat === DEMO_BEATS ? 'main' : 'demo',
      ...(resetByRuling ? opening(state.rules) : continued),
      outcome: 'live',
      winner: null,
    };
    event.chain = { stage: 'demo', beat, pointSide: event.point, method: demoMethod };
    return { next, event };
  }

  // —— 正赛：归类实际裁决方式，判定是否构成该侧的有效成绩。 ——
  const ruledSide = event.point;
  const ruledMethod = ruledSide === null ? null : methodFromEvent(event, ruledSide);
  const valid = [false, false];
  if (ruledSide !== null && ruledMethod) {
    valid[ruledSide] = !state.demoMethods[ruledSide].includes(ruledMethod)
      && chainAcceptsAny(state.chainConfig[ruledSide], ruledMethod);
  }

  // 对手一旦拿到有效成绩，尚未完成的连段便不能再用该拍以前的成绩（切断下限取最近一次）。
  const cutBeat = state.cutBeat.slice();
  if (valid[0]) cutBeat[1] = Math.max(cutBeat[1], beat);
  if (valid[1]) cutBeat[0] = Math.max(cutBeat[0], beat);

  const progress = state.progress.map((previous, side) => {
    const candidates = previous.candidates.slice();
    if (valid[side]) candidates.push({ beat, method: ruledMethod });
    return evaluateProgress(state.chainConfig[side], candidates, cutBeat[side], beat);
  });

  // 复位规则：端线裁决（单侧/双侧出界）照常复位；有效成绩按得分复位；
  // 其余单灯或先机判分按未得分的实际位置、体力和先机续拍。
  const validScoreReset = ruledSide !== null && valid[ruledSide];
  const reset = Boolean(event.reset) || validScoreReset;
  const next = {
    ...state,
    tick: beat,
    phase: 'main',
    cutBeat,
    progress,
    score: state.score, // 正赛不再记示范分
    ...(reset ? opening(state.rules) : continued),
  };
  event.chain = { stage: 'main', beat, ruledSide, method: ruledMethod, valid };

  // —— 终局：先完成整条的一侧当拍获胜；同拍多条成立按逐段拍号比较。 ——
  const winner = selectChainWinner(progress, beat);
  if (winner) {
    next.winner = winner;
    next.outcome = winner.side === 0 ? 'left' : 'right';
  } else if (beat >= state.rules.ticks) {
    next.outcome = 'draw';
    next.winner = null;
  }
  return { next, event };
}

export function replayChain(chains, commands, preset = 'sprint') {
  const frames = [{ state: createChainMatch({ chains, preset }), event: null }];
  for (const [left, right] of commands) {
    const { next, event } = advanceChain(frames.at(-1).state, left, right);
    frames.push({ state: next, event });
  }
  return frames;
}
