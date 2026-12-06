import { readRecord, record } from '../domain/record.js';
export async function openReplay(file) {
  if (!file || file.size > 12000) throw new Error('录像文件过大或为空');
  const item = readRecord(JSON.parse(await file.text()));
  return { ...item, cursor: item.frames.length - 1 };
}
export function saveReplay(session) {
  const href = URL.createObjectURL(new Blob([JSON.stringify(record(session.preset, session.commands, session.seat ?? 0), null, 2)], {type:'application/json'}));
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = 'piste-exchanges.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
