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
import { computeReport } from './engine.js';

export async function analyzeMatch({ matchId }) {
  const match = db.findMatchById(matchId);
  if (!match) return;

  db.updateMatch(matchId, { status: 'analyzing' });

  try {
    const source = await resolveSource(match.videoUrl);
    const frames = await extractFrames(source);

    // ---- 待接入的计算机视觉模块（占位调用）----
    // const cvEvents = await detectPlayersAndDisc(frames);
    // const events   = [...(match.events || []), ...cvEvents];
    const events = match.events || [];

    let report;
    let engine;
    if (events.length) {
      // 已有事件流（标注 / 外部工具 / 后续 CV）→ 走事件引擎计算真实统计
      report = computeReport(events);
      engine = 'event-engine';
    } else {
      // 暂无可分析事件：保留空报告，等待识别或人工回写
      report = computeReport([]);
      engine = 'stub';
    }

    db.updateMatch(matchId, { ...report, frameCount: frames.length, engine, status: 'done' });
    console.log(`[analyzer] match ${matchId} report written (${engine}, ${events.length} events)`);
  } catch (err) {
    db.updateMatch(matchId, { status: 'failed', error: err.message });
    console.error(`[analyzer] match ${matchId} failed:`, err);
  }
}
