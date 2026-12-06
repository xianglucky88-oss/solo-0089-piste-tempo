import { actions } from '../domain/actions.js';
import { legalActions } from '../domain/legal-actions.js';
import { players } from './names.js';

// 借支被拒后的还款检验：逐拍选择要尝试的合法步法，展示能阻止偿清的合法对手应对
export function drawExplorer(container, explorer, handlers) {
  container.replaceChildren();
  if (!explorer || !explorer.steps.length) return;
  const seat = explorer.seat;
  const head = document.createElement('p');
  head.className = 'explorer-head';
  head.textContent = '还款检验 · 选择你要尝试的步法，查看对手能阻止还清的合法应对';
  container.append(head);
  for (const step of explorer.steps) {
    const line = document.createElement('p');
    line.className = 'explorer-line';
    const loan = step.next.loan;
    line.textContent = `第 ${step.tick + 1} 拍 · ${players[seat]} ${actions[step.my].label}${step.borrowed ? '（借支）' : ''} / ${players[1 - seat]} ${actions[step.their].label} → 欠 ${loan.debt} 点 · 体力 ${step.next.energy[seat]} · 格距 ${step.next.positions[1] - step.next.positions[0]}`;
    container.append(line);
  }
  const current = explorer.steps.at(-1).next;
  const loan = current.loan;
  if (explorer.note) {
    const note = document.createElement('p');
    note.className = 'explorer-note';
    note.textContent = explorer.note;
    container.append(note);
  }
  if (loan.debt > 0 && (current.tick > loan.due || current.outcome !== 'live')) {
    const end = document.createElement('p');
    end.className = 'explorer-note';
    end.textContent = `仍欠 ${loan.debt} 点 · ${current.outcome !== 'live' ? '比赛已结束' : '三拍期限已过'} · ${players[seat]}判负`;
    container.append(end);
  } else {
    const prompt = document.createElement('p');
    prompt.textContent = `欠 ${loan.debt} 点 · 剩 ${loan.due - current.tick + 1} 拍可还 · 尝试步法：`;
    container.append(prompt);
    const row = document.createElement('div');
    row.className = 'explorer-moves';
    for (const id of legalActions(current, seat)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = actions[id].label;
      button.onclick = () => handlers.tryMove(id);
      row.append(button);
    }
    container.append(row);
  }
  const tools = document.createElement('div');
  tools.className = 'explorer-tools';
  const undo = document.createElement('button');
  undo.type = 'button';
  undo.textContent = '撤回一步';
  undo.disabled = explorer.steps.length <= 1;
  undo.onclick = handlers.undo;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '关闭检验';
  close.onclick = handlers.close;
  tools.append(undo, close);
  container.append(tools);
}
