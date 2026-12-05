import { readRecord, record, recordChain } from '../domain/record.js';
export async function openReplay(file) {
  if (!file || file.size > 20000) throw new Error('录像文件过大或为空');
  const item = readRecord(JSON.parse(await file.text()));
  return { ...item, cursor: item.frames.length - 1 };
}
export function saveReplay(session) {
  const payload = session.mode === 'chain'
    ? recordChain(session.chains, session.commands, session.preset ?? 'sprint')
    : record(session.preset, session.commands);
  const href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = session.mode === 'chain' ? 'piste-chain.json' : 'piste-exchanges.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
