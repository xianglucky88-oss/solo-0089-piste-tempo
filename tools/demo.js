import assert from 'node:assert/strict';
import { createMatch } from '../domain/initial.js';
import { advance } from '../domain/advance.js';
import { legalActions } from '../domain/legal-actions.js';
import { opponentAction } from '../domain/opponent.js';
import { replay } from '../domain/replay.js';
import { readRecord, record, playoffRecord } from '../domain/record.js';
import {
  normalizePlayoffConfig, createLegState, participantScores, pairVerdict,
  ORIENTATION_PLAYER_LEFT, ORIENTATION_PLAYER_RIGHT,
} from '../domain/playoff.js';
import { chooseRobustAction, guaranteedNetFor } from '../domain/playoff-ai.js';
import { createCampaign, submitPlayerAction, campaignToRecord } from '../domain/campaign.js';

const match = createMatch('sprint');
const close = advance(match,'close','close').next;
const defended = advance(close,'cover','touch');
const finish = state => { while (state.outcome === 'live') state = advance(state,'ready','ready').next; return state; };

// 对原电脑策略能把九格短道正赛打成 2:2 平局的玩家步法脚本（由领域规则搜索得到）。
const DRAW_SCRIPT = [
  ['ready','drive'], ['ready','drive'], ['slip','drive'], ['ready','close'],
  ['slip','touch'], ['ready','ready'], ['close','drive'], ['ready','ready'],
  ['ready','close'], ['cover','touch'], ['ready','ready'], ['touch','touch'],
  ['slip','drive'], ['touch','close'],
];
const ACCEPT_CONFIG = { preset: 'sprint', leftCell: 5, rightCell: 8, leftEnergy: 3, rightEnergy: 4, beats: 2 };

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

  // 验收：九格短道平局后，左开线格五、右开线格八，起始体力三/四，两场各两拍。
  playoff() {
    const cfg = normalizePlayoffConfig(ACCEPT_CONFIG);
    assert.deepEqual([cfg.leftCell, cfg.rightCell, cfg.leftEnergy, cfg.rightEnergy, cfg.beats], [5, 8, 3, 4, 2]);

    // 第一场玩家站左：拍1 玩家蓄势、电脑突进 → 电脑（物理右侧）得一分。
    const leg1 = createLegState(cfg, ORIENTATION_PLAYER_LEFT);
    const l1a = advance(leg1, 'ready', 'drive');
    assert.equal(l1a.event.reason, 'touch');
    assert.equal(l1a.event.point, 1);
    assert.deepEqual(l1a.next.score, [0, 1]);
    // 得分复位也用这份设置：回到指定格位与对应起始体力。
    assert.deepEqual(l1a.next.positions, [4, 7]);
    assert.deepEqual(l1a.next.energy, [3, 4]);
    // 拍2 双方蓄势，第一场打满，电脑带一分进入第二场。
    const l1b = advance(l1a.next, 'ready', 'ready');
    assert.equal(l1b.event.reason, 'empty');
    assert.equal(l1b.next.tick, 2);
    assert.deepEqual(participantScores(l1b.next, ORIENTATION_PLAYER_LEFT), { player: 0, computer: 1 });

    // 第二场玩家站右：首拍记录左侧蓄势（电脑）、右侧逼近（玩家）。
    const leg2 = createLegState(cfg, ORIENTATION_PLAYER_RIGHT);
    const l2a = advance(leg2, 'ready', 'close');
    assert.deepEqual(l2a.next.positions, [4, 6]);
    assert.equal(l2a.next.priority, 1); // 玩家带着右侧先机进入末拍

    // 此时自动对手（电脑在左）的稳健选择必须是封线。
    const choice = chooseRobustAction(l2a.next, ORIENTATION_PLAYER_RIGHT);
    assert.equal(choice, 'cover');
    assert.equal(guaranteedNetFor(l2a.next, 'cover', ORIENTATION_PLAYER_RIGHT), 0);
    for (const id of ['ready', 'close', 'slip', 'touch', 'drive']) {
      assert.ok(guaranteedNetFor(l2a.next, id, ORIENTATION_PLAYER_RIGHT) <= -1, `${id} 应有被反制丢分风险`);
    }

    // 用回放改试末拍：左侧、右侧都探点 → 双灯按拍前先机（右侧=玩家）判玩家得分。
    const l2b = advance(l2a.next, 'touch', 'touch');
    assert.equal(l2b.event.reason, 'priority');
    assert.equal(l2b.event.point, 1);
    assert.deepEqual(participantScores(l2b.next, ORIENTATION_PLAYER_RIGHT), { player: 1, computer: 0 });

    // 仅在第二场结束后按两场总分判：1:1 整对打平。
    const pair = pairVerdict([
      { orientation: ORIENTATION_PLAYER_LEFT, state: l1b.next },
      { orientation: ORIENTATION_PLAYER_RIGHT, state: l2b.next },
    ]);
    assert.deepEqual(pair, { player: 1, computer: 1, outcome: 'draw' });

    // 加赛录像从正赛开头按实际步法回放至结束，逐帧带左右动作与参与者比分。
    const rec = playoffRecord('sprint', Array.from({ length: 14 }, () => ['ready', 'ready']), cfg, [
      { orientation: ORIENTATION_PLAYER_LEFT, commands: [['ready', 'drive'], ['ready', 'ready']] },
      { orientation: ORIENTATION_PLAYER_RIGHT, commands: [['ready', 'close'], ['touch', 'touch']] },
    ]);
    const loaded = readRecord(rec);
    assert.equal(loaded.frames.length, 21);
    assert.equal(loaded.pair.outcome, 'draw');
    const last = loaded.frames.at(-1);
    assert.deepEqual(last.event.selected, ['touch', 'touch']); // 物理左右动作
    assert.equal(last.orientation, ORIENTATION_PLAYER_RIGHT);
    assert.deepEqual(last.totals, { player: 1, computer: 1 }); // 玩家/电脑累计得分

    // 拒绝错位的换场、超出场长的格位、体力越界与拍数不符。
    const swapped = structuredClone(rec); swapped.playoff.legs[1].orientation = ORIENTATION_PLAYER_LEFT;
    assert.throws(() => readRecord(swapped), /错位/);
    const reversedOrder = structuredClone(rec); reversedOrder.playoff.legs = [rec.playoff.legs[1], rec.playoff.legs[0]];
    assert.throws(() => readRecord(reversedOrder), /错位/);
    const outOfPiste = structuredClone(rec); outOfPiste.playoff.config.rightCell = 10;
    assert.throws(() => readRecord(outOfPiste));
    const badEnergy = structuredClone(rec); badEnergy.playoff.config.leftEnergy = 7;
    assert.throws(() => readRecord(badEnergy));
    const badBeats = structuredClone(rec); badBeats.playoff.legs[0].commands.pop();
    assert.throws(() => readRecord(badBeats));
    // 正赛分出胜负却携带加赛 → 同样拒绝错位换场。
    const decisive = createMatch('sprint');
    const decisiveCommands = [];
    for (let i = 0; i < 3; i += 1) { const r = advance(decisive, 'drive', 'ready'); decisiveCommands.push(['drive', 'ready']); Object.assign(decisive, r.next); }
    assert.equal(decisive.outcome, 'left');
    assert.throws(() => readRecord(playoffRecord('sprint', decisiveCommands, cfg, rec.playoff.legs)), /未打平/);
    // 普通 v1 录像照常读取。
    assert.equal(readRecord(record('sprint', [['close', 'close']])).frames.length, 2);

    return { leg1: '电脑 1:0', leg2: '玩家 1:0', pair: `${pair.player}:${pair.computer} ${pair.outcome}`, aiFinal: choice, frames: loaded.frames.length };
  },

  // 第二场稳健 AI 的合法性与原顺序持平规则。
  playoffAi() {
    const cfg = normalizePlayoffConfig(ACCEPT_CONFIG);
    const state = advance(createLegState(cfg, ORIENTATION_PLAYER_RIGHT), 'ready', 'close').next;
    const id = chooseRobustAction(state, ORIENTATION_PLAYER_RIGHT);
    assert(legalActions(state, 0).includes(id));
    // 体力为 0 时只能出耗 0 步法，AI 不得选突进等非法步。
    const zero = { ...state, energy: [0, state.energy[1]] };
    assert.equal(chooseRobustAction(zero, ORIENTATION_PLAYER_RIGHT), 'ready');
    return { finalBeat: id };
  },

  // 真实界面路径：完整 campaign 走完一条平局正赛 → 自动进入两场加赛 → 导出 v2 且可回放。
  campaignFlow() {
    const campaign = createCampaign('sprint', { enabled: true, ...ACCEPT_CONFIG });
    for (const [playerAction] of DRAW_SCRIPT) submitPlayerAction(campaign, playerAction);
    assert.equal(campaign.phase, 'playoff1'); // 正赛 2:2 平，启用设置 → 加赛第一场
    assert.equal(campaign.frames[DRAW_SCRIPT.length].state.outcome, 'draw');
    // 第一场玩家在左，按验收脚本出 ready/ready（电脑走原策略，记录以实际动作为准）。
    submitPlayerAction(campaign, 'ready');
    submitPlayerAction(campaign, 'ready');
    assert.equal(campaign.phase, 'playoff2');
    assert.equal(campaign.frames.at(-1).orientation, ORIENTATION_PLAYER_RIGHT);
    // 第二场玩家在右；电脑每拍由稳健策略产生且位于物理左。
    submitPlayerAction(campaign, 'close');
    const leg2Beat1 = campaign.playoff.legs[1].commands.at(-1);
    assert.equal(leg2Beat1[1], 'close'); // 物理右 = 玩家
    const leg2PreBeat = campaign.frames.at(-2).state; // 本拍前的第二场局面
    assert(legalActions(leg2PreBeat, 0).includes(leg2Beat1[0])); // 电脑动作合法
    submitPlayerAction(campaign, 'touch');
    assert.equal(campaign.phase, 'finished');
    assert.ok(campaign.playoff.pair);
    const exported = campaignToRecord(campaign);
    assert.equal(exported.version, 2);
    const loaded = readRecord(exported);
    assert.equal(loaded.frames.length, campaign.frames.length);
    assert.equal(loaded.pair.outcome, campaign.playoff.pair.outcome);
    // 时间线中每个加赛帧都能标明阶段与朝向。
    assert.ok(loaded.frames.filter(f => f.phase === 'playoff1').length === 3);
    assert.ok(loaded.frames.filter(f => f.phase === 'playoff2').length === 3);
    return { regulation: '2:2 draw', pair: campaign.playoff.pair, replayFrames: loaded.frames.length };
  },

  // 未启用加赛时，即便正赛打平也不产生加赛段，录像仍是普通 v1。
  noPlayoff() {
    const campaign = createCampaign('sprint', { enabled: false });
    for (const [playerAction] of DRAW_SCRIPT) submitPlayerAction(campaign, playerAction);
    assert.equal(campaign.phase, 'finished');
    assert.equal(campaign.frames.at(-1).state.outcome, 'draw');
    assert.equal(campaign.playoff, null);
    assert.equal(campaignToRecord(campaign).version, 1);
    return campaign.frames.at(-1).state.outcome;
  },
};

const requested = process.argv[2];
if (requested && !Object.hasOwn(checks, requested)) throw new Error('没有该演示');
for (const [id, check] of Object.entries(checks)) if (!requested || requested === id) console.log(id, JSON.stringify(check()));
