import { createMatch } from './initial.js';
import { advance } from './advance.js';
import { opponentAction } from './opponent.js';
import { chooseRobustAction } from './playoff-ai.js';
import {
  normalizePlayoffConfig,
  createLegState,
  toPhysicalPair,
  participantScores,
  pairVerdict,
  ORIENTATION_PLAYER_LEFT,
  ORIENTATION_PLAYER_RIGHT,
} from './playoff.js';
import { playoffRecord } from './record.js';

// 一次完整对局的现场会话：正赛（玩家恒在物理左）→ 若正赛打平且启用设置，
// 依次进行换侧加赛第一场（玩家左，原电脑策略）与第二场（玩家右，稳健 minimax）。
// frames 是从正赛开头到当前的统一时间线，每帧带 phase/orientation，供界面与回放使用。

function regulationFrame(state, event) {
  return { phase: 'regulation', leg: 0, orientation: ORIENTATION_PLAYER_LEFT, openingCells: null, state, event };
}
function legFrame(cfg, leg, state, event, totals) {
  return {
    phase: `playoff${leg.index}`,
    leg: leg.index,
    orientation: leg.orientation,
    openingCells: [cfg.leftCell - 1, cfg.rightCell - 1],
    state,
    event,
    ...(totals ? { totals } : {}),
  };
}

export function createCampaign(preset, settings = {}) {
  const enabled = Boolean(settings.enabled);
  const config = enabled ? normalizePlayoffConfig({ preset, ...settings }) : null;
  const initial = createMatch(preset);
  return {
    kind: 'live',
    preset,
    config,
    phase: 'regulation', // regulation | playoff1 | playoff2 | finished
    regulationCommands: [],
    frames: [regulationFrame(initial, null)],
    playoff: null,
  };
}

// 直接从加赛第一场开始的会话（验收/演示用；界面始终从正赛进入）。
export function createPlayoffCampaign(config) {
  const cfg = normalizePlayoffConfig(config);
  const leg1State = createLegState(cfg, ORIENTATION_PLAYER_LEFT);
  const campaign = {
    kind: 'live',
    preset: cfg.preset,
    config: cfg,
    phase: 'playoff1',
    regulationCommands: [],
    frames: [],
    playoff: {
      config: cfg,
      legs: [
        { index: 1, orientation: ORIENTATION_PLAYER_LEFT, state: leg1State, commands: [] },
        { index: 2, orientation: ORIENTATION_PLAYER_RIGHT, state: null, commands: [] },
      ],
      pair: null,
    },
  };
  campaign.frames.push(legFrame(cfg, campaign.playoff.legs[0], leg1State, null));
  return campaign;
}

function beginPlayoff(campaign) {
  const cfg = campaign.config;
  const leg1State = createLegState(cfg, ORIENTATION_PLAYER_LEFT);
  campaign.playoff = {
    config: cfg,
    legs: [
      { index: 1, orientation: ORIENTATION_PLAYER_LEFT, state: leg1State, commands: [] },
      { index: 2, orientation: ORIENTATION_PLAYER_RIGHT, state: null, commands: [] },
    ],
    pair: null,
  };
  campaign.phase = 'playoff1';
  campaign.frames.push(legFrame(cfg, campaign.playoff.legs[0], leg1State, null));
}

function beginLegTwo(campaign) {
  const cfg = campaign.config;
  const leg2State = createLegState(cfg, ORIENTATION_PLAYER_RIGHT);
  const leg2 = campaign.playoff.legs[1];
  leg2.state = leg2State;
  campaign.phase = 'playoff2';
  campaign.frames.push(legFrame(cfg, leg2, leg2State, null));
}

function pairTotalsSoFar(campaign) {
  const [leg1, leg2] = campaign.playoff.legs;
  const totals = { player: 0, computer: 0 };
  const s1 = participantScores(leg1.state, leg1.orientation);
  totals.player += s1.player;
  totals.computer += s1.computer;
  if (leg2.state) {
    const s2 = participantScores(leg2.state, leg2.orientation);
    totals.player += s2.player;
    totals.computer += s2.computer;
  }
  return totals;
}

// 玩家提交本拍步法；电脑动作按所处阶段由对应策略产生。返回本拍帧。
export function submitPlayerAction(campaign, playerAction) {
  const tail = campaign.frames.at(-1);
  const state = tail.state;
  if (campaign.phase === 'finished') throw new Error('整对已经结束');
  if (state.outcome !== 'live') throw new Error('当前拍不能继续提交步法');

  if (campaign.phase === 'regulation') {
    const computerAction = opponentAction(state); // 正赛沿用原电脑策略
    const pair = [playerAction, computerAction]; // 正赛玩家恒在物理左
    const { next, event } = advance(state, pair[0], pair[1]);
    campaign.regulationCommands.push(pair);
    const frame = regulationFrame(next, event);
    campaign.frames.push(frame);
    if (next.outcome === 'draw' && campaign.config) {
      beginPlayoff(campaign); // 只有正赛打平且启用设置才使用加赛配置
    } else if (next.outcome !== 'live') {
      campaign.phase = 'finished'; // 正赛分出胜负：不加赛
    }
    return frame;
  }

  const legIndex = campaign.phase === 'playoff1' ? 0 : 1;
  const leg = campaign.playoff.legs[legIndex];

  let computerAction;
  let physicalPair;
  if (leg.orientation === ORIENTATION_PLAYER_LEFT) {
    computerAction = opponentAction(state); // 第一场继续用原电脑策略
    physicalPair = toPhysicalPair(leg.orientation, playerAction, computerAction);
  } else {
    computerAction = chooseRobustAction(state, leg.orientation); // 第二场稳健对手
    physicalPair = toPhysicalPair(leg.orientation, playerAction, computerAction);
  }

  const { next, event } = advance(state, physicalPair[0], physicalPair[1]);
  leg.commands.push(physicalPair); // 记录按物理左右顺序，回放直接使用
  leg.state = next;

  const frame = legFrame(campaign.config, leg, next, event, pairTotalsSoFar(campaign));
  campaign.frames.push(frame);

  if (leg.commands.length === campaign.config.beats) {
    if (leg.index === 1) {
      beginLegTwo(campaign); // 第一场打满即换侧，进入第二场
    } else {
      campaign.playoff.pair = pairVerdict(campaign.playoff.legs.map(l => ({
        orientation: l.orientation,
        state: l.state,
      })));
      frame.pair = campaign.playoff.pair;
      campaign.phase = 'finished'; // 仅第二场结束后判整对胜平负
    }
  }
  return frame;
}

// 把已完成的现场会话导出为 v2 录像；未产生完整加赛时由 record 层回退为普通 v1。
export function campaignToRecord(campaign) {
  if (!campaign.playoff?.pair) {
    return { version: 1, preset: campaign.preset, commands: campaign.regulationCommands };
  }
  return playoffRecord(
    campaign.preset,
    campaign.regulationCommands,
    campaign.config,
    campaign.playoff.legs.map(leg => ({ orientation: leg.orientation, commands: leg.commands })),
  );
}
