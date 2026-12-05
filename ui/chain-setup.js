import { CHAIN_METHODS, METHOD_IDS, DEFAULT_CHAINS, normalizeChains } from '../domain/chain.js';

const SIDE_TITLES = ['你方连段（选手一）', '对手连段（选手二）'];

function methodCheckboxes(side, segmentIndex, selected) {
  const wrap = document.createElement('div');
  wrap.className = 'method-checks';
  for (const method of METHOD_IDS) {
    const label = document.createElement('label');
    label.className = 'method-choice';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = method;
    input.dataset.side = String(side);
    input.dataset.segment = String(segmentIndex);
    input.dataset.method = method;
    input.checked = selected.includes(method);
    const text = document.createElement('span');
    text.textContent = CHAIN_METHODS[method].label;
    label.append(input, text);
    wrap.append(label);
  }
  return wrap;
}

function segmentCard(side, segmentIndex, segment, segmentCount, onMutate) {
  const card = document.createElement('div');
  card.className = 'segment-card';
  card.dataset.side = String(side);
  card.dataset.segment = String(segmentIndex);

  const head = document.createElement('div');
  head.className = 'segment-head';
  const title = document.createElement('strong');
  title.textContent = `第 ${segmentIndex + 1} 段`;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'segment-remove';
  remove.textContent = '删段';
  remove.disabled = segmentCount <= 2;
  remove.onclick = () => onMutate(config => config[side].segments.splice(segmentIndex, 1));
  head.append(title, remove);
  card.append(head);

  card.append(methodCheckboxes(side, segmentIndex, segment.methods));

  if (segmentIndex > 0) {
    const gap = document.createElement('label');
    gap.className = 'gap-field';
    gap.append(document.createTextNode('与上一段最多相隔 '));
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = '13';
    input.step = '1';
    input.placeholder = '不限';
    input.className = 'gap-input';
    input.dataset.side = String(side);
    input.dataset.segment = String(segmentIndex);
    if (segment.maxGap !== null && segment.maxGap !== undefined) input.value = String(segment.maxGap);
    gap.append(input, document.createTextNode(' 拍（空拍占拍）'));
    card.append(gap);
  } else {
    const note = document.createElement('p');
    note.className = 'gap-note';
    note.textContent = '首段无间隔限制';
    card.append(note);
  }
  return card;
}

function renderColumn(container, side, chain, onMutate) {
  const segments = Array.isArray(chain) ? chain : chain.segments;
  const column = document.createElement('div');
  column.className = 'chain-column';
  column.dataset.side = String(side);
  const heading = document.createElement('h3');
  heading.textContent = SIDE_TITLES[side];
  column.append(heading);
  const cards = document.createElement('div');
  cards.className = 'segment-cards';
  segments.forEach((segment, index) => {
    cards.append(segmentCard(side, index, segment, segments.length, onMutate));
  });
  column.append(cards);
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'segment-add';
  add.textContent = segments.length >= 4 ? '已达四段上限' : '＋ 添加一段';
  add.disabled = segments.length >= 4;
  add.onclick = () => onMutate(config => config[side].segments.push({ methods: ['probe'], maxGap: null }));
  column.append(add);
  return column;
}

// 从 DOM 读取两侧当前的原始配置（增删段前先保住勾选与间隔输入）。
export function readEditorsConfig(container) {
  return [0, 1].map(side => {
    const column = container.querySelector(`.chain-column[data-side="${side}"]`);
    const segments = [...column.querySelectorAll('.segment-card')].map(card => {
      const methods = [...card.querySelectorAll('input[data-method]:checked')].map(input => input.dataset.method);
      const gapInput = card.querySelector('.gap-input');
      const maxGap = gapInput && gapInput.value !== '' ? Number(gapInput.value) : null;
      return { methods, maxGap };
    });
    return { segments };
  });
}

// 渲染两侧教练编辑器；chains 缺省使用预置连段，也接受读回的规范化录像配置。
// 增删段后以 DOM 现状重绘；非法勾选保留到“开新赛”时统一报错。
export function renderChainEditors(container, chains = DEFAULT_CHAINS) {
  const list = chains;
  const onMutate = mutation => {
    const config = readEditorsConfig(container);
    mutation(config);
    renderChainEditors(container, config);
  };
  container.replaceChildren(...[0, 1].map(side => renderColumn(container, side, list[side], onMutate)));
}

// 读取并校验编辑器中的两条连段，返回规范化结果；配置非法时抛出中文错误。
export function readChainEditors(container) {
  return normalizeChains(readEditorsConfig(container));
}
