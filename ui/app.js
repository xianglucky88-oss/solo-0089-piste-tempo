import { elements as ui } from './elements.js';
import { freshSession } from './session.js';
import { drawButtons } from './buttons.js';
import { drawPiste } from './piste.js';
import { drawScore } from './scoreboard.js';
import { drawDecision } from './decision.js';
import { drawReplay } from './replay-strip.js';
import { drawExplorer } from './explorer.js';
import { localExchange } from './local-input.js';
import { openReplay, saveReplay } from './replay-file.js';
import { putPresets } from './preset-control.js';
import { loanStatus, refutation } from '../domain/loan.js';
let session = freshSession('standard', 0);
let revision = 0;
let explorer = null;
putPresets(ui.preset);
function paint() {
  const { state, event } = session.frames[session.cursor];
  drawPiste(ui.piste, state, event);
  drawScore(ui,state);
  drawDecision(ui.decision,event);
  drawReplay(ui,session);
  drawButtons(ui.moves,state,session.cursor !== session.frames.length - 1, id => {
    revision += 1;
    explorer = null;
    ui.loanMsg.textContent = '';
    localExchange(session,id);
    paint();
  }, () => {
    revision += 1;
    tryLoan();
  });
  drawExplorer(ui.explorer, explorer, {
    tryMove(id) {
      const current = explorer.steps.at(-1).next;
      const ref = refutation(current, id);
      explorer.note = '';
      if (!ref) explorer.note = '该走法之后对手无法阻止还清';
      else explorer.steps.push({ tick: current.tick, my: id, their: ref.opponent, next: ref.next });
      paint();
    },
    undo() { if (explorer && explorer.steps.length > 1) explorer.steps.pop(); paint(); },
    close() { explorer = null; paint(); },
  });
}
function tryLoan() {
  const state = session.frames.at(-1).state;
  const status = loanStatus(state, 0);
  if (status === 'ok') {
    explorer = null;
    ui.loanMsg.textContent = '';
    localExchange(session, 'drive');
    paint();
    return;
  }
  ui.loanMsg.textContent = {
    used: '借支额度已用 · 每场只能借支一次',
    range: '体力缺口不在范围内 · 差 1 至 2 点才可申请补足',
    unguaranteed: '无法保证在三拍内还清 · 借支被拒，可在下方检验对手的阻止走法',
  }[status] ?? '当前不能申请借支';
  if (status === 'unguaranteed') {
    const first = refutation(state, 'drive');
    explorer = { seat: 0, steps: first ? [{ tick: state.tick, my: 'drive', their: first.opponent, next: first.next, borrowed: true }] : [] };
  } else explorer = null;
  paint();
}
ui.newMatch.onclick = () => { revision += 1; session = freshSession(ui.preset.value, Number(ui.loanSeat.value)); explorer = null; ui.error.textContent = ''; ui.loanMsg.textContent = ''; paint(); };
ui.frame.oninput = () => { session.cursor = Number(ui.frame.value); paint(); };
ui.live.onclick = () => { session.cursor = session.frames.length - 1; paint(); };
ui.save.onclick = () => saveReplay(session);
ui.file.onchange = async () => {
  const token = ++revision;
  try {
    const loaded = await openReplay(ui.file.files[0]);
    if (token !== revision) return;
    session = loaded;
    explorer = null;
    ui.preset.value = session.preset;
    ui.loanSeat.value = String(session.seat ?? 0);
    ui.error.textContent = '';
    ui.loanMsg.textContent = '';
    paint();
  } catch (error) { if (token === revision) ui.error.textContent = `导入失败 · ${error.message}`; }
  finally { if (token === revision) ui.file.value = ''; }
};
paint();
