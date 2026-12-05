import { actions } from '../domain/actions.js';
import { reasons, players, methodNames } from './names.js';
export function drawDecision(container, event) {
  if (!event) {
    container.textContent = '选择步法，双方在这一拍同时行动。';
    return;
  }
  const ruling = `${reasons[event.reason] ?? event.reason}${event.point !== null ? ` · ${players[event.point]}得分` : ''}`;
  const base = `${event.selected.map(id => actions[id].label).join(' / ')} · ${ruling}`;
  const chain = event.chain;
  if (!chain) {
    container.textContent = base;
    return;
  }
  const stage = chain.stage === 'demo' ? `示范第 ${chain.beat} 拍` : `正赛第 ${chain.beat} 拍`;
  let tail = '';
  if (chain.method) tail += ` · 方式「${methodNames[chain.method] ?? chain.method}」`;
  if (chain.stage === 'demo') {
    tail += chain.method ? ' · 计示范分（该方式正赛对该侧禁用）' : ' · 示范裁决';
  } else if (chain.ruledSide === null) {
    tail += ' · 本拍无得分裁决';
  } else if (chain.valid?.[chain.ruledSide]) {
    tail += ' · 有效成绩：接段并按得分复位';
  } else {
    tail += ' · 不记为连段有效成绩，按实际局面续拍';
  }
  container.textContent = `${stage}：${base}${tail}`;
}
