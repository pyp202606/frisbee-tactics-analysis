/**
 * 比赛分析流水线。
 *
 * 两种入口：
 *  - analyzeMatch：基于已有事件流（标注 / 外部工具 / CV 回写）经事件引擎统计。
 *  - analyzeVideo：调用 Python CV 原型（server/cv/detect.py）分析上传视频，
 *    产出传盘 / 失误事件后再交事件引擎汇总。
 *
 * CV 原型为启发式规则（背景差分 + 颜色阈值 + 最近邻追踪），精度有限，
 * 后续可替换为训练好的检测模型，接口事件格式保持不变。
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as db from '../db.js';
import { resolveSource, extractFrames } from './extract.js';
import { computeReport } from './engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DETECTOR = process.env.DETECTOR_PATH || path.join(__dirname, '..', '..', 'cv', 'detect.py');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';

function runDetector(videoFile) {
  return new Promise((resolve, reject) => {
    const py = spawn(PYTHON_BIN, [DETECTOR, videoFile, '--fps', '5'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    py.stdout.on('data', (d) => (out += d));
    py.stderr.on('data', (d) => (err += d));
    py.on('close', (code) => {
      if (code !== 0) return reject(new Error(err || `detector exited ${code}`));
      try {
        resolve(JSON.parse(out.trim().split('\n').pop()));
      } catch (e) {
        reject(new Error('detector output parse failed: ' + e.message));
      }
    });
  });
}

export async function analyzeMatch({ matchId }) {
  const match = db.findMatchById(matchId);
  if (!match) return;

  db.updateMatch(matchId, { status: 'analyzing' });
  try {
    await resolveSource(match.videoUrl);
    const events = match.events || [];
    const report = computeReport(events);
    const engine = events.length ? 'event-engine' : 'stub';
    db.updateMatch(matchId, { ...report, engine, status: 'done' });
    console.log(`[analyzer] match ${matchId} report (${engine}, ${events.length} events)`);
  } catch (err) {
    db.updateMatch(matchId, { status: 'failed', error: err.message });
    console.error(`[analyzer] match ${matchId} failed:`, err);
  }
}

export async function analyzeVideo({ matchId }) {
  const match = db.findMatchById(matchId);
  if (!match || !match.videoFile) return;

  db.updateMatch(matchId, { status: 'analyzing' });
  try {
    const cv = await runDetector(match.videoFile);
    const events = [...(match.events || []), ...(cv.events || [])];
    const report = computeReport(events);
    db.updateMatch(matchId, {
      ...report,
      events,
      summary: cv.summary || null,
      engine: 'cv-heuristic',
      status: 'done',
    });
    console.log(`[analyzer] match ${matchId} cv report (${events.length} events)`);
  } catch (err) {
    db.updateMatch(matchId, { status: 'failed', error: err.message });
    console.error(`[analyzer] match ${matchId} cv failed:`, err);
  }
}
