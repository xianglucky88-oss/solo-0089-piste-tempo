// UI 接线冒烟：用最小 Fake-DOM 加载真实 ui/app.js，驱动模式切换、教练编辑、
// 开新赛、出招、复盘、存录像与 v1/v2 读录像全流程。领域规则本身由 chain.test.js 覆盖。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordChain } from '../domain/record.js';
import { normalizeChains } from '../domain/chain.js';

const IDS = ['mode', 'preset', 'newMatch', 'chainSetup', 'chainEditors', 'score', 'status', 'energy',
  'chainBoard', 'piste', 'decision', 'moves', 'frame', 'frameLabel', 'live', 'save', 'file', 'error'];

class FakeStyle { setProperty() {} }
class FakeElement {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.dataset = {};
    this.style = new FakeStyle();
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    this._text = '';
    this.value = '';
    this.disabled = false;
    this.hidden = false;
    this.checked = false;
    this.parentNode = null;
    this.type = '';
    this.className = '';
  }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children = []; }
  append(...nodes) { for (const n of nodes) { if (n) { n.parentNode = this; this.children.push(n); } } }
  appendChild(n) { this.append(n); return n; }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  add(option) { this.append(option); if (this.value === '' || this.value === undefined) this.value = option.value; }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); }
  click() { if (typeof this.onclick === 'function') this.onclick(); }
  _walk(out) { for (const c of this.children) { if (c instanceof FakeElement) { out.push(c); c._walk(out); } } return out; }
  querySelectorAll(sel) { return queryAll(this, sel); }
  querySelector(sel) { return queryAll(this, sel)[0] ?? null; }
}
class FakeOption { constructor(text, value) { this.text = text; this.value = value; } }
class FakeText { constructor(t) { this.textContent = t; this.nodeType = 3; } }

