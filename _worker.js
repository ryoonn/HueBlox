const STATUS = ['waiting', 'paid', 'processing', 'delivered', 'cancelled'];
const HOUR = 3600e3;
// Buyers have this long to pay. A late order reads as "expired", but the seller can still mark it as paid.
const PAY_TIME = HOUR;
const timed = o => {
  const left = o.created_at + PAY_TIME - Date.now();
  return o.status === 'waiting' ? { ...o, left, status: o.ref || o.claimed_at ? 'checking' : left > 0 ? 'waiting' : 'expired' } : o;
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

// Tell the seller on Discord. A failed message never stops the buyer.
const tell = async (env, req, { text, title, color, fields, footer }) => {
  const hook = (env.DISCORD_WEBHOOK || env['DISCORD_WEBHOOK.'] || '').trim();
  if (!/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/.test(hook)) return console.error('DISCORD_WEBHOOK is missing or not a webhook URL');
  const body = JSON.stringify({
    content: text,
    embeds: [{ title, url: new URL(req.url).origin + '/admin', color, fields: fields.filter(f => f[1]).map(([name, value]) => ({ name, value, inline: true })), footer: { text: footer } }],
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
const raw = s => s && '`' + String(s).replace(/`/g, "'") + '`';
// QR Ph orders use the GCash code, so that money lands in GCash too.
const wallet = o => o.pay === 'Maya' ? 'Maya' : 'GCash';
const robux = o => o.amount.toLocaleString('en-PH') + ' Robux', php = o => '₱' + o.total.toLocaleString('en-PH');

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
  const o = { amount: b.amount, total };
  ctx.waitUntil(tell(env, req, {
    text: `New order: ${robux(o)}, ${php(o)}, ${b.pay}`, title: 'Order ' + code, color: 0x735a9c,
    fields: [['Username', raw(username)], ['Amount', robux(o)], ['Total', php(o)], ['Payment', b.pay], ['Contact', raw(contact)]],
    footer: 'This user will pay soon.',
  }));
  return json({ code, amount: b.amount, total, pay: b.pay, status: 'waiting' }, 201);
};

// The buyer tapped "I have paid". Tell the seller once.
const claimPaid = async (req, env, code, ctx) => {
  const o = await env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(code).first();
  if (!o) return json({ error: 'Order not found.' }, 404);
  const first = (await env.DB.prepare("UPDATE orders SET claimed_at = ? WHERE code = ? AND claimed_at IS NULL AND ref IS NULL AND status = 'waiting'").bind(Date.now(), code).run()).meta.changes;
  if (first) ctx.waitUntil(tell(env, req, {
    text: `The customer already paid: ${php(o)} with ${o.pay}, order ${code}`, title: 'Order ' + code, color: 0xf2b01e,
    fields: [['Username', raw(o.username)], ['Amount', robux(o)], ['Total', php(o)], ['Payment', o.pay], ['Contact', raw(o.contact)]],
    footer: `The customer tapped "I have paid". Check the money in ${wallet(o)} before you send the Robux.`,
  }));
  return json({ ok: true });
};

// The buyer sends the reference number from the receipt. It is a claim, so the seller still compares it with the money received.
const sendRef = async (req, env, code, ctx) => {
  const ref = String((await req.json().catch(() => null))?.ref || '').replace(/[\s-]/g, '').toUpperCase();
  if (!/^(?=.*\d)[A-Z0-9]{6,30}$/.test(ref)) return json({ error: 'Check the reference number. A GCash receipt shows 13 digits.' }, 400);
  const o = await env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(code).first();
  if (!o) return json({ error: 'Order not found.' }, 404);
  const saved = o.status === 'waiting' && !o.ref && (await env.DB.prepare("UPDATE orders SET ref = ?, ref_at = ? WHERE code = ? AND ref IS NULL AND status = 'waiting'").bind(ref, Date.now(), code).run()).meta.changes;
  if (!saved) return json({ error: 'We already have a reference number or an update for this order. Reload the page.' }, 409);
  const twin = await env.DB.prepare('SELECT code FROM orders WHERE ref = ? AND code <> ? LIMIT 1').bind(ref, code).first('code');
  ctx.waitUntil(tell(env, req, {
    text: `Check payment: ${php(o)}, order ${code}`, title: 'Order ' + code, color: twin ? 0xc23a55 : 0xf2b01e,
    fields: [['Reference', raw(ref)], ['Total', php(o)], ['Payment', o.pay], ['Username', raw(o.username)], ['Contact', raw(o.contact)], ['Warning', twin && 'Order ' + twin + ' used this reference too']],
    footer: `Find this payment in your ${wallet(o)} transactions. Compare the amount and the time before you mark it as received.`,
  }));
  return json({ code, status: 'checking' });
};

const EASY = ['Easy', 'Okay', 'Hard'], FAST = ['Fast', 'Okay', 'Slow'];
const rate = async (req, env, code, ctx) => {
  const b = await req.json().catch(() => null), comment = String(b?.comment || '').trim().slice(0, 500);
  if (![1, 2, 3, 4, 5].includes(b?.stars) || !EASY.includes(b.easy) || !FAST.includes(b.fast)) return json({ error: 'Answer the first three questions.' }, 400);
  const saved = (await env.DB.prepare("UPDATE orders SET stars = ?, easy = ?, fast = ?, comment = ?, rated_at = ? WHERE code = ? AND status = 'delivered' AND rated_at IS NULL").bind(b.stars, b.easy, b.fast, comment, Date.now(), code).run()).meta.changes;
  if (!saved) return json({ error: 'You can rate a delivered order once.' }, 409);
  ctx.waitUntil(tell(env, req, {
    text: `New rating: ${b.stars} out of 5`, title: 'Order ' + code, color: 0x2fa75f,
    fields: [['Stars', '★'.repeat(b.stars) + '☆'.repeat(5 - b.stars)], ['Payment', b.easy], ['Delivery', b.fast], ['Comment', raw(comment)]], footer: 'To show it on the site, open admin, tap All, then tap Show on site.',
  }));
  return json({ ok: true });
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

// Pesos for one US dollar, saved for 6 hours. If the rate service fails, a saved rate up to 7 days old still works.
const usdRate = async env => {
  const old = JSON.parse(await env.DB.prepare("SELECT value FROM settings WHERE name = 'usd'").first('value') || 'null');
  if (old && Date.now() - old.at < 6 * HOUR) return json({ rate: old.rate, date: old.date });
  try {
    const r = await fetch('https://api.frankfurter.dev/v2/rate/usd/php', { signal: AbortSignal.timeout(4000) }), d = await r.json();
    if (!r.ok || !(d.rate > 20 && d.rate < 200) || !/^\d{4}-\d\d-\d\d$/.test(d.date)) throw new Error('Bad rate answer ' + r.status);
    await env.DB.prepare("INSERT OR REPLACE INTO settings (name, value) VALUES ('usd', ?)").bind(JSON.stringify({ rate: d.rate, date: d.date, at: Date.now() })).run();
    return json({ rate: d.rate, date: d.date });
  } catch (e) {
    console.error('Rate failed', e);
    return old && Date.now() - old.at < 168 * HOUR ? json({ rate: old.rate, date: old.date }) : json({ error: 'No dollar rate right now.' }, 503);
  }
};

// Reviews the seller chose to show. Usernames are shortened. The average counts every rating, also the hidden ones.
const reviews = async env => {
  const all = await env.DB.prepare('SELECT count(stars) AS count, avg(stars) AS average FROM orders').first();
  const { results } = await env.DB.prepare('SELECT username, amount, stars, comment, rated_at FROM orders WHERE shown = 1 AND stars IS NOT NULL ORDER BY rated_at DESC LIMIT 12').all();
  return json({ ...all, list: results.map(({ username, ...r }) => ({ name: username.slice(0, 2) + '***', ...r })) });
};
const setShown = async (env, code, shown) => {
  const done = (await env.DB.prepare('UPDATE orders SET shown = ? WHERE code = ? AND stars IS NOT NULL').bind(+shown, code).run()).meta.changes;
  return done ? json({ code, shown }) : json({ error: 'This order has no rating.' }, 404);
};

const setStatus = async (req, env, code) => {
  const b = await req.json().catch(() => null), status = b?.status, step = STATUS.indexOf(status);
  if (typeof b?.shown === 'boolean') return setShown(env, code, b.shown);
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
      if (path === '/api/rate' && req.method === 'GET') return await usdRate(env);
      if (path === '/api/reviews' && req.method === 'GET') return await reviews(env);
      let m = path.match(/^\/api\/orders\/(HB-[A-Z0-9]{10})$/);
      if (m && req.method === 'GET') {
        const o = await env.DB.prepare('SELECT code, amount, total, pay, status, created_at, paid_at, processing_at, delivered_at, substr(ref, -4) AS ref, ref_at, claimed_at, rated_at FROM orders WHERE code = ?').bind(m[1]).first();
        if (!o) return json({ error: 'Order not found.' }, 404);
        const t = timed(o);
        // The Maya code holds a phone number, so only a buyer with an unpaid Maya order gets it.
        if (o.pay === 'Maya' && t.left > 0 && !o.ref) Object.assign(t, JSON.parse(await env.DB.prepare("SELECT value FROM settings WHERE name = 'maya'").first('value') || '{}'));
        return json(t);
      }
      m = path.match(/^\/api\/orders\/(HB-[A-Z0-9]{10})\/(ref|rating|paid)$/);
      if (m && req.method === 'POST') return await { ref: sendRef, rating: rate, paid: claimPaid }[m[2]](req, env, m[1], ctx);
      if (path.startsWith('/api/admin/')) {
        if (!await loggedIn(req, env)) return json({ error: 'Log in first.' }, 401);
        if (path === '/api/admin/orders' && req.method === 'GET') {
          const { results } = await env.DB.prepare('SELECT code, username, amount, total, pay, contact, status, created_at, ref, ref_at, claimed_at, stars, easy, fast, comment, shown FROM orders ORDER BY created_at DESC LIMIT 200').all();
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
