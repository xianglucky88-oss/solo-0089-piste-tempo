// 连段赛领域规则：得分方式归类、教练连段配置校验、前缀进度与过期回退、同拍比较。
// 拍号一律使用从 1 开始的实拍序号（第一拍 = 1）；相隔拍数 = 后段实拍拍号 - 前段实拍拍号，
// 中间的空拍同样占拍，因此相邻两拍的差为 1。

export const CHAIN_METHODS = Object.freeze({
  probe: { id: 'probe', label: '探点单灯' },
  drive: { id: 'drive', label: '突进单灯' },
  priority: { id: 'priority', label: '先机赢双灯' },
  exit: { id: 'exit', label: '对手单侧出界' },
});
export const METHOD_IDS = Object.freeze(['probe', 'drive', 'priority', 'exit']);
export const DEMO_BEATS = 4;
export const CHAIN_MIN_SEGMENTS = 2;
export const CHAIN_MAX_SEGMENTS = 4;

// 按“实际裁决”把一次交锋中某一侧实际得到的分归类为四种得分方式之一。
// 只有 event.point === side 的判分才属于该侧；双灯互抵、封线、空灯、双侧出界不归入任何方式。
export function methodFromEvent(event, side) {
  if (!event || event.point !== side) return null;
  switch (event.reason) {
    case 'exit':
      return 'exit';
    case 'priority':
      return 'priority';
    case 'touch':
      // 同为单灯，按点亮方实际使用的步法区分探点与突进。
      return event.selected?.[side] === 'drive' ? 'drive' : 'probe';
    default:
      return null;
  }
}

function normalizeGap(value, segmentIndex) {
  // 只有第一段没有“上一段”，其相隔上限无意义，统一忽略。
  if (segmentIndex === 0 || value === null || value === undefined || value === '') return null;
  const gap = Number(value);
  if (!Number.isInteger(gap) || gap < 1) {
    throw new Error(`第 ${segmentIndex + 1} 段的相隔拍数须为不小于 1 的整数`);
  }
  return gap;
}

export function normalizeSegment(segment, segmentIndex = 0) {
  if (!segment || typeof segment !== 'object') throw new Error(`第 ${segmentIndex + 1} 段配置无效`);
  const rawMethods = segment.methods ?? segment.accepts ?? [];
  if (!Array.isArray(rawMethods)) throw new Error(`第 ${segmentIndex + 1} 段的得分方式必须是列表`);
  const methods = [...new Set(rawMethods)];
  if (methods.length === 0) throw new Error(`第 ${segmentIndex + 1} 段至少允许一种得分方式`);
  for (const method of methods) {
    if (!METHOD_IDS.includes(method)) throw new Error(`第 ${segmentIndex + 1} 段包含未知得分方式：${String(method)}`);
  }
  return Object.freeze({ methods: Object.freeze(methods), maxGap: normalizeGap(segment.maxGap, segmentIndex) });
}

// 接受数组形式的段列表或 { segments } 形式；返回规范化的冻结连段。
export function normalizeChain(chain) {
  const segments = Array.isArray(chain) ? chain : chain?.segments;
  if (!Array.isArray(segments)
      || segments.length < CHAIN_MIN_SEGMENTS
      || segments.length > CHAIN_MAX_SEGMENTS) {
    throw new Error('每条连段须由二至四段组成');
  }
  return Object.freeze({
    segments: Object.freeze(segments.map((segment, index) => normalizeSegment(segment, index))),
  });
}

export function normalizeChains(chains) {
  if (!Array.isArray(chains) || chains.length !== 2) throw new Error('须为每侧各定一条连段');
  return Object.freeze(chains.map(normalizeChain));
}

export function chainAcceptsAny(chain, method) {
  return chain.segments.some(segment => segment.methods.includes(method));
}

// 教练预置的两条示范连段，保证四种方式都可能被各段接受。
export const DEFAULT_CHAINS = Object.freeze([
  normalizeChain([
    { methods: ['probe', 'drive'] },
    { methods: ['priority', 'exit'], maxGap: 3 },
    { methods: ['probe', 'drive', 'priority', 'exit'], maxGap: 4 },
  ]),
  normalizeChain([
    { methods: ['probe'] },
    { methods: ['drive', 'priority'], maxGap: 2 },
    { methods: ['exit'], maxGap: 3 },
    { methods: ['probe', 'drive', 'priority'] },
  ]),
]);

export function beatSequence(path) {
  return path.map(assignment => assignment.beat);
}

// 同拍多条成立时的逐段比较：从第一段起找第一个拍号不同的段，拍号较早者优先。
// 全部公共段相同则短序列优先（正常终局中两条末段同为获胜拍，不会走到这里）。
export function compareBeatSequences(a, b) {
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return a.length - b.length;
}

