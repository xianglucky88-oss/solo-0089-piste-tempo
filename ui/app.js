import { elements as ui } from './elements.js';
import { freshSession } from './session.js';
import { drawButtons } from './buttons.js';
import { drawPiste } from './piste.js';
import { drawScore } from './scoreboard.js';
import { drawDecision } from './decision.js';
import { drawReplay } from './replay-strip.js';
import { localExchange } from './local-input.js';
import { openReplay, saveReplay } from './replay-file.js';
import { putPresets } from './preset-control.js';
let session = freshSession('standard');
let revision = 0;
putPresets(ui.preset);
function paint() {
  const { state, event } = session.frames[session.cursor];
  drawPiste(ui.piste, state, event);
  drawScore(ui,state);
  drawDecision(ui.decision,event);
  drawReplay(ui,session);
  drawButtons(ui.moves,state,session.cursor !== session.frames.length - 1, id => {
    revision += 1;
    localExchange(session,id);
    paint();
  });
}
ui.newMatch.onclick = () => { revision += 1; session = freshSession(ui.preset.value); ui.error.textContent = ''; paint(); };
ui.frame.oninput = () => { session.cursor = Number(ui.frame.value); paint(); };
ui.live.onclick = () => { session.cursor = session.frames.length - 1; paint(); };
ui.save.onclick = () => saveReplay(session);
ui.file.onchange = async () => {
  const token = ++revision;
  try {
    const loaded = await openReplay(ui.file.files[0]);
    if (token !== revision) return;
    session = loaded;
    ui.preset.value = session.preset;
    ui.error.textContent = '';
    paint();
  } catch (error) { if (token === revision) ui.error.textContent = `导入失败 · ${error.message}`; }
  finally { if (token === revision) ui.file.value = ''; }
};
paint();
