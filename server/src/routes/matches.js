import { Router } from 'express';
import * as db from '../db.js';
import { newMatch } from '../models.js';
import { enqueue } from '../queue.js';
import { newId } from '../models.js';
import { computeReport } from '../analyzer/engine.js';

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
