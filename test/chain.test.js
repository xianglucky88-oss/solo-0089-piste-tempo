import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  METHOD_IDS,
  compareBeatSequences,
  DEFAULT_CHAINS,
  evaluateProgress,
  methodFromEvent,
  normalizeChain,
  normalizeChains,
  selectChainWinner,
} from '../domain/chain.js';
import { createChainMatch, advanceChain, replayChain } from '../domain/chain-match.js';
import { readRecord, recordChain } from '../domain/record.js';
import { createMatch } from '../domain/initial.js';
import { advance } from '../domain/advance.js';

const chain = segments => normalizeChain(segments);
const runScript = (chains, commands) => {
  let state = createChainMatch({ chains });
  const frames = [{ state, event: null }];
  for (const [left, right] of commands) {
    const result = advanceChain(state, left, right);
    state = result.next;
    frames.push({ state, event: result.event });
  }
  return { state, frames };
};

test('四种得分方式按实际裁决归类', () => {
  assert.equal(methodFromEvent({ reason: 'touch', point: 0, selected: ['touch', 'ready'] }, 0), 'probe');
  assert.equal(methodFromEvent({ reason: 'touch', point: 0, selected: ['drive', 'ready'] }, 0), 'drive');
  assert.equal(methodFromEvent({ reason: 'touch', point: 1, selected: ['ready', 'touch'] }, 1), 'probe');
  assert.equal(methodFromEvent({ reason: 'priority', point: 1, selected: ['touch', 'touch'] }, 1), 'priority');
  assert.equal(methodFromEvent({ reason: 'exit', point: 0, selected: ['ready', 'slip'] }, 0), 'exit');
  assert.equal(methodFromEvent({ reason: 'double', point: null, selected: ['touch', 'touch'] }, 0), null);
  assert.equal(methodFromEvent({ reason: 'mutualExit', point: null }, 0), null);
  assert.equal(methodFromEvent({ reason: 'touch', point: 1, selected: ['touch', 'ready'] }, 0), null);
  assert.deepEqual(METHOD_IDS, ['probe', 'drive', 'priority', 'exit']);
});

test('连段配置必须为二至四段且每段方式合法', () => {
  assert.doesNotThrow(() => normalizeChains([DEFAULT_CHAINS[0], DEFAULT_CHAINS[1]]));
  assert.throws(() => chain([{ methods: ['probe'] }]), /二至四段/);
  assert.throws(() => chain([{ methods: ['probe'] }, { methods: ['drive'] }, { methods: ['exit'] }, { methods: ['priority'] }, { methods: ['probe'] }]), /二至四段/);
  assert.throws(() => chain([{ methods: [] }, { methods: ['probe'] }]), /至少允许/);
  assert.throws(() => chain([{ methods: ['lance'] }, { methods: ['probe'] }]), /未知得分方式/);
  assert.throws(() => chain([{ methods: ['probe'] }, { methods: ['drive'], maxGap: 0 }]), /相隔拍数/);
  assert.throws(() => chain([{ methods: ['probe'] }, { methods: ['drive'], maxGap: 1.5 }]), /相隔拍数/);
  // 第一段的相隔上限无意义，规范化时忽略
  assert.equal(chain([{ methods: ['probe'], maxGap: 9 }, { methods: ['drive'] }]).segments[0].maxGap, null);
  assert.equal(chain([{ methods: ['probe'] }, { methods: ['drive'], maxGap: 2 }]).segments[1].maxGap, 2);
});

test('同拍多条按逐段拍号比较，第一个不同段拍号早者优先', () => {
  assert.equal(compareBeatSequences([3, 10], [5, 7]), -1);
  assert.equal(compareBeatSequences([5, 14], [5, 9, 14]), 1);
  assert.equal(compareBeatSequences([5, 8, 11], [5, 8, 11]), 0);
  const winner = selectChainWinner([
    { complete: true, path: [{ beat: 3 }, { beat: 14 }] },
    { complete: true, path: [{ beat: 5 }, { beat: 9 }, { beat: 14 }] },
  ], 14);
  assert.equal(winner.side, 0);
  assert.equal(winner.tie, true);
  assert.equal(winner.comparison, -1);
});

