/**
 * JSON 文件持久层（骨架）。
 * 生产环境可替换为 SQLite / PostgreSQL / MongoDB：
 * 只需保持本文件导出的 read/write/find/create/update 接口不变，上层路由无需改动。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const EMPTY = { teams: {}, matches: {} };

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function read() {
  ensureDir();
  if (!fs.existsSync(DB_FILE)) return structuredClone(EMPTY);
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...structuredClone(EMPTY), ...parsed };
  } catch {
    return structuredClone(EMPTY);
  }
}

function write(db) {
  ensureDir();
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

let cache = read();

export function load() {
  return cache;
}

export function persist() {
  write(cache);
}

/* ---------- 队伍 ---------- */
export function findTeamById(id) {
  return cache.teams[id] || null;
}

export function findTeamByName(name) {
  const norm = (name || '').trim().toLowerCase();
  return Object.values(cache.teams).find((t) => t.name.toLowerCase() === norm) || null;
}

export function createTeam(team) {
  cache.teams[team.id] = team;
  persist();
  return team;
}

export function upsertTeam({ id, name, nameEn = '', color = '#56ccf2' }) {
  const existing = findTeamByName(name);
  if (existing) return existing;
  const team = {
    id: id || slugify(name),
    name: name.trim(),
    nameEn,
    color,
    createdAt: new Date().toISOString(),
  };
  return createTeam(team);
}

/* ---------- 比赛 ---------- */
export function findMatchById(id) {
  return cache.matches[id] || null;
}

export function createMatch(match) {
  cache.matches[match.id] = match;
  persist();
  return match;
}

export function updateMatch(id, patch) {
  const m = cache.matches[id];
  if (!m) return null;
  Object.assign(m, patch, { updatedAt: new Date().toISOString() });
  persist();
  return m;
}

export function deleteMatch(id) {
  if (!cache.matches[id]) return false;
  delete cache.matches[id];
  persist();
  return true;
}

export function listMatches(teamId) {
  return Object.values(cache.matches)
    .filter((m) => !teamId || m.teamA === teamId || m.teamB === teamId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'team';
}
