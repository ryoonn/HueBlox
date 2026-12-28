const STATUS = ['waiting', 'paid', 'processing', 'delivered', 'cancelled'];
const HOUR = 3600e3;
// Buyers have this long to pay. A late order reads as "expired", but the seller can still mark it as paid.
const PAY_TIME = HOUR;
const timed = o => {
  const left = o.created_at + PAY_TIME - Date.now();
  return o.status === 'waiting' ? { ...o, left, status: left > 0 ? 'waiting' : 'expired' } : o;
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const newCode = () => {
  const abc = 'ABCDEFGHJKMNPQRSTVWXYZ23456789', out = [];
  while (out.length < 10) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 240 && out.length < 10) out.push(abc[b % 30]);
  return 'HB-' + out.join('');
};

// Prices and payment names come from shop.js, so the buyer cannot send a made-up total.
const readShop = async (env, url) => {
  const text = await (await env.ASSETS.fetch(new URL('/shop.js', url))).text();
  return {
    prices: new Map([...text.matchAll(/\[\s*(\d+)\s*,\s*(\d+(?:\.\d+)?)\s*\]/g)].map(m => [+m[1], +m[2]])),
    payments: [...(text.match(/payments:\s*\[([^\]]*)\]/)?.[1] || '').matchAll(/'([^']+)'/g)].map(m => m[1]),
  };
};

// Tell the seller about a new order on Discord. A failed message never stops the order.
const notify = async (env, origin, o) => {
  const hook = (env.DISCORD_WEBHOOK || env['DISCORD_WEBHOOK.'] || '').trim();
  if (!/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/.test(hook)) return console.error('DISCORD_WEBHOOK is missing or not a webhook URL');
  const code = s => '`' + String(s).replace(/`/g, "'") + '`', robux = o.amount.toLocaleString('en-PH') + ' Robux', php = '₱' + o.total.toLocaleString('en-PH');
  const fields = [['Username', code(o.username)], ['Amount', robux], ['Total', php], ['Payment', o.pay]];
  if (o.contact) fields.push(['Contact', code(o.contact)]);
  const body = JSON.stringify({
    content: `New order: ${robux}, ${php}, ${o.pay}`,
    embeds: [{ title: 'Order ' + o.code, url: origin + '/admin', color: 0x735a9c, fields: fields.map(([name, value]) => ({ name, value, inline: true })), footer: { text: 'Not paid yet. The buyer has 1 hour. Check the money before you mark it as received.' } }],
    allowed_mentions: { parse: [] },
  });
  for (let i = 0; i < 2; i++) {
    const r = await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => null);
    if (r?.ok) return;
    console.error('Discord message failed', r?.status);
    if (r && r.status < 500 && r.status !== 429) return;
    await new Promise(done => setTimeout(done, 2000));
  }
};

