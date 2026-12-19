const { capacities } = require('./_lib');
module.exports = async (req, res) => {
  try {
    const caps = await capacities();
    const nodes = caps.map(n => ({ name: `Node ${n.i + 1}`, up: n.up, used: n.used, online: n.online, max: n.max }));
    const live = nodes.filter(n => n.up), unlimited = live.some(n => !n.max);
    res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=10').json({
      ok: true, nodes, total: nodes.length, live: live.length,
      users: live.reduce((a, n) => a + n.used, 0), online: live.reduce((a, n) => a + n.online, 0),
      capacity: unlimited ? 0 : live.reduce((a, n) => a + n.max, 0),
      free: unlimited ? -1 : live.reduce((a, n) => a + Math.max(0, n.max - n.used), 0),
      freeNodes: live.filter(n => !n.max || n.used < n.max).length,
    });
  } catch { res.status(500).json({ ok: false }); }
};
