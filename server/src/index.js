/**
 * 后端入口：Express REST API。
 * 启动：npm install && npm start（默认端口 3000，可用 PORT 环境变量覆盖）。
 */
import express from 'express';
import cors from 'cors';
import teamsRouter from './routes/teams.js';
import matchesRouter from './routes/matches.js';
import { registerProcessor } from './queue.js';
import { analyzeMatch, analyzeVideo } from './analyzer/index.js';

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

app.use(cors({ origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '2mb' }));

registerProcessor(async (job) => {
  if (job.type === 'analyze-match') await analyzeMatch(job);
  if (job.type === 'analyze-video') await analyzeVideo(job);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'frisbee-tactics-analysis', time: new Date().toISOString() });
});

app.use('/api/teams', teamsRouter);
app.use('/api/matches', matchesRouter);

app.use((_req, res) => res.status(404).json({ error: 'not found' }));

app.listen(PORT, HOST, () => {
  console.log(`[server] listening on http://${HOST}:${PORT}`);
});
