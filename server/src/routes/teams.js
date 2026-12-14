import { Router } from 'express';
import * as db from '../db.js';
import { aggregateTeam } from '../stats.js';

const router = Router();

router.get('/', (_req, res) => {
  const matches = db.listMatches();
  const teams = Object.values(db.load().teams).map((t) => ({
    ...t,
    stats: aggregateTeam(t.id, matches),
  }));
  res.json({ teams });
});

router.get('/:id', (req, res) => {
  const team = db.findTeamById(req.params.id);
  if (!team) return res.status(404).json({ error: 'team not found' });
  const matches = db.listMatches(team.id).map((m) => ({
    id: m.id,
    videoUrl: m.videoUrl,
    status: m.status,
    opponent: m.teamA === team.id ? m.teamB : m.teamA,
    scoreFor: m.teamA === team.id ? m.scoreA : m.scoreB,
    scoreAgainst: m.teamA === team.id ? m.scoreB : m.scoreA,
    passes: m.teamA === team.id ? m.passesA : m.passesB,
    completions: m.teamA === team.id ? m.completionsA : m.completionsB,
    tactics: m.teamA === team.id ? m.tacticsA : m.tacticsB,
    players: m.teamA === team.id ? m.playersA : m.playersB,
    createdAt: m.createdAt,
  }));
  res.json({ team, stats: aggregateTeam(team.id, db.listMatches()), matches });
});

export default router;
