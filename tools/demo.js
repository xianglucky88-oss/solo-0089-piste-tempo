import assert from 'node:assert/strict';
import { createMatch } from '../domain/initial.js';
import { advance } from '../domain/advance.js';
import { legalActions } from '../domain/legal-actions.js';
import { opponentAction } from '../domain/opponent.js';
import { replay } from '../domain/replay.js';
import { readRecord, record } from '../domain/record.js';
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
};
const requested = process.argv[2];
if (requested && !Object.hasOwn(checks,requested)) throw new Error('没有该演示');
for (const [id, check] of Object.entries(checks)) if (!requested || requested === id) console.log(id, JSON.stringify(check()));
