import assert from 'node:assert/strict';
import { createMatch } from '../domain/initial.js';
import { advance } from '../domain/advance.js';
import { legalActions } from '../domain/legal-actions.js';
import { opponentAction } from '../domain/opponent.js';
import { replay } from '../domain/replay.js';
import { readRecord, record } from '../domain/record.js';
import { loanStatus, refutation, repayable } from '../domain/loan.js';
const match = createMatch('sprint');
const close = advance(match,'close','close').next;
const defended = advance(close,'cover','touch');
const finish = state => { while (state.outcome === 'live') state = advance(state,'ready','ready').next; return state; };
const std = (over = {}) => {
  const base = createMatch('standard');
  return { ...base, ...over, loan: { ...base.loan, ...(over.loan ?? {}) } };
};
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
  loanReady() {
    const state = std({ energy:[2,0] });
    assert.equal(loanStatus(state,0),'ok');
    const borrowed = advance(state,'drive','ready');
    assert.deepEqual([borrowed.next.loan.debt, borrowed.next.loan.due, borrowed.next.energy[0]],[1,3,0]);
    assert.equal(borrowed.event.loan.borrowed,1);
    const repaid = advance(borrowed.next,'ready','close');
    assert.equal(repaid.next.loan.debt,0);
    assert.equal(repaid.next.energy[0],1);
    assert.equal(repaid.event.loan.repaid,1);
    return borrowed.event.loan;
  },
  loanRefused() {
    assert.equal(loanStatus(std({ energy:[0,6] }),0),'range');
    assert.equal(loanStatus(std({ energy:[3,6] }),0),'range');
    assert.equal(loanStatus(std({ energy:[2,0], loan:{ used:true } }),0),'used');
    const late = std({ tick:23, energy:[2,6] });
    assert.equal(loanStatus(late,0),'unguaranteed');
    assert.throws(() => advance(late,'drive','ready'), /无法保证/);
    assert.throws(() => advance(std({ energy:[6,2] }),'ready','drive'));
    assert.throws(() => advance({ ...createMatch('sprint'), energy:[2,6] },'drive','ready'));
    return '额度已用、缺口越界、无法保证还款分别拒绝';
  },
  loanExplorer() {
    const state = std({ positions:[3,5], energy:[1,6] });
    assert.equal(loanStatus(state,0),'unguaranteed');
    const first = refutation(state,'drive');
    assert(legalActions(state,1).includes(first.opponent));
    assert(!repayable(first.next));
    for (const my of legalActions(first.next,0)) assert(refutation(first.next,my),'每步尝试都应有合法对手应对能阻止还清');
    return `借支被 ${first.opponent} 阻止，之后每拍均有阻止应对`;
  },
  loanForfeit() {
    let state = advance(std({ energy:[2,0] }),'drive','ready').next;
    state = advance(state,'slip','ready').next;
    state = advance(state,'slip','ready').next;
    const overdue = advance(state,'slip','ready');
    assert.equal(overdue.next.outcome,'right');
    assert.equal(overdue.next.forfeit,0);
    const winning = std({ score:[4,0], positions:[3,12], energy:[2,6], loan:{ used:true, debt:1, due:3 } });
    const scored = advance(winning,'close','slip');
    assert.deepEqual(scored.next.score,[5,0]);
    assert.equal(scored.next.outcome,'right');
    assert.equal(scored.next.forfeit,0);
    return '期限已过或制胜分仍欠额均判负';
  },
  loanFinalTick() {
    const last = std({ tick:23, score:[2,2], energy:[1,0], loan:{ used:true, debt:1, due:25 } });
    const repaid = advance(last,'ready','ready');
    assert.equal(repaid.next.loan.debt,0);
    assert.equal(repaid.next.outcome,'draw');
    assert.equal(repaid.next.forfeit,undefined);
    const unpaid = advance(last,'slip','ready');
    assert.equal(unpaid.next.outcome,'right');
    assert.equal(unpaid.next.forfeit,0);
    return '最后一拍还款先入账，尚有欠额才判罚';
  },
  loanResetKeepsDebt() {
    const corner = std({ positions:[3,5], energy:[1,5], loan:{ used:true, debt:1, due:9 } });
    const lit = advance(corner,'ready','touch');
    assert.deepEqual(lit.next.score,[0,1]);
    assert.deepEqual(lit.next.positions,createMatch('standard').positions);
    assert.equal(lit.next.loan.debt,1);
    assert.equal(lit.next.energy[0],6);
    const edge = std({ positions:[3,12], energy:[1,6], loan:{ used:true, debt:1, due:9 } });
    const exit = advance(edge,'ready','slip');
    assert.equal(exit.next.loan.debt,0);
    assert.equal(exit.event.loan.repaid,1);
    return '得分复位照旧，欠额接着算；对手未亮灯的蓄势才还债';
  },
  loanReplay() {
    const commands = [['close','ready'],['touch','ready'],['touch','ready'],['touch','ready'],['drive','ready'],['ready','close']];
    const r = readRecord(record('standard',commands,0));
    assert.equal(r.frames[5].event.loan.borrowed,1);
    assert.equal(r.frames.at(-1).state.loan.debt,0);
    const mirror = [['ready','close'],['ready','touch'],['ready','touch'],['ready','touch'],['ready','drive'],['close','ready']];
    const seated = readRecord(record('standard',mirror,1));
    assert.equal(seated.frames[5].event.loan.side,1);
    assert.equal(seated.frames.at(-1).state.loan.debt,0);
    return '录像带借支席复原，双方借支与还债均可复盘';
  },
};
const requested = process.argv[2];
if (requested && !Object.hasOwn(checks,requested)) throw new Error('没有该演示');
for (const [id, check] of Object.entries(checks)) if (!requested || requested === id) console.log(id, JSON.stringify(check()));
