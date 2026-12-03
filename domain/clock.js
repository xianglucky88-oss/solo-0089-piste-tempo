export function nextTick(tick) { return tick + 1; }
export function remaining(state) { return state.rules.ticks - state.tick; }
