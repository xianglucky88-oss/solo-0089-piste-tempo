export const actions = Object.freeze({
  ready: { label: '蓄势', move: 0, cost: 0 },
  close: { label: '逼近', move: 1, cost: 1 },
  slip: { label: '拉开', move: -1, cost: 0 },
  touch: { label: '探点', move: 0, cost: 1, reach: 2 },
  drive: { label: '突进', move: 2, cost: 3, reach: 2 },
  cover: { label: '封线', move: 0, cost: 1 },
});
export const actionIds = Object.keys(actions);
