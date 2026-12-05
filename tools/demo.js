import assert from 'node:assert/strict';
import { createMatch } from '../domain/initial.js';
import { advance } from '../domain/advance.js';
import { legalActions } from '../domain/legal-actions.js';
import { opponentAction } from '../domain/opponent.js';
import { replay } from '../domain/replay.js';
import { readRecord, record, recordChain } from '../domain/record.js';
import { methodFromEvent, normalizeChains, evaluateProgress, compareBeatSequences } from '../domain/chain.js';
import { createChainMatch, advanceChain, replayChain } from '../domain/chain-match.js';
const match = createMatch('sprint');
const close = advance(match,'close','close').next;
const defended = advance(close,'cover','touch');
const finish = state => { while (state.outcome === 'live') state = advance(state,'ready','ready').next; return state; };
const checks = {
  spacing() { assert.deepEqual(close.positions,[3,5]); return close.positions; },
  defense() { assert.equal(defended.event.reason,'cover'); assert.equal(defended.next.priority,0); return defended.event; },
  double() { const r = advance(close,'touch','touch'); assert.equal(r.event.reason,'double'); assert.deepEqual(r.next.score,[0,0]); return r.event; },
  rightOfWay() { const r = advance(defended.next,'touch','touch'); assert.equal(r.event.point,0); assert.deepEqual(r.next.positions, match.positions); return r.next.score; },
  edge() { const state = { ...match, positions:[0,6] }; const r = advance(state,'slip','ready'); assert.equal(r.event.reason,'exit'); assert.deepEqual(r.next.score,[0,1]); return r.event; },
  stamina() { const state = { ...match, energy:[0,6] }; assert(!legalActions(state,0).includes('drive')); const r = advance(state,'ready','slip'); assert.equal(r.next.energy[0],2); return r.next.energy; },
  clock() { const final = finish(match); assert.equal(final.outcome,'draw'); assert.equal(final.tick,14); return final.outcome; },
  rival() { const id = opponentAction(close); assert(legalActions(close,1).includes(id)); return id; },
  rewind() { const commands=[['close','close'],['touch','touch']]; const r = readRecord(record('sprint',commands)); assert.equal(r.frames.length,3); assert.deepEqual(r.frames,replay('sprint',commands)); return r.frames.at(-1).event; },
  rejected() { assert.throws(() => readRecord(record('sprint',[['bad','ready']]))); assert.throws(() => advance(finish(match),'ready','ready')); return '非法录像和终局操作均拒绝'; },
  chainTaxonomy() {
    assert.equal(methodFromEvent({ reason: 'touch', point: 0, selected: ['touch', 'ready'] }, 0), 'probe');
    assert.equal(methodFromEvent({ reason: 'touch', point: 0, selected: ['drive', 'ready'] }, 0), 'drive');
    assert.equal(methodFromEvent({ reason: 'priority', point: 1, selected: ['touch', 'touch'] }, 1), 'priority');
    assert.equal(methodFromEvent({ reason: 'exit', point: 0, selected: ['ready', 'slip'] }, 0), 'exit');
    assert.equal(methodFromEvent({ reason: 'double', point: null }, 0), null);
    assert.throws(() => normalizeChains([[{ methods: ['probe'] }], [{ methods: ['probe'] }, { methods: ['drive'] }]]), /二至四段/);
    return '探点单灯/突进单灯/先机赢双灯/对手单侧出界 四方式归类与配置校验通过';
  },
  chainPrefix() {
    const chain = normalizeChains([
      [{ methods: ['probe', 'drive'] }, { methods: ['probe'], maxGap: 2 }],
      [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 2 }],
    ])[0];
    const skipped = evaluateProgress(chain, [
      { beat: 5, method: 'probe' }, { beat: 6, method: 'drive' }, { beat: 7, method: 'probe' },
    ], 0, 7);
    assert.equal(skipped.complete, true);
    assert.deepEqual(skipped.path.map(a => a.beat), [6, 7]);
    const expired = evaluateProgress(chain, [{ beat: 5, method: 'probe' }], 0, 7);
    assert.equal(expired.connected, 0);
    const cut = evaluateProgress(chain, [{ beat: 5, method: 'probe' }, { beat: 7, method: 'drive' }], 6, 7);
    assert.equal(cut.connected, 1);
    assert.equal(compareBeatSequences([5, 14], [5, 9, 14]), 1);
    return { skip: skipped.path.map(a => `${a.method}@${a.beat}`), expiredAtBeat7: expired.connected, cutConnected: cut.connected };
  },
  chainWin() {
    const chains = normalizeChains([
      [{ methods: ['drive'] }, { methods: ['priority'], maxGap: 3 }, { methods: ['priority', 'exit'], maxGap: 4 }],
      [{ methods: ['probe'] }, { methods: ['drive', 'priority'], maxGap: 5 }],
    ]);
    const commands = [
      ['close', 'close'], ['touch', 'ready'], ['ready', 'ready'], ['close', 'close'],
      ['drive', 'ready'], ['close', 'close'], ['cover', 'touch'], ['touch', 'touch'],
      ['ready', 'slip'], ['ready', 'slip'], ['ready', 'slip'],
    ];
    const frames = replayChain(chains, commands);
    const final = frames.at(-1).state;
    assert.equal(final.outcome, 'left');
    assert.deepEqual(final.winner.beats[0], [5, 8, 11]);
    assert.deepEqual(final.score, [1, 0]);
    assert.deepEqual(final.demoMethods[0], ['probe']);
    assert.deepEqual(frames[4].state.positions, [3, 5]);
    const recorded = readRecord(JSON.parse(JSON.stringify(recordChain(chains, commands))));
    assert.equal(recorded.frames.length, frames.length);
    assert.deepEqual(recorded.frames.at(-1).state.winner, final.winner);
    return final.winner;
  },
  chainClock() {
    const chains = normalizeChains([
      [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
      [{ methods: ['drive'] }, { methods: ['probe'], maxGap: 5 }],
    ]);
    const draw = replayChain(chains, Array.from({ length: 14 }, () => ['ready', 'ready'])).at(-1).state;
    assert.equal(draw.outcome, 'draw');
    assert.equal(draw.tick, 14);
    assert.throws(() => advanceChain(draw, 'ready', 'ready'), /终场/);
    const lastBeat = replayChain(normalizeChains([
      [{ methods: ['drive'] }, { methods: ['exit'], maxGap: 10 }],
      [{ methods: ['probe'] }, { methods: ['drive'], maxGap: 5 }],
    ]), [
      ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'], ['ready', 'ready'],
      ['drive', 'ready'],
      ...Array.from({ length: 6 }, () => ['ready', 'ready']),
      ['ready', 'slip'], ['ready', 'slip'], ['ready', 'slip'],
    ]).at(-1).state;
    assert.equal(lastBeat.outcome, 'left');
    assert.equal(lastBeat.winner.beat, 14);
    const classic = readRecord(record('sprint', [['close', 'close'], ['touch', 'touch']]));
    assert.equal(classic.frames.at(-1).event.reason, 'double');
    return { draw: draw.outcome, lastBeatWin: lastBeat.winner.beat, classicRecording: classic.frames.length };
  },
};
const requested = process.argv[2];
if (requested && !Object.hasOwn(checks,requested)) throw new Error('没有该演示');
for (const [id, check] of Object.entries(checks)) if (!requested || requested === id) console.log(id, JSON.stringify(check()));
