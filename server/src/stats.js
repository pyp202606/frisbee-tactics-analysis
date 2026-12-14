/** 统计聚合：传盘成功率、球员累计数据、突出队员排名。 */

export function completionRate(passes, completions) {
  if (!passes) return null;
  return completions / passes;
}

export function formatRate(rate) {
  return rate == null ? null : Number((rate * 100).toFixed(1));
}

/** 汇总一支队伍在所有已完成比赛中的数据。 */
export function aggregateTeam(teamId, matches) {
  const mine = matches.filter((m) => m.status === 'done' && (m.teamA === teamId || m.teamB === teamId));
  let passes = 0;
  let completions = 0;
  let wins = 0;
  let draws = 0;
  let decided = 0;

  const playerMap = new Map();

  for (const m of mine) {
    const isA = m.teamA === teamId;
    passes += isA ? m.passesA : m.passesB;
    completions += isA ? m.completionsA : m.completionsB;
    const scoreFor = isA ? m.scoreA : m.scoreB;
    const scoreAgainst = isA ? m.scoreB : m.scoreA;
    if (scoreFor != null && scoreAgainst != null) {
      decided += 1;
      if (scoreFor > scoreAgainst) wins += 1;
      else if (scoreFor === scoreAgainst) draws += 1;
    }
    const players = isA ? m.playersA : m.playersB;
    for (const p of players || []) {
      const agg = playerMap.get(p.name) || {
        name: p.name,
        catches: 0,
        drops: 0,
        assists: 0,
        throwAttempts: 0,
        throwCompletions: 0,
        usage: 0,
        matches: 0,
      };
      agg.catches += p.catches || 0;
      agg.drops += p.drops || 0;
      agg.assists += p.assists || 0;
      agg.throwAttempts += p.throwAttempts || 0;
      agg.throwCompletions += p.throwCompletions || 0;
      agg.usage += p.usage || 0;
      agg.matches += 1;
      playerMap.set(p.name, agg);
    }
  }

  const players = [...playerMap.values()].map((p) => ({
    ...p,
    throwRate: completionRate(p.throwAttempts, p.throwCompletions),
    // 综合分：接盘 + 助攻 - 失误，可按教练口径调整权重
    score: p.catches + p.assists * 2 - p.drops * 1.5,
  }));

  players.sort((a, b) => b.score - a.score);
  const top = players.slice(0, 3).map((p, i) => ({ ...p, standout: i < 3 }));

  return {
    matches: mine.length,
    passes,
    completions,
    rate: completionRate(passes, completions),
    wins,
    draws,
    losses: decided - wins - draws,
    players,
    topPlayers: top,
  };
}
