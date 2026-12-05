export const players = ['你', '对手'];
export const outcomes = { live: '交锋中', draw: '平局', left: '你赢了', right: '对手获胜' };
export const reasons = { touch:'单灯得分', priority:'双灯按先机判分', double:'双灯互抵', cover:'封线挡住来点', empty:'没有亮灯', exit:'后退越线', mutualExit:'双方越线，原位重启' };
export const methodNames = {
  probe: '探点单灯',
  drive: '突进单灯',
  priority: '先机赢双灯',
  exit: '对手单侧出界',
};
export const methodShort = { probe: '探点', drive: '突进', priority: '先机', exit: '出界' };