test('进度枚举支持跳过成绩、异拍顺序与方式不重复', () => {
  const c = chain([{ methods: ['probe', 'drive'] }, { methods: ['probe'], maxGap: 2 }]);
  const result = evaluateProgress(c, [
    { beat: 5, method: 'probe' },
    { beat: 6, method: 'drive' },
    { beat: 7, method: 'probe' },
  ], 0, 7);
  assert.equal(result.complete, true);
  assert.deepEqual(result.path.map(a => [a.segment, a.beat, a.method]), [
    [0, 6, 'drive'], [1, 7, 'probe'],
  ]);
});

test('完成的连段不能重复使用同一种方式', () => {
  const c = chain([{ methods: ['probe'] }, { methods: ['probe'], maxGap: 5 }]);
  const result = evaluateProgress(c, [
    { beat: 5, method: 'probe' },
    { beat: 7, method: 'probe' },
  ], 0, 7);
  assert.equal(result.complete, false);
  assert.equal(result.connected, 1);
  assert.deepEqual(result.path.map(a => a.beat), [5]);
});

test('相隔拍数按实拍差计算且空拍占拍，窗口过期即回退', () => {
  const c = chain([{ methods: ['probe'] }, { methods: ['drive'], maxGap: 2 }]);
  assert.equal(evaluateProgress(c, [{ beat: 5, method: 'probe' }], 0, 5).connected, 1);
  assert.equal(evaluateProgress(c, [{ beat: 5, method: 'probe' }], 0, 6).connected, 1);
  // 最晚可在第 7 拍接第二段；第 7 拍结算后仍无合格成绩，第 7 帧即回退
  assert.equal(evaluateProgress(c, [{ beat: 5, method: 'probe' }], 0, 7).connected, 0);
  // 第 7 拍恰好出现合格的第二段则成立（拍差 2）
  const extended = evaluateProgress(c, [
    { beat: 5, method: 'probe' },
    { beat: 7, method: 'drive' },
  ], 0, 7);
  assert.equal(extended.complete, true);
  assert.deepEqual(extended.path.map(a => a.beat), [5, 7]);
  // 第 8 拍才出现则超过上限；旧前缀窗口已过期，按规则回退到 0 段
  const late = evaluateProgress(c, [
    { beat: 5, method: 'probe' },
    { beat: 8, method: 'drive' },
  ], 8, 8);
  assert.equal(late.complete, false);
  assert.equal(late.connected, 0);
  assert.deepEqual(late.path, []);
  // 历史候选仍完整保留，可供读回与其他路径重建
  assert.equal(late.candidates.length, 2);
});

test('对手切断后不能再用切断拍以前的成绩重建前缀', () => {
  const c = chain([{ methods: ['probe', 'drive'] }, { methods: ['drive'], maxGap: 3 }]);
  const result = evaluateProgress(c, [
    { beat: 5, method: 'probe' },
    { beat: 7, method: 'drive' },
  ], 6, 7);
  // 第 5 拍的探点在切断线以前被剔除；第 7 拍突进可作第一段，但与第二段所需突进重复
  assert.equal(result.connected, 1);
  assert.deepEqual(result.path.map(a => [a.segment, a.beat, a.method]), [[0, 7, 'drive']]);
  const fullyCut = evaluateProgress(
    chain([{ methods: ['probe'] }, { methods: ['drive'], maxGap: 3 }]),
    [{ beat: 5, method: 'probe' }], 6, 6,
  );
  assert.equal(fullyCut.connected, 0);
  assert.deepEqual(fullyCut.path, []);
});

const GOLDEN_CHAINS = normalizeChains([
  [
    { methods: ['drive'] },
    { methods: ['priority'], maxGap: 3 },
    { methods: ['priority', 'exit'], maxGap: 4 },
  ],
  [
    { methods: ['probe'] },
    { methods: ['drive', 'priority'], maxGap: 5 },
  ],
]);
const GOLDEN_SCRIPT = [
  ['close', 'close'], // 1 示范：逼近到 [3,5]
  ['touch', 'ready'], // 2 示范：你方探点单灯得分 -> 示范分 1:0，probe 被禁用
  ['ready', 'ready'], // 3 示范
  ['close', 'close'], // 4 示范结束：站位 [3,5]、体力 [5,5]
  ['drive', 'ready'], // 5 正赛：突进单灯 drive@5，有效成绩并复位
  ['close', 'close'], // 6
  ['cover', 'touch'], // 7 封线挡点，先机归你
  ['touch', 'touch'], // 8 先机赢双灯 priority@8（距前段 3 拍），复位
  ['ready', 'slip'], // 9 对手后撤到 [2,7]
  ['ready', 'slip'], // 10 [2,8]
  ['ready', 'slip'], // 11 对手单侧出界 exit@11（距前段 3 拍），整条完成
];

