import { readRecord, record } from '../domain/record.js';
import { campaignToRecord } from '../domain/campaign.js';

export async function openReplay(file) {
  if (!file || file.size > 20000) throw new Error('录像文件过大或为空');
  let value;
  try {
    value = JSON.parse(await file.text());
  } catch {
    throw new Error('录像文件不是有效的 JSON');
  }
  const item = readRecord(value); // v1 普通录像与 v2 换侧加赛录像都在此校验/复原
  return { ...item, cursor: item.frames.length - 1 };
}

// 统一导出：读入的 v2 原样保存；现场会话按是否产生完整加赛导出 v2 或普通 v1。
export function sessionToRecord(session) {
  if (session?.version === 2 && Array.isArray(session.regulation) && session.playoff) {
    return { version: 2, preset: session.preset, regulation: session.regulation, playoff: session.playoff };
  }
  if (session?.kind === 'live') return campaignToRecord(session);
  return record(session.preset, session.commands ?? []);
}

export function saveReplay(session) {
  const data = sessionToRecord(session);
  const href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = data.version === 2 ? 'piste-playoff-record.json' : 'piste-exchanges.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
