// the big numbers on the page = the sum of every node
const { NODES, getJson } = require('./_lib');
module.exports = async (req, res) => {
  const all = (await Promise.all(NODES.map(u => getJson(`${u}/api/stats`, { timeout: 5000 }).catch(() => null)))).filter(Boolean);
  if (!all.length) return res.status(503).json({ ok: false });
  const sum = k => all.reduce((a, s) => a + (+s[k] || 0), 0);
  const days = new Map(), top = new Map();
  for (const s of all) {
    for (const d of s.days || []) { const x = days.get(d.d) || { d: d.d, cmds: 0, msgs: 0, paired: 0, online: 0 }; for (const k of ['cmds', 'msgs', 'paired', 'online']) x[k] += +d[k] || 0; days.set(d.d, x); }
    for (const t of s.top || []) top.set(t.name, (top.get(t.name) || 0) + (+t.count || 0));
  }
  const avgs = all.filter(s => s.avgMs);
  res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=10').json({
    ok: true, version: all[0].version, uptime: Math.max(...all.map(s => +s.uptime || 0)),
    paired: sum('paired'), online: sum('online'), commands: sum('commands'), messages: sum('messages'),
    since: Math.min(...all.map(s => +s.since || Date.now())),
    avgMs: avgs.length ? Math.round(avgs.reduce((a, s) => a + s.avgMs, 0) / avgs.length) : 0,
    top: [...top].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count })),
    days: [...days.values()].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-14), now: Date.now(),
  });
};
