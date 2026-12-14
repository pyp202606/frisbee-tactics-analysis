import express, { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as db from '../db.js';
import { newMatch } from '../models.js';
import { enqueue } from '../queue.js';
import { newId } from '../models.js';
import { computeReport } from '../analyzer/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const router = Router();

function normalizeTeam(input) {
  if (!input) return null;
  if (typeof input === 'string') return { name: input };
  return { name: input.name || '', nameEn: input.nameEn || '', color: input.color || '' };
}

/**
 * 提交一场比赛：粘贴视频链接 + 双方队名。
 * 队伍不存在则自动建库；已存在则把后续分析结果并入该队记录。
 * 比赛立即入队，由分析流水线异步处理。
 */
router.post('/', (req, res) => {
  const { videoUrl = '', note = '', teamA, teamB, events } = req.body || {};
  const a = normalizeTeam(teamA);
  const b = normalizeTeam(teamB);

  if (!a?.name || !b?.name) return res.status(400).json({ error: 'teamA 与 teamB 的队名必填' });
  if (a.name.trim().toLowerCase() === b.name.trim().toLowerCase()) {
    return res.status(400).json({ error: '双方队伍不能同名' });
  }

  const teamRecA = db.upsertTeam(a);
  const teamRecB = db.upsertTeam(b);

  const match = db.createMatch(
    newMatch({
      videoUrl,
      note,
      teamA: teamRecA.id,
      teamB: teamRecB.id,
    }),
  );
  if (Array.isArray(events) && events.length) {
    match.events = events;
    db.updateMatch(match.id, { events });
  }

  enqueue({ id: newId('j'), matchId: match.id, type: 'analyze-match' });

  res.status(201).json({ match });
});

router.get('/', (req, res) => {
  res.json({ matches: db.listMatches(req.query.team) });
});

router.get('/:id', (req, res) => {
  const match = db.findMatchById(req.params.id);
  if (!match) return res.status(404).json({ error: 'match not found' });
  res.json({ match });
});

/** 修改一场比赛的比分 / 传盘数据 / 战术 / 链接。 */
router.put('/:id', (req, res) => {
  const match = db.findMatchById(req.params.id);
  if (!match) return res.status(404).json({ error: 'match not found' });
  const { events, teamA, teamB, createdAt, ...patch } = req.body || {};
  const updated = db.updateMatch(match.id, patch);
  res.json({ match: updated });
});

/** 撤销 / 删除一场比赛，同时清除两队聚合中的对应记录。 */
router.delete('/:id', (req, res) => {
  const ok = db.deleteMatch(req.params.id);
  if (!ok) return res.status(404).json({ error: 'match not found' });
  res.json({ ok: true });
});

/**
 * 追加原始事件流（传盘 / 接盘 / 失误 / 助攻 / 得分），
 * 立即用事件引擎重算报告并回写两队聚合。
 */
router.post('/:id/events', (req, res) => {
  const match = db.findMatchById(req.params.id);
  if (!match) return res.status(404).json({ error: 'match not found' });
  const events = Array.isArray(req.body?.events) ? req.body.events : [];
  const merged = [...(match.events || []), ...events];
  const report = computeReport(merged);
  const engine = merged.length ? 'event-engine' : 'stub';
  const updated = db.updateMatch(match.id, { events: merged, ...report, engine, status: 'done' });
  res.json({ match: updated });
});

/**
 * 上传比赛视频文件，入队交给 CV 原型分析。
 * Body 为视频原始字节（Content-Type: video/mp4 等）。
 */
router.post('/:id/video', express.raw({ type: 'video/*', limit: '50mb' }), (req, res) => {
  const match = db.findMatchById(req.params.id);
  if (!match) return res.status(404).json({ error: 'match not found' });
  if (!req.body || !req.body.length) return res.status(400).json({ error: 'empty video body' });

  const ext = (req.headers['content-type'] || '').includes('quicktime') ? 'mov' : 'mp4';
  const file = path.join(UPLOAD_DIR, `${match.id}.${ext}`);
  fs.writeFileSync(file, req.body);

  db.updateMatch(match.id, { videoFile: file, status: 'pending' });
  enqueue({ id: newId('j'), matchId: match.id, type: 'analyze-video' });
  res.json({ match: db.findMatchById(match.id) });
});

/**
 * 分析引擎 / 外部工具回写报告。
 * body: { scoreA, scoreB, passesA, completionsA, passesB, completionsB,
 *         playersA, playersB, tacticsA, tacticsB, engine }
 */
router.post('/:id/report', (req, res) => {
  const match = db.findMatchById(req.params.id);
  if (!match) return res.status(404).json({ error: 'match not found' });

  const patch = { status: 'done', ...req.body };
  const updated = db.updateMatch(match.id, patch);
  res.json({ match: updated });
});

export default router;
