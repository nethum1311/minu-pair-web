const { NODES } = require('./_lib');
module.exports = async (req, res) => {
  for (const u of NODES) {
    try {
      const r = await fetch(`${u}/logo.png`, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
      if (r.ok) { res.setHeader('Content-Type', 'image/png'); res.setHeader('Cache-Control', 'public, s-maxage=86400, max-age=3600'); return res.send(Buffer.from(await r.arrayBuffer())); }
    } catch { /* next node */ }
  }
  res.redirect(302, 'https://files.catbox.moe/q45ci3.png');
};
