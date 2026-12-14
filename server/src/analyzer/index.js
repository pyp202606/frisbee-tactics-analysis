/**
 * 比赛分析流水线（骨架）。
 *
 * 阶段：
 *  1. resolveSource  解析视频链接 / 上传文件
 *  2. extractFrames  抽帧
 *  3. detectPlayers  识别双方球员与号码（CV，待接入）
 *  4. trackDisc      追踪飞盘、判断传盘 / 接盘 / 失误（CV，待接入）
 *  5. inferTactics   根据跑位聚类识别所用战术（规则或模型，待接入）
 *  6. writeReport   汇总写入比赛记录，聚合进两队数据库
 *
 * 当前 engine='stub'：只把状态置为 done，统计字段为 0 / 空，
 * 用于打通「提交链接 → 建队 → 入队 → 回写」的完整链路。
 */
import * as db from '../db.js';
import { resolveSource, extractFrames } from './extract.js';

export async function analyzeMatch({ matchId }) {
  const match = db.findMatchById(matchId);
  if (!match) return;

  db.updateMatch(matchId, { status: 'analyzing' });

  try {
    const source = await resolveSource(match.videoUrl);
    const frames = await extractFrames(source);

    // ---- 待接入的计算机视觉模块（占位调用）----
    // const playersA = await detectPlayers(frames, 'A');
    // const playersB = await detectPlayers(frames, 'B');
    // const events   = await trackDisc(frames);
    // const tactics  = await inferTactics(frames, events);
    const playersA = [];
    const playersB = [];
    const tacticsA = [];
    const tacticsB = [];

    const report = {
      scoreA: match.scoreA,
      scoreB: match.scoreB,
      passesA: 0,
      completionsA: 0,
      passesB: 0,
      completionsB: 0,
      playersA,
      playersB,
      tacticsA,
      tacticsB,
      frameCount: frames.length,
      engine: 'stub',
    };

    db.updateMatch(matchId, { ...report, status: 'done' });
    console.log(`[analyzer] match ${matchId} stub report written`);
  } catch (err) {
    db.updateMatch(matchId, { status: 'failed', error: err.message });
    console.error(`[analyzer] match ${matchId} failed:`, err);
  }
}