test('端到端：示范四拍、禁用方式、有效成绩复位与 11 拍获胜', () => {
  const { state, frames } = runScript(GOLDEN_CHAINS, GOLDEN_SCRIPT);
  assert.equal(state.tick, 11);
  assert.equal(state.phase, 'main');
  assert.equal(state.outcome, 'left');
  assert.deepEqual(state.score, [1, 0]); // 正赛不再记示范分
  assert.deepEqual(state.demoMethods, [['probe'], []]);
  assert.deepEqual(state.winner.beats, [[5, 8, 11], null]);
  assert.equal(state.winner.side, 0);
  assert.equal(state.winner.beat, 11);
  // 获胜帧站位已按得分复位到开线位置
  assert.deepEqual(state.positions, [2, 6]);
  assert.deepEqual(state.energy, [6, 6]);
  // 第 4 拍结束时确实从示范末局面接续（第 5 拍前状态为 [3,5]/[5,5]）
  const beforeMain = frames[4].state;
  assert.equal(beforeMain.phase, 'main');
  assert.deepEqual(beforeMain.positions, [3, 5]);
  assert.deepEqual(beforeMain.energy, [5, 5]);
  assert.equal(frames[5].event.chain.valid[0], true);
  assert.equal(frames[6].state.progress[0].connected, 1);
  assert.equal(frames[8].state.progress[0].connected, 2);
  // 录像读回逐拍还原且与实时帧一致
  const record = recordChain(GOLDEN_CHAINS, GOLDEN_SCRIPT);
  const loaded = readRecord(JSON.parse(JSON.stringify(record)));
  assert.equal(loaded.version, 2);
  assert.equal(loaded.frames.length, frames.length);
  const liveTrace = frames.map(f => [f.state.tick, f.state.outcome, f.state.score, f.state.positions, f.state.progress[0].path]);
  const replayTrace = loaded.frames.map(f => [f.state.tick, f.state.outcome, f.state.score, f.state.positions, f.state.progress[0].path]);
  assert.deepEqual(replayTrace, liveTrace);
  assert.deepEqual(loaded.frames.at(-1).state.winner, state.winner);
});