function compoundMatch(el, token) {
  let rest = token;
  const tagMatch = rest.match(/^[a-zA-Z0-9-]+/);
  if (tagMatch) { if (el.tagName !== tagMatch[0].toUpperCase()) return false; rest = rest.slice(tagMatch[0].length); }
  const parts = rest.match(/([.#]?[a-zA-Z0-9_-]+|\[[^\]]+\]|:checked)/g) ?? [];
  for (const part of parts) {
    if (part.startsWith('.')) {
      if (!(el.className || '').split(/\s+/).includes(part.slice(1))) return false;
    } else if (part.startsWith('#')) {
      if (el.id !== part.slice(1)) return false;
    } else if (part === ':checked') {
      if (!el.checked) return false;
    } else if (part.startsWith('[')) {
      const am = part.slice(1, -1).match(/^([a-zA-Z-]+)(?:="?([^"]*)"?)?$/);
      if (!am) return false;
      const [, name, val] = am;
      const key = name.startsWith('data-') ? name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : name;
      if (!(key in el.dataset) && name !== 'type') return false;
      if (val !== undefined && String(el.dataset[key] ?? el[key] ?? '') !== val) return false;
    }
  }
  return true;
}
function queryAll(root, selector) {
  const tokens = selector.trim().split(/\s+/);
  const last = tokens.at(-1);
  const all = root instanceof FakeElement ? [root, ...root._walk([])] : [];
  return all.filter(el => compoundMatch(el, last));
}

function installDom() {
  const registry = new Map();
  for (const id of IDS) { const el = new FakeElement('div'); el.id = id; registry.set(id, el); }
  registry.get('mode').tagName = 'SELECT';
  registry.get('preset').tagName = 'SELECT';
  registry.get('frame').tagName = 'INPUT';
  registry.get('file').tagName = 'INPUT';
  registry.get('mode').value = 'classic';
  registry.get('preset').value = 'standard';
  registry.get('file').files = null;
  globalThis.Option = FakeOption;
  globalThis.URL.createObjectURL = () => 'blob:fake-smoke';
  globalThis.URL.revokeObjectURL = () => {};
  globalThis.document = {
    createElement: tag => new FakeElement(tag),
    createTextNode: t => new FakeText(t),
    querySelectorAll: sel => (sel === '[id]' ? [...registry.values()] : []),
  };
  return Object.fromEntries([...registry.values()].map(n => [n.id, n]));
}

test('UI 全流程：经典与连段模式、教练编辑、出招、复盘、录像读写', async () => {
  const ui = installDom();
  await import('../ui/app.js');

  assert.equal(ui.piste.children.length, 13);
  assert.equal(ui.moves.children.length, 6);
  assert.equal(ui.chainBoard.hidden, true);

  const clickFirstEnabled = () => {
    const btn = ui.moves.children.find(b => !b.disabled);
    if (!btn) return false;
    btn.onclick();
    return true;
  };
  clickFirstEnabled(); clickFirstEnabled();
  assert.equal(ui.frame.max, 2);

  ui.mode.value = 'chain';
  ui.mode.onchange();
  assert.equal(ui.chainSetup.hidden, false);
  assert.equal(ui.preset.disabled, true);
  assert.equal(ui.preset.value, 'sprint');
  ui.newMatch.onclick();
  assert.equal(ui.error.textContent, '', ui.error.textContent);
  assert.equal(ui.piste.children.length, 9);
  assert.equal(ui.chainBoard.hidden, false);
  assert.equal(ui.chainBoard.children.length, 2);
  assert.equal(ui.chainEditors.querySelectorAll('.chain-column').length, 2);
  assert.equal(ui.chainEditors.querySelectorAll('.segment-card').length, 7);

  let beats = 0;
  while (beats < 14 && clickFirstEnabled()) beats += 1;
  assert.ok(beats >= 1);
  assert.equal(ui.frame.max, beats);

  ui.frame.value = '2';
  ui.frame.oninput();
  assert.equal(ui.chainBoard.children.length, 2);
  assert.ok(ui.moves.children.every(b => b.disabled));
  ui.live.onclick();
  assert.equal(Number(ui.frame.value), ui.frame.max);

  ui.save.onclick();

  const side0Col = ui.chainEditors.querySelectorAll('.chain-column')[0];
  side0Col.querySelector('.segment-add').onclick();
  assert.equal(ui.chainEditors.querySelectorAll('.chain-column')[0].querySelectorAll('.segment-card').length, 4);
  ui.chainEditors.querySelectorAll('.chain-column')[0].querySelectorAll('.segment-remove')[0].onclick();
  assert.equal(ui.chainEditors.querySelectorAll('.chain-column')[0].querySelectorAll('.segment-card').length, 3);

  const firstCard = ui.chainEditors.querySelectorAll('.chain-column')[0].querySelectorAll('.segment-card')[0];
  for (const cb of firstCard.querySelectorAll('input[data-method]')) cb.checked = false;
  ui.newMatch.onclick();
  assert.match(ui.error.textContent, /连段配置无效/);

  const { renderChainEditors } = await import('../ui/chain-setup.js');
  renderChainEditors(ui.chainEditors);
  ui.newMatch.onclick();
  assert.equal(ui.error.textContent, '');

  const goldenChains = normalizeChains([
    [{ methods: ['drive'] }, { methods: ['priority'], maxGap: 3 }, { methods: ['priority', 'exit'], maxGap: 4 }],
    [{ methods: ['probe'] }, { methods: ['drive', 'priority'], maxGap: 5 }],
  ]);
  const golden = [
    ['close', 'close'], ['touch', 'ready'], ['ready', 'ready'], ['close', 'close'],
    ['drive', 'ready'], ['close', 'close'], ['cover', 'touch'], ['touch', 'touch'],
    ['ready', 'slip'], ['ready', 'slip'], ['ready', 'slip'],
  ];
  const v2 = JSON.stringify(recordChain(goldenChains, golden));
  ui.file.files = [{ size: v2.length, text: async () => v2 }];
  await ui.file.onchange();
  assert.equal(ui.mode.value, 'chain');
  assert.equal(ui.frame.max, 11);
  assert.ok(ui.chainBoard.querySelectorAll('.win-tag').length >= 1);

  const v1 = JSON.stringify({ version: 1, preset: 'sprint', commands: [['close', 'close'], ['touch', 'touch']] });
  ui.file.files = [{ size: v1.length, text: async () => v1 }];
  await ui.file.onchange();
  assert.equal(ui.mode.value, 'classic');
  assert.equal(ui.chainBoard.hidden, true);
  assert.equal(ui.preset.value, 'sprint');
});