export function comparePaths(pathA, pathB) {
  return compareBeatSequences(beatSequence(pathA), beatSequence(pathB));
}

function canonicalPath(paths) {
  if (paths.length === 0) return null;
  return paths.slice().sort(comparePaths)[0];
}

// 枚举候选成绩能够排成的全部前缀路径。
// 约束：拍次严格先后不同；方式属于该段允许列表；整条路径内方式不重复；
// 相邻段拍差不超过后一段的 maxGap；对手切断拍以前的成绩一律不可用。
function enumeratePaths(chain, candidates, cutBeat) {
  const segments = chain.segments;
  const usable = candidates.filter(candidate => candidate.beat >= cutBeat);
  const paths = [];
  const path = [];
  const usedMethods = new Set();

  const walk = (startIndex) => {
    if (path.length > 0) paths.push(path.slice());
    if (path.length === segments.length) return;
    const segment = segments[path.length];
    const previous = path.at(-1);
    for (let i = startIndex; i < usable.length; i += 1) {
      const candidate = usable[i];
      if (previous && candidate.beat <= previous.beat) continue;
      if (!segment.methods.includes(candidate.method)) continue;
      if (usedMethods.has(candidate.method)) continue;
      if (segment.maxGap !== null && previous && candidate.beat - previous.beat > segment.maxGap) continue;
      path.push({ segment: path.length, beat: candidate.beat, method: candidate.method });
      usedMethods.add(candidate.method);
      walk(i + 1);
      usedMethods.delete(candidate.method);
      path.pop();
    }
  };
  walk(0);
  return paths;
}

// 长度为 k 的前缀能否在“下一拍”仍满足第 k+1 段的间隔上限。
// now 为刚结算完的实拍序号 t；下一个可用拍为 t+1，故 t+1 - lastBeat <= maxGap 时窗口未过。
export function prefixStillOpen(chain, path, now) {
  if (path.length === 0) return true;
  const nextSegment = chain.segments[path.length];
  if (!nextSegment) return false;
  if (nextSegment.maxGap === null) return true;
  const lastBeat = path.at(-1).beat;
  return now + 1 - lastBeat <= nextSegment.maxGap;
}

// 终局择优：在所有已完整的连段中，按逐段拍号比较保留第一条不同段上拍号较早者。
// progress 为两侧 evaluateProgress 的结果数组。
export function selectChainWinner(progress, beat) {
  const completeSides = [0, 1].filter(side => progress[side].complete);
  if (completeSides.length === 0) return null;
  const ranked = completeSides
    .map(side => ({ side, beats: beatSequence(progress[side].path) }))
    .sort((a, b) => compareBeatSequences(a.beats, b.beats));
  return {
    side: ranked[0].side,
    beat,
    tie: completeSides.length > 1,
    beats: [0, 1].map(side => (progress[side].complete ? beatSequence(progress[side].path) : null)),
    paths: [0, 1].map(side => (progress[side].complete
      ? progress[side].path.map(assignment => ({ ...assignment }))
      : null)),
    comparison: completeSides.length > 1
      ? compareBeatSequences(beatSequence(progress[0].path), beatSequence(progress[1].path))
      : null,
  };
}

// 依据截至 now 拍的全部己方有效成绩，计算该侧当前的连段进度。
// 返回 { connected, complete, path, completionBeat, cutBeat, candidates }。
// 未完成时：在未被切断且下一一段间隔窗口仍开着的前缀中取最长；同长取拍号序列最早的规范路径。
export function evaluateProgress(chain, candidates, cutBeat = 0, now = candidates.at(-1)?.beat ?? 0) {
  const snapshot = candidates.map(candidate => ({ ...candidate }));
  const paths = enumeratePaths(chain, snapshot, cutBeat);
  const fullPaths = paths.filter(path => path.length === chain.segments.length);
  if (fullPaths.length > 0) {
    const path = canonicalPath(fullPaths);
    return {
      connected: chain.segments.length,
      complete: true,
      path: path.map(assignment => ({ ...assignment })),
      completionBeat: path.at(-1).beat,
      cutBeat,
      candidates: snapshot,
    };
  }
  const openPaths = paths.filter(path => prefixStillOpen(chain, path, now));
  const longest = openPaths.reduce((max, path) => Math.max(max, path.length), 0);
  const path = canonicalPath(openPaths.filter(candidatePath => candidatePath.length === longest)) ?? [];
  return {
    connected: longest,
    complete: false,
    path: path.map(assignment => ({ ...assignment })),
    completionBeat: null,
    cutBeat,
    candidates: snapshot,
  };
}
