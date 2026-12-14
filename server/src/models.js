/** 数据模型工厂：字段口径与前端保持一致。 */

export function newId(prefix) {
  return (
    prefix +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 6)
  );
}

/**
 * 比赛记录。
 * status: pending（已提交待分析）| analyzing（流水线处理中）| done（报告已写入）| failed
 * playersA / playersB: 球员统计数组，分析引擎产出后回填。
 */
export function newMatch({ videoUrl, teamA, teamB, note = '' }) {
  return {
    id: newId('m'),
    videoUrl: videoUrl || '',
    videoFile: '', // 上传到本地的视频文件路径（后端分析用）
    summary: null, // CV 管线回写的帧/人数/传盘等概要
    note,
    status: 'pending',
    teamA,
    teamB,
    scoreA: null,
    scoreB: null,
    passesA: 0,
    completionsA: 0,
    passesB: 0,
    completionsB: 0,
    playersA: [],
    playersB: [],
    tacticsA: [],
    tacticsB: [],
    events: [], // 原始事件流：pass / catch / drop / assist / turnover / point
    engine: null, // 'stub' | 'event-engine' | 'cv-pipeline' | 'manual-import'
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 球员单场统计。
 * catches 接盘次数 / drops 失误 / assists 助攻 / throwAttempts 传盘尝试 / throwCompletions 传盘成功
 * usage 出场或参与回合数；standout 由聚合层按综合分标记。
 */
export function newPlayerStat({
  name,
  catches = 0,
  drops = 0,
  assists = 0,
  throwAttempts = 0,
  throwCompletions = 0,
  usage = 0,
}) {
  return {
    name,
    catches,
    drops,
    assists,
    throwAttempts,
    throwCompletions,
    usage,
  };
}
