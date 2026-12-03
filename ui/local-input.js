import { advance } from '../domain/advance.js';
import { opponentAction } from '../domain/opponent.js';
export function localExchange(session, player) {
  if (session.cursor !== session.frames.length - 1) return;
  const state = session.frames.at(-1).state;
  const opponent = opponentAction(state);
  const { next, event } = advance(state, player, opponent);
  session.commands.push([player, opponent]);
  session.frames.push({ state:next, event });
  session.cursor += 1;
}
