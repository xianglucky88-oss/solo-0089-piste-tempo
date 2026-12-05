import { remaining } from '../domain/clock.js';
import { outcomes, phaseNames, pairOutcomeText } from './names.js';

function playerSideOf(frame) {
  return frame?.orientation === 'playerRight' ? 1 : 0;
}

export function drawScore(ui, session, frame) {
  const state = frame.state;
  const isPlayoff = Boolean(frame.phase && frame.phase.startsWith('playoff'));
  const ps = playerSideOf(frame);

  if (!isPlayoff) {
    ui.score.textContent = state.score.join(' : ');
    ui.status.textContent = `${outcomes[state.outcome]} · 剩 ${remaining(state)} 拍 · ${state.rules.target} 分胜`;
  } else {
    const you = state.score[ps];
    const cpu = state.score[1 - ps];
    ui.score.textContent = `${you} : ${cpu}`;
    const total = state.rules.ticks;
    const beatText = state.outcome === 'live'
      ? `第 ${Math.min(state.tick + 1, total)} / ${total} 拍`
      : `${total} 拍打满`;
    ui.status.textContent = `${phaseNames[frame.phase]} · 本场比分（你 : 电脑）${you} : ${cpu} · ${beatText}`;
  }

  const youEnergy = state.energy[ps];
  const cpuEnergy = state.energy[1 - ps];
  let priorityText = '先机未定';
  if (state.priority !== null && state.priority !== undefined) {
    priorityText = state.priority === ps ? '你占先' : '电脑占先';
  }
  ui.energy.textContent = `体力 你 ${youEnergy} · 电脑 ${cpuEnergy} · ${priorityText}`;
}

// 阶段横幅：标明当前场次与实际站位；加赛帧展示两场累计，末帧给出整对判罚。
export function drawPhaseBanner(ui, session, frame) {
  const banner = ui.phaseBanner;
  if (!frame.phase || frame.phase === 'regulation') {
    banner.textContent = '';
    banner.classList.remove('pair-line');
    return;
  }
  const parts = [phaseNames[frame.phase]];
  const cells = frame.openingCells;
  if (cells) parts.push(`开线格 左第${cells[0] + 1}格 / 右第${cells[1] + 1}格`);
  if (frame.totals) {
    parts.push(`两场累计 你 ${frame.totals.player} : ${frame.totals.computer} 电脑`);
  }
  const pair = frame.pair ?? session?.playoff?.pair ?? session?.pair;
  if (pair && (frame.phase === 'playoff2')) {
    parts.push(`整对总分 你 ${pair.player} : ${pair.computer} 电脑 · ${pairOutcomeText[pair.outcome]}`);
    banner.classList.add('pair-line');
  } else {
    banner.classList.remove('pair-line');
  }
  banner.textContent = parts.join('　');
}