test('示范分达到原赛胜分也必须打满四拍，且示范中得分方式正赛禁用', () => {
  const chains = normalizeChains([
    [{ methods: ['drive'] }, { methods: ['probe'], maxGap: 5 }],
    [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
  ]);
  // 连续四拍突进单灯，第 3 拍后示范分已达原短道胜分 3
  const { state, frames } = runScript(chains, [
    ['drive', 'ready'], ['drive', 'ready'], ['drive', 'ready'], ['drive', 'ready'],
  ]);
  assert.equal(state.tick, 4);
  assert.equal(state.phase, 'main');
  assert.equal(state.outcome, 'live'); // 示范不因胜分提前结束
  assert.deepEqual(state.score, [4, 0]);
  assert.deepEqual(state.demoMethods[0], ['drive']);
  // 第 5 拍再出突进：方式在示范分中出现过，不构成有效成绩，按未得分续拍
  const fifth = advanceChain(state, 'drive', 'ready');
  assert.equal(fifth.event.chain.valid[0], false);
  assert.equal(fifth.next.progress[0].candidates.length, 0);
  assert.deepEqual(fifth.next.positions, [4, 6]); // 突进位移实际结算（未复位）
  assert.notDeepEqual(fifth.next.energy, [6, 6]);
});

test('非有效单灯/先机判分按实际局面续拍，端线仍复位', () => {
  const chains = normalizeChains([
    [{ methods: ['drive'] }, { methods: ['priority'], maxGap: 3 }, { methods: ['exit'], maxGap: 4 }],
    [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
  ]);
  const { state, frames } = runScript(chains, [
    ['close', 'close'], ['touch', 'ready'], ['ready', 'ready'], ['close', 'close'],
    ['touch', 'ready'], // 第 5 拍：probe 已在示范出现且第一段只收 drive -> 非有效单灯
  ]);
  assert.equal(state.tick, 5);
  assert.equal(state.outcome, 'live');
  assert.equal(frames.at(-1).event.reason, 'touch');
  assert.equal(frames.at(-1).event.chain.valid[0], false);
  assert.deepEqual(state.positions, [3, 5]); // 探点无位移，保持实际站位
  assert.deepEqual(state.energy, [4, 6]); // 你耗 1；对手蓄势恢复到上限
  assert.equal(state.priority, null);
  assert.deepEqual(state.score, [1, 0]); // 示范分冻结
  // 端线裁决无论是否有效都复位
  const edgeChains = normalizeChains([
    [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
    [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
  ]);
  const edge = runScript(edgeChains, [
    ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'],
    ['ready', 'slip'], ['ready', 'slip'], ['ready', 'slip'], // 第 7 拍对手出界
  ]);
  assert.equal(edge.frames.at(-1).event.reason, 'exit');
  assert.deepEqual(edge.state.positions, [2, 6]); // 端线照常复位
});

test('十四拍无人完成算和局，终场后拒绝出招', () => {
  const chains = normalizeChains([
    [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
    [{ methods: ['drive'] }, { methods: ['probe'], maxGap: 5 }],
  ]);
  const { state } = runScript(chains, Array.from({ length: 14 }, () => ['ready', 'ready']));
  assert.equal(state.tick, 14);
  assert.equal(state.outcome, 'draw');
  assert.equal(state.winner, null);
  assert.throws(() => advanceChain(state, 'ready', 'ready'), /终场/);
});

test('末拍完成整条也算胜', () => {
  const chains = normalizeChains([
    [{ methods: ['drive'] }, { methods: ['exit'], maxGap: 10 }],
    [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
  ]);
  const script = [
    ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'],
    ['drive', 'ready'], // 5 第一段 drive@5（复位）
    ...Array.from({ length: 6 }, () => ['ready', 'ready']), // 6-11 空拍
    ['ready', 'slip'], ['ready', 'slip'], ['ready', 'slip'], // 12-14 对手三撤，14 出界
  ];
  assert.equal(script.length, 14);
  const { state } = runScript(chains, script);
  assert.equal(state.outcome, 'left');
  assert.equal(state.winner.beat, 14);
  assert.deepEqual(state.winner.beats[0], [5, 14]);
});

test('对手有效成绩切断己方旧前缀并回退', () => {
  const chains = normalizeChains([
    [{ methods: ['probe', 'drive'] }, { methods: ['drive', 'priority'], maxGap: 6 }],
    [{ methods: ['probe'] }, { methods: ['drive', 'priority'], maxGap: 6 }],
  ]);
  const { state } = runScript(chains, [
    ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'],
    ['drive', 'ready'], // 5 你方 drive@5 接第一段
    ['close', 'close'], // 6 拉近距离
    ['ready', 'touch'], // 7 对手探点单灯（对手有效成绩）-> 切断你方第 5 拍以前成绩
  ]);
  assert.deepEqual(state.cutBeat, [7, 5]);
  assert.equal(state.progress[0].connected, 0);
  assert.deepEqual(state.progress[0].path, []);
  assert.equal(state.progress[1].connected, 1);
  assert.deepEqual(state.progress[1].path.map(a => [a.segment, a.beat, a.method]), [[0, 7, 'probe']]);
});

test('连段录像拒绝非法配置与超长命令，原 v1 录像仍可用', () => {
  assert.throws(() => readRecord({ version: 2, mode: 'chain', chains: [[{ methods: ['probe'] }], [{ methods: ['probe'] }, { methods: ['drive'] }]], commands: [] }), /连段|无法读取/);
  assert.throws(() => readRecord({ version: 2, mode: 'chain', chains: DEFAULT_CHAINS, commands: Array(15).fill(['ready', 'ready']) }), /无法读取连段赛录像/);
  assert.throws(() => readRecord({ version: 9, commands: [] }), /无法读取剑线录像/);
  const classic = readRecord({ version: 1, preset: 'sprint', commands: [['close', 'close'], ['touch', 'touch']] });
  assert.equal(classic.version, 1);
  assert.equal(classic.frames.length, 3);
  // 重构后的原赛制裁决保持不变（先逼近到两格内再双探点）
  const match = createMatch('sprint');
  const closed = advance(match, 'close', 'close').next;
  const doubled = advance(closed, 'touch', 'touch');
  assert.equal(doubled.event.reason, 'double');
  assert.deepEqual(doubled.next.score, [0, 0]);
});

test('replayChain 与逐拍实时推进一致', () => {
  const commands = GOLDEN_SCRIPT;
  const frames = replayChain(GOLDEN_CHAINS, commands);
  assert.equal(frames.length, commands.length + 1);
  assert.equal(frames.at(-1).state.outcome, 'left');
  assert.deepEqual(
    frames.map(f => f.state.tick),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  );
});
