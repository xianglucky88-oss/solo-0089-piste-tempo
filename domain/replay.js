import { createMatch } from './initial.js';
import { advance } from './advance.js';
import { presets } from './presets.js';
import { createLegState, participantScores, pairVerdict, ORIENTATION_PLAYER_LEFT, ORIENTATION_PLAYER_RIGHT } from './playoff.js';

export function replay(preset, commands) {
  const frames = [{ state: createMatch(preset), event: null }];
  for (const [left, right] of commands) {
    const { next, event } = advance(frames.at(-1).state, left, right);
    frames.push({ state: next, event });
  }
  return frames;
}

const isPair = pair => Array.isArray(pair) && pair.length === 2
  && pair.every(id => typeof id === 'string');

// 回放 v2 完整加赛录像：从正赛开局按记录中的实际步法逐拍推进，再按场次回放两场加赛。
// 每帧带 phase/orientation，事件 selected 始终是物理左右顺序；拒绝错位换场与超界设置。
export function replayCampaign(record) {
  if (!record || record.version !== 2 || !Object.hasOwn(presets, record.preset)) {
    throw new Error('无法读取剑线录像');
  }
  if (!Array.isArray(record.regulation) || record.regulation.some(pair => !isPair(pair))) {
    throw new Error('正赛步法记录无效');
  }
  const rules = presets[record.preset];
  if (record.regulation.length > rules.ticks) throw new Error('正赛拍数超出赛道长度');

  const frames = [];
  const regulationInitial = createMatch(record.preset);
  frames.push({ phase: 'regulation', leg: 0, orientation: ORIENTATION_PLAYER_LEFT, openingCells: null, state: regulationInitial, event: null });
  let state = regulationInitial;
  for (const pair of record.regulation) {
    const { next, event } = advance(state, pair[0], pair[1]);
    state = next;
    frames.push({ phase: 'regulation', leg: 0, orientation: ORIENTATION_PLAYER_LEFT, openingCells: null, state, event });
  }
  const regulationFinal = state;

  const segments = [];
  const playoff = record.playoff;
  if (playoff === undefined || playoff === null) {
    return { frames, segments, pair: null, regulationFinal };
  }
  if (regulationFinal.outcome !== 'draw') {
    throw new Error('错位的换场：正赛未打平，不能进入换侧加赛');
  }
  const config = playoff.config;
  if (!config || !Array.isArray(playoff.legs) || playoff.legs.length !== 2) {
    throw new Error('换侧加赛设置或场次无效');
  }
  const expected = [ORIENTATION_PLAYER_LEFT, ORIENTATION_PLAYER_RIGHT];
  const legResults = [];
  playoff.legs.forEach((legDef, index) => {
    if (!legDef || legDef.orientation !== expected[index]) {
      throw new Error('错位的换场：第一场玩家必须站左、第二场玩家必须站右');
    }
    const commands = legDef.commands;
    if (!Array.isArray(commands) || commands.some(pair => !isPair(pair))) {
      throw new Error(`加赛第${index + 1}场步法记录无效`);
    }
    const legState0 = createLegState({ ...config, preset: record.preset }, legDef.orientation); // 同时校验格位/体力/拍数范围
    if (commands.length !== legState0.rules.ticks) {
      throw new Error(`加赛第${index + 1}场必须打满 ${legState0.rules.ticks} 拍`);
    }
    const openingCells = [legState0.positions[0], legState0.positions[1]];
    let legState = legState0;
    frames.push({ phase: `playoff${index + 1}`, leg: index + 1, orientation: legDef.orientation, openingCells, state: legState, event: null });
    const priorTotals = { player: 0, computer: 0 };
    for (const prior of legResults) {
      priorTotals.player += prior.scores.player;
      priorTotals.computer += prior.scores.computer;
    }
    for (const pair of commands) {
      const { next, event } = advance(legState, pair[0], pair[1]); // 回放使用记录中的步法
      legState = next;
      const scores = participantScores(legState, legDef.orientation);
      frames.push({
        phase: `playoff${index + 1}`, leg: index + 1, orientation: legDef.orientation, openingCells,
        state: legState, event,
        totals: { player: priorTotals.player + scores.player, computer: priorTotals.computer + scores.computer },
      });
    }
    const scores = participantScores(legState, legDef.orientation);
    legResults.push({ orientation: legDef.orientation, state: legState, scores });
    segments.push({ orientation: legDef.orientation, commands, state: legState, scores });
  });

  const pair = pairVerdict(legResults);
  frames.at(-1).pair = pair;
  return { frames, segments, pair, regulationFinal };
}