const createOrder = async (req, env, ip, ctx) => {
  const b = await req.json().catch(() => null);
  const username = String(b?.username || ''), contact = String(b?.contact || '').trim().slice(0, 80);
  const shop = await readShop(env, req.url), total = shop.prices.get(b?.amount);
  if (!/^\w{3,20}$/.test(username) || total === undefined || !shop.payments.includes(b.pay)) return json({ error: 'Check the username, amount and payment.' }, 400);
  const now = Date.now();
  const recent = await env.DB.prepare('SELECT count(*) AS n FROM orders WHERE ip = ? AND created_at > ?').bind(ip, now - HOUR).first('n');
  if (recent >= 10) return json({ error: 'Too many orders from this connection.' }, 429);
  const code = newCode();
  await env.DB.prepare('INSERT INTO orders (code, username, amount, total, pay, contact, status, created_at, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(code, username, b.amount, total, b.pay, contact, 'waiting', now, ip).run();
  ctx.waitUntil(notify(env, new URL(req.url).origin, { code, username, amount: b.amount, total, pay: b.pay, contact }));
  return json({ code, amount: b.amount, total, pay: b.pay, status: 'waiting' }, 201);
};

// Admin session: a signed expiry time in an HttpOnly cookie. A new ADMIN_KEY ends every session.
const LOGIN_HOURS = 12;
const ready = env => env.ADMIN_KEY?.length >= 12;
const sign = async (env, text) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.ADMIN_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('session:' + text)))].map(b => b.toString(16).padStart(2, '0')).join('');
};
const cookie = (value, age) => `hb_admin=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
const loggedIn = async (req, env) => {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)hb_admin=(\d+)\.([0-9a-f]{64})(?:;|$)/);
  return !!m && ready(env) && +m[1] > Date.now() && await sha(m[2]) === await sha(await sign(env, m[1]));
};
const login = async (req, env, ip) => {
  if (!ready(env)) return json({ error: 'Set ADMIN_KEY (12 characters or more) in Cloudflare first.' }, 503);
  const since = Date.now() - HOUR / 4;
  if (await env.DB.prepare('SELECT count(*) AS n FROM fails WHERE ip = ? AND at > ?').bind(ip, since).first('n') >= 10) return json({ error: 'Too many wrong tries. Wait 15 minutes.' }, 429);
  const b = await req.json().catch(() => null);
  const userOk = String(b?.user || '').trim().toLowerCase() === (env.ADMIN_USER || 'admin').toLowerCase();
  if (await sha(String(b?.password || '')) === await sha(env.ADMIN_KEY) && userOk) {
    const end = String(Date.now() + LOGIN_HOURS * HOUR), r = json({ ok: true });
    r.headers.set('set-cookie', cookie(end + '.' + await sign(env, end), LOGIN_HOURS * 3600));
    return r;
  }
  await env.DB.batch([env.DB.prepare('DELETE FROM fails WHERE at <= ?').bind(since), env.DB.prepare('INSERT INTO fails (ip, at) VALUES (?, ?)').bind(ip, Date.now())]);
  return json({ error: 'Wrong username or password.' }, 401);
};

const setStatus = async (req, env, code) => {
  const status = (await req.json().catch(() => null))?.status, step = STATUS.indexOf(status);
  if (step < 0) return json({ error: 'Unknown status.' }, 400);
  const o = await env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(code).first();
  if (!o) return json({ error: 'Order not found.' }, 404);
  const now = Date.now(), at = (i, old) => status === 'cancelled' ? old : step >= i ? old || now : null;
  await env.DB.prepare('UPDATE orders SET status = ?, paid_at = ?, processing_at = ?, delivered_at = ? WHERE code = ?')
    .bind(status, at(1, o.paid_at), at(2, o.processing_at), at(3, o.delivered_at), code).run();
  return json({ code, status });
};

export default {
  async fetch(req, env, ctx) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/')) {
      if (/^\/admin(\.html)?\/?$/.test(path) && !await loggedIn(req, env)) return new Response(null, { status: 302, headers: { location: '/login', 'cache-control': 'no-store' } });
      return env.ASSETS.fetch(req);
    }
    try {
      const ip = await sha((env.ADMIN_KEY || '') + (req.headers.get('cf-connecting-ip') || ''));
      if (path === '/api/orders' && req.method === 'POST') return await createOrder(req, env, ip, ctx);
      if (path === '/api/login' && req.method === 'POST') return await login(req, env, ip);
      if (path === '/api/logout' && req.method === 'POST') {
        const r = json({ ok: true });
        r.headers.set('set-cookie', cookie('', 0));
        return r;
      }
      let m = path.match(/^\/api\/orders\/(HB-[A-Z0-9]{10})$/);
      if (m && req.method === 'GET') {
        const o = await env.DB.prepare('SELECT code, amount, total, pay, status, created_at, paid_at, processing_at, delivered_at FROM orders WHERE code = ?').bind(m[1]).first();
        return o ? json(timed(o)) : json({ error: 'Order not found.' }, 404);
      }
      if (path.startsWith('/api/admin/')) {
        if (!await loggedIn(req, env)) return json({ error: 'Log in first.' }, 401);
        if (path === '/api/admin/orders' && req.method === 'GET') {
          const { results } = await env.DB.prepare('SELECT code, username, amount, total, pay, contact, status, created_at FROM orders ORDER BY created_at DESC LIMIT 200').all();
          return json(results.map(timed));
        }
        m = path.match(/^\/api\/admin\/orders\/(HB-[A-Z0-9]{10})$/);
        if (m && req.method === 'PATCH') return await setStatus(req, env, m[1]);
      }
      return json({ error: 'Not found.' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'The shop could not reach its order list.' }, 500);
    }
  },
};
