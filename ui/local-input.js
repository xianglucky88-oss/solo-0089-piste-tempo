import { advance } from '../domain/advance.js';
import { advanceChain } from '../domain/chain-match.js';
import { opponentAction } from '../domain/opponent.js';
export function localExchange(session, player) {
  if (session.cursor !== session.frames.length - 1) return;
  const state = session.frames.at(-1).state;
  const opponent = opponentAction(state);
  const step = session.mode === 'chain' ? advanceChain : advance;
  const { next, event } = step(state, player, opponent);
  session.commands.push([player, opponent]);
  session.frames.push({ state: next, event });
  session.cursor += 1;
}
