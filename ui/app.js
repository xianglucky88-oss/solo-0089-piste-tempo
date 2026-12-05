import { elements as ui } from './elements.js';
import { freshSession } from './session.js';
import { drawButtons } from './buttons.js';
import { drawPiste } from './piste.js';
import { drawScore, drawPhaseBanner } from './scoreboard.js';
import { drawDecision } from './decision.js';
import { drawReplay } from './replay-strip.js';
import { submitPlayerAction } from '../domain/campaign.js';
import { openReplay, saveReplay } from './replay-file.js';
import { putPresets, syncPlayoffConfig, setConfigEnabled, readPlayoffSettings } from './preset-control.js';

putPresets(ui.preset);
syncPlayoffConfig(ui);

function createInitialSession() {
  try {
    return freshSession(ui.preset.value, readPlayoffSettings(ui));
  } catch (error) {
    ui.setupError.textContent = `加赛设置无效 · ${error.message}`;
    return freshSession(ui.preset.value, { enabled: false });
  }
}

let session = createInitialSession();
let revision = 0;

function paint() {
  const frame = session.frames[session.cursor];
  drawPiste(ui.piste, frame);
  drawScore(ui, session, frame);
  drawPhaseBanner(ui, session, frame);
  drawDecision(ui.decision, frame);
  drawReplay(ui, session);
  const reviewing = session.cursor !== session.frames.length - 1;
  drawButtons(ui.moves, frame, reviewing, id => {
    revision += 1;
    try {
      submitPlayerAction(session, id);
    } catch (error) {
      ui.error.textContent = error.message;
      return;
    }
    ui.error.textContent = '';
    session.cursor = session.frames.length - 1;
    paint();
  });
}

ui.newMatch.onclick = () => {
  revision += 1;
  let next;
  try {
    next = freshSession(ui.preset.value, readPlayoffSettings(ui));
  } catch (error) {
    ui.setupError.textContent = `加赛设置无效 · ${error.message}`;
    return; // 设置无效时保留当前对局
  }
  ui.setupError.textContent = '';
  ui.error.textContent = '';
  session = next;
  paint();
};
ui.preset.onchange = () => syncPlayoffConfig(ui);
ui.playoffEnabled.onchange = () => setConfigEnabled(ui, ui.playoffEnabled.checked);
ui.frame.oninput = () => { session.cursor = Number(ui.frame.value); paint(); };
ui.live.onclick = () => { session.cursor = session.frames.length - 1; paint(); };
ui.save.onclick = () => {
  try { saveReplay(session); } catch (error) { ui.error.textContent = `保存失败 · ${error.message}`; }
};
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
