export const players = ['你', '对手'];
export const outcomes = { live: '交锋中', draw: '平局', left: '你赢了', right: '对手获胜' };
export const reasons = { touch:'单灯得分', priority:'双灯按先机判分', double:'双灯互抵', cover:'封线挡住来点', empty:'没有亮灯', exit:'后退越线', mutualExit:'双方越线，原位重启' };

// 统一时间线各阶段的中文名称。
export const phaseNames = {
  regulation: '正赛',
  playoff1: '换侧加赛 · 第一场（你站左）',
  playoff2: '换侧加赛 · 第二场（你站右）',
};

export const pairOutcomeText = { draw: '整对打平', player: '你赢下整对', computer: '对手赢下整对' };

// 物理侧 → 该帧中实际参赛者的称呼（加赛第二场玩家在物理右侧）。
export function sideParticipant(frame, side) {
  const playerSide = frame?.orientation === 'playerRight' ? 1 : 0;
  return side === playerSide ? '你' : '电脑';
}
