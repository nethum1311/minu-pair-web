// ============================================================
//  MINU XMD pair web - shared helpers (runs on Vercel, server side only)
//  Settings come from api/_config.js (or Vercel env vars NODES / GATEWAY_KEY, which win if set)
//  e.g. NODES=https://bot1.herokuapp.com,https://bot2.herokuapp.com,...   (order = the order nodes get filled)
//               GATEWAY_KEY=<same secret as on every Heroku node>
// ============================================================
const CFG = require('./_config');
const NODES = (process.env.NODES || (CFG.NODES || []).join(',')).split(',').map(s => s.trim().replace(/\/+$/, '')).filter(u => /^https?:\/\//i.test(u));
const KEY = process.env.GATEWAY_KEY || CFG.GATEWAY_KEY || '';
const FAST = 4000;

async function getJson(url, { timeout = FAST, headers } = {}) {
  const r = await fetch(url, { headers: { 'x-gw-key': KEY, ...(headers || {}) }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

// ---- how full is every node? (cached a few seconds inside a warm function) ----
let capCache = { at: 0, data: null };
async function capacities(force) {
  if (!force && capCache.data && Date.now() - capCache.at < 5000) return capCache.data;
  const data = await Promise.all(NODES.map((url, i) => getJson(`${url}/code/capacity`)
    .then(d => ({ i, url, up: true, used: +d.used || 0, online: +d.online || 0, max: +d.max || 0, full: d.full === true }))
    .catch(() => ({ i, url, up: false, used: 0, online: 0, max: 0, full: true }))));
  capCache = { at: Date.now(), data };
  return data;
}
const freeNodes = async force => (await capacities(force)).filter(n => n.up && !n.full);   // NODES order = fill order

// ---- which node already owns this number? ----
const owners = new Map();   // number -> node index
async function ownerOf(number) {
  if (owners.has(number)) return owners.get(number);
  const res = await Promise.all(NODES.map((url, i) => getJson(`${url}/code/owns?number=${number}`).then(d => (d.has ? i : -1)).catch(() => -1)));
  const idx = res.find(x => x >= 0);
  if (idx !== undefined) { owners.set(number, idx); if (owners.size > 1000) owners.delete(owners.keys().next().value); return idx; }
  return -1;
}
const setOwner = (number, i) => { owners.set(number, i); };

module.exports = { NODES, KEY, getJson, capacities, freeNodes, ownerOf, setOwner };
