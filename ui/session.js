import { createCampaign } from '../domain/campaign.js';

// 界面会话 = 领域 campaign（统一时间线 + 阶段状态）加复盘游标。
export function freshSession(preset, settings = {}) {
  const session = createCampaign(preset, settings);
  session.cursor = 0;
  return session;
}
