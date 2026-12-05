import { elements as ui } from './elements.js';
import { freshSession, freshChainSession } from './session.js';
import { drawButtons } from './buttons.js';
import { drawPiste } from './piste.js';
import { drawScore } from './scoreboard.js';
import { drawChainHud, drawChainBoard } from './chain-board.js';
import { drawDecision } from './decision.js';
import { drawReplay } from './replay-strip.js';
import { localExchange } from './local-input.js';
import { openReplay, saveReplay } from './replay-file.js';
import { putPresets } from './preset-control.js';
import { renderChainEditors, readChainEditors } from './chain-setup.js';

let session = freshSession('standard');
let revision = 0;
putPresets(ui.preset);
renderChainEditors(ui.chainEditors);

const isChainMode = () => ui.mode.value === 'chain';

function syncModeControls() {
  const chain = isChainMode();
  ui.chainSetup.hidden = !chain;
  ui.preset.disabled = chain;
  if (chain) ui.preset.value = 'sprint';
}
ui.mode.onchange = () => { syncModeControls(); ui.error.textContent = ''; };
syncModeControls();

function paint() {
  const { state, event } = session.frames[session.cursor];
  const reviewing = session.cursor !== session.frames.length - 1;
  drawPiste(ui.piste, state, event);
  if (state.mode === 'chain') drawChainHud(ui, state);
  else drawScore(ui, state);
  drawChainBoard(ui.chainBoard, state);
  drawDecision(ui.decision, event);
  drawReplay(ui, session);
  drawButtons(ui.moves, state, reviewing, id => {
    revision += 1;
    localExchange(session, id);
    paint();
  });
}

ui.newMatch.onclick = () => {
  revision += 1;
  ui.error.textContent = '';
  try {
    if (isChainMode()) {
      const chains = readChainEditors(ui.chainEditors);
      session = freshChainSession(chains, 'sprint');
      ui.preset.value = 'sprint';
    } else {
      session = freshSession(ui.preset.value);
    }
  } catch (error) {
    ui.error.textContent = `连段配置无效 · ${error.message}`;
    return;
  }
  paint();
};
ui.frame.oninput = () => { session.cursor = Number(ui.frame.value); paint(); };
ui.live.onclick = () => { session.cursor = session.frames.length - 1; paint(); };
ui.save.onclick = () => saveReplay(session);
ui.file.onchange = async () => {
  const token = ++revision;
  try {
    const loaded = await openReplay(ui.file.files[0]);
    if (token !== revision) return;
    session = loaded;
    ui.mode.value = session.mode === 'chain' ? 'chain' : 'classic';
    syncModeControls();
    ui.preset.value = session.preset;
    if (session.mode === 'chain') renderChainEditors(ui.chainEditors, session.chains);
    ui.error.textContent = '';
    paint();
  } catch (error) { if (token === revision) ui.error.textContent = `导入失败 · ${error.message}`; }
  finally { if (token === revision) ui.file.value = ''; }
};
paint();
