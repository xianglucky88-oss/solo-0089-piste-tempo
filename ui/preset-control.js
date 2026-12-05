import { presets } from '../domain/presets.js';
import { maxEnergy } from '../domain/energy.js';
import { PLAYOFF_BEATS_MIN, PLAYOFF_BEATS_MAX } from '../domain/playoff.js';

export function putPresets(select) {
  for (const [id, rules] of Object.entries(presets)) select.add(new Option(rules.label, id));
}

function fillIntegerSelect(select, min, max, value, suffix = '') {
  select.replaceChildren(...Array.from({ length: max - min + 1 }, (_, i) => {
    const n = min + i;
    return new Option(`${n}${suffix}`, String(n));
  }));
  select.value = String(value);
}

// 按当前赛道填充两个开线格（界面格号 1..length），体力 0..6，每场拍数 1..3。
// 默认格位取该赛道原开线位置对应的格号，体力给满。
export function syncPlayoffConfig(ui) {
  const rules = presets[ui.preset.value] ?? presets.sprint;
  const defaultLeftCell = rules.home + 1; // 左开线下标 home → 界面格号 home+1
  const defaultRightCell = rules.length - rules.home; // 右开线下标 length-1-home → 格号 length-home
  fillIntegerSelect(ui.cfgLeftCell, 1, rules.length, defaultLeftCell, ' 格');
  fillIntegerSelect(ui.cfgRightCell, 1, rules.length, defaultRightCell, ' 格');
  fillIntegerSelect(ui.cfgLeftEnergy, 0, maxEnergy, maxEnergy, ' 体力');
  fillIntegerSelect(ui.cfgRightEnergy, 0, maxEnergy, maxEnergy, ' 体力');
  fillIntegerSelect(ui.cfgBeats, PLAYOFF_BEATS_MIN, PLAYOFF_BEATS_MAX, 2, ' 拍');
  setConfigEnabled(ui, ui.playoffEnabled.checked);
}

export function setConfigEnabled(ui, enabled) {
  ui.playoffConfig.classList.toggle('is-disabled', !enabled);
  for (const field of [ui.cfgLeftCell, ui.cfgRightCell, ui.cfgLeftEnergy, ui.cfgRightEnergy, ui.cfgBeats]) {
    field.disabled = !enabled;
  }
}

// 读取开赛前指定的加赛设置（格号为 1 基，领域建场时换算下标）。
export function readPlayoffSettings(ui) {
  return {
    enabled: ui.playoffEnabled.checked,
    leftCell: Number(ui.cfgLeftCell.value),
    rightCell: Number(ui.cfgRightCell.value),
    leftEnergy: Number(ui.cfgLeftEnergy.value),
    rightEnergy: Number(ui.cfgRightEnergy.value),
    beats: Number(ui.cfgBeats.value),
  };
}
