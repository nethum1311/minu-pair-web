// Every  /code/...  request from the page lands here and is forwarded to the right Heroku node.
//  - new number            -> first node (NODES order) that still has a free slot
//  - number already paired -> the node that owns it (pair code, settings, login, AI panel ... all work)
//  - QR login              -> the QR id carries the node number ("2.abc123") so polling reaches the same node
const { NODES, KEY, capacities, freeNodes, ownerOf, setOwner } = require('./_lib');

const ipOf = req => String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || '').trim().slice(0, 64);

async function forward(req, res, nodeIdx, path, query, body, rewriteId) {
  const qs = new URLSearchParams(query).toString();
  const headers = { 'x-gw-key': KEY, 'x-real-ip': ipOf(req), 'Content-Type': 'application/json' };
  for (const h of ['x-session-token', 'x-admin-key']) if (req.headers[h]) headers[h] = req.headers[h];
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const r = await fetch(`${NODES[nodeIdx]}/code${path}${qs ? '?' + qs : ''}`, {
    method: req.method, headers, body: hasBody ? JSON.stringify(body || {}) : undefined, signal: AbortSignal.timeout(50000),
  });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = { error: text.slice(0, 200) || 'Bad answer from the bot server' }; }
  if (r.ok && rewriteId && data && data.id) data.id = `${nodeIdx}.${data.id}`;
  return { status: r.status, data };
}
const send = (res, status, data) => res.status(status).setHeader('Cache-Control', 'no-store').json(data);

module.exports = async (req, res) => {
  try {
    if (!NODES.length || !KEY) return send(res, 500, { error: 'Pair web is not configured (NODES / GATEWAY_KEY missing).' });
    const path = String(req.query.__p || '/').replace(/\/{2,}/g, '/') || '/';
    const query = { ...req.query }; delete query.__p;
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    // QR follow-ups: "<node>.<id>"
    if (path === '/qr/poll' || path === '/qr/cancel') {
      const m = /^(\d+)\.(.+)$/.exec(String(query.id || ''));
      if (!m || !NODES[+m[1]]) return send(res, 404, { error: 'QR expired. Start again.' });
      const r = await forward(req, res, +m[1], path, { ...query, id: m[2] }, body);
      return send(res, r.status, r.data);
    }

    // helper: try free nodes one by one (a node can fill up a second before we ask it)
    const placeNew = async (num, rewriteId) => {
      let last = null;
      for (const n of await freeNodes()) {
        const r = await forward(req, res, n.i, path, query, body, rewriteId);
        if (r.status === 503) { last = r; continue; }
        if (num && r.status < 400) setOwner(num, n.i);
        return r;
      }
      await freeNodes(true);
      return last || { status: 503, data: { error: 'All bot servers are full right now 😔 Please try again later.' } };
    };

    if (path === '/qr/start') { const r = await placeNew(null, true); return send(res, r.status, r.data); }

    const num = String(query.number ?? body.number ?? '').replace(/\D/g, '');
    if (num.length >= 9 && num.length <= 15) {
      const owner = await ownerOf(num);
      if (owner >= 0) { const r = await forward(req, res, owner, path, query, body); return send(res, r.status, r.data); }
      if (path === '/') { const r = await placeNew(num); return send(res, r.status, r.data); }   // brand-new number
    }
    // anything else (no number / number paired nowhere): the first live node answers
    const up = (await capacities()).filter(n => n.up);
    const target = up.length ? up[0].i : 0;
    const r = await forward(req, res, target, path, query, body);
    return send(res, r.status, r.data);
  } catch (e) {
    console.error('gateway:', e && e.message);
    return send(res, 502, { error: 'Could not reach the bot server. Try again in a moment.' });
  }
};
