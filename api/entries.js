const { Redis } = require('@upstash/redis');

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

const KEY = 'journal';
const FIELDS = ['who','mat','code','date','status','comp','proc','tc','thh','thr','res','nt'];

function clean(src) {
  const o = {};
  FIELDS.forEach((k) => {
    if (src && src[k] != null) o[k] = String(src[k]).slice(0, 5000);
  });
  return o;
}
const parse = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const all = (await redis.hgetall(KEY)) || {};
      return res.status(200).json(Object.values(all).map(parse));
    }
    if (req.method === 'POST') {
      const rec = clean(req.body);
      rec.id = globalThis.crypto.randomUUID();
      rec.created = Date.now();
      await redis.hset(KEY, { [rec.id]: rec });
      return res.status(200).json(rec);
    }
    if (req.method === 'PATCH') {
      const { id, patch } = req.body || {};
      const cur = id ? await redis.hget(KEY, id) : null;
      if (!cur) return res.status(404).json({ error: 'not found' });
      const next = Object.assign({}, parse(cur), clean(patch));
      await redis.hset(KEY, { [id]: next });
      return res.status(200).json(next);
    }
    if (req.method === 'DELETE') {
      const id = req.query.id;
      if (id) await redis.hdel(KEY, id);
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
};
