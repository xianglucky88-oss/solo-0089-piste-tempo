import { players, outcomes, methodShort } from './names.js';

// 连段赛比分栏：大号数字显示示范分（前四拍累计，正赛冻结）。
export function drawChainHud(ui, state) {
  ui.score.textContent = state.score.join(' : ');
  const phaseLabel = state.phase === 'demo' ? '示范四拍' : '正赛';
  let headline = `${phaseLabel} · 第 ${state.tick} / ${state.rules.ticks} 拍 · ${outcomes[state.outcome]}`;
  if (state.winner) {
    const winnerName = players[state.winner.side];
    headline = state.winner.tie
      ? `同拍双连段成立 · 逐段拍号比较后 ${winnerName} 于第 ${state.winner.beat} 拍获胜`
      : `${winnerName} 于第 ${state.winner.beat} 拍完成整条连段`;
  } else if (state.phase === 'demo' && state.score.some(value => value >= state.rules.target)) {
    headline += ' · 示范分已达原赛胜分，仍打满四拍';
  }
  ui.status.textContent = `示范分 ${state.score[0]} : ${state.score[1]}（原短道 ${state.rules.target} 分胜）｜${headline}`;
  ui.energy.textContent = `体力 ${state.energy.join(' : ')} · ${state.priority === null ? '先机未定' : `${players[state.priority]}占先`}`;
}

function segmentChip(segment, assignment, index, nowBeat, cutBeat) {
  const chip = document.createElement('span');
  if (assignment) {
    chip.className = 'seg-chip done';
    chip.textContent = `${index + 1}段 ${methodShort[assignment.method]}·第${assignment.beat}拍`;
    chip.title = `${segment.methods.map(m => methodShort[m]).join('/')} 接受${segment.maxGap ? `；与上段最多相隔 ${segment.maxGap} 拍` : ''}`;
  } else {
    chip.className = 'seg-chip pending';
    const accepts = segment.methods.map(m => methodShort[m]).join('/');
    const gap = index === 0 ? '首段' : (segment.maxGap ? `间隔≤${segment.maxGap}拍` : '间隔不限');
    chip.textContent = `${index + 1}段 待接（${accepts} · ${gap}）`;
    if (cutBeat > 0) chip.dataset.cut = 'yes';
  }
  return chip;
}

function chainRow(state, side) {
  const config = state.chainConfig[side];
  const progress = state.progress[side];
  const row = document.createElement('div');
  row.className = `chain-row ${side === 0 ? 'chain-you' : 'chain-rival'}`;

  const head = document.createElement('div');
  head.className = 'chain-row-head';
  const name = document.createElement('strong');
  name.textContent = `${players[side]}连段`;
  const count = document.createElement('span');
  count.className = 'chain-count';
  count.textContent = `已接成 ${progress.connected} / ${config.segments.length} 段`;
  head.append(name, count);
  if (state.cutBeat[side] > 0) {
    const cut = document.createElement('span');
    cut.className = 'cut-tag';
    cut.textContent = `对手第 ${state.cutBeat[side]} 拍有效成绩切断旧成绩`;
    head.append(cut);
  }
  if (state.winner?.side === side) {
    const win = document.createElement('span');
    win.className = 'win-tag';
    win.textContent = state.winner.tie ? `同拍择优获胜 · 采用拍号 ${state.winner.beats[side]?.join('–')}` : `完成获胜 · 采用拍号 ${state.winner.beats[side]?.join('–')}`;
    head.append(win);
  }
  row.append(head);

  const chips = document.createElement('div');
  chips.className = 'seg-chips';
  config.segments.forEach((segment, index) => {
    const assignment = progress.path.find(item => item.segment === index) ?? null;
    chips.append(segmentChip(segment, assignment, index, state.tick, state.cutBeat[side]));
    if (index < config.segments.length - 1) {
      const arrow = document.createElement('span');
      arrow.className = 'seg-arrow';
      arrow.textContent = '→';
      chips.append(arrow);
    }
  });
  row.append(chips);
  return row;
}

// 实时显示双方已接成几段，并还原每帧的连段路径、拍号与切断状态。
export function drawChainBoard(container, state) {
  if (!state || state.mode !== 'chain') {
    container.hidden = true;
    container.replaceChildren();
    return;
  }
  container.hidden = false;
  container.replaceChildren(chainRow(state, 0), chainRow(state, 1));
}
