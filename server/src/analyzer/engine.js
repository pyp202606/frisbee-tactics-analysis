/**
 * 事件驱动分析引擎（真实统计计算）。
 *
 * 输入：原始比赛事件流 events。CV 识别模块或外部标注工具产出事件后，
 * 本引擎负责汇总双方传盘成功率、球员累计数据与所用战术。
 *
 * 事件格式 Event：
 *  { type: 'point',  side: 'A'|'B' }                       得分一分
 *  { type: 'pass',   side, player, target, outcome, tactic }
 *      outcome: 'complete' | 'drop'；tactic: 战术名（可选）
 *  { type: 'catch',  side, player }                        接盘
 *  { type: 'assist',  side, player }                        助攻
 *  { type: 'drop',   side, player }                        个人失误/掉盘
 *  { type: 'turnover', side }                              失误回合（参考）
 */

const SIDES = ['A', 'B'];

function emptyPlayer(name) {
  return {
    name,
    catches: 0,
    drops: 0,
    assists: 0,
    throwAttempts: 0,
    throwCompletions: 0,
    usage: 0,
  };
}

export function computeReport(events = []) {
  const passes = { A: 0, B: 0 };
  const completions = { A: 0, B: 0 };
  const points = { A: 0, B: 0 };
  const tactics = { A: [], B: [] };
  const players = { A: new Map(), B: new Map() };

  const getPlayer = (side, name) => {
    const key = (name || '').trim() || '未标注';
    if (!players[side].has(key)) players[side].set(key, emptyPlayer(key));
    return players[side].get(key);
  };

  for (const e of events) {
    const side = e.side;
    if (!SIDES.includes(side)) continue;

    switch (e.type) {
      case 'point':
        points[side] += 1;
        break;

      case 'pass': {
        passes[side] += 1;
        const thrower = getPlayer(side, e.player);
        thrower.throwAttempts += 1;
        thrower.usage += 1;
        if (e.outcome === 'complete') {
          completions[side] += 1;
          thrower.throwCompletions += 1;
          if (e.target) getPlayer(side, e.target).catches += 1;
        } else if (e.target) {
          getPlayer(side, e.target).drops += 1;
        }
        if (e.tactic) tactics[side].push(e.tactic);
        break;
      }

      case 'catch':
        getPlayer(side, e.player).catches += 1;
        break;

      case 'assist':
        getPlayer(side, e.player).assists += 1;
        break;

      case 'drop':
        getPlayer(side, e.player).drops += 1;
        break;

      case 'turnover':
        // 失误回合仅作参考，不计入传盘尝试；可在后续版本统计防守压力。
        break;

      default:
        break;
    }
  }

  const toPlayers = (side) =>
    [...players[side].values()].map((p) => ({
      ...p,
      throwRate: p.throwAttempts ? p.throwCompletions / p.throwAttempts : null,
    }));

  return {
    scoreA: points.A || null,
    scoreB: points.B || null,
    passesA: passes.A,
    completionsA: completions.A,
    passesB: passes.B,
    completionsB: completions.B,
    playersA: toPlayers('A'),
    playersB: toPlayers('B'),
    tacticsA: tactics.A,
    tacticsB: tactics.B,
  };
}
