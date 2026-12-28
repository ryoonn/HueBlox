{
  const $ = i => document.getElementById(i);
  const LABELS = { waiting: 'Waiting', paid: 'Payment received', processing: 'Processing', delivered: 'Delivered', cancelled: 'Cancelled' };
  let orders = [], all = false;
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const api = async (path, options = {}) => {
    const r = await fetch('/api/admin/' + path, { ...options, headers: { 'content-type': 'application/json' } });
    if (r.status === 401) location.href = '/login';
    const data = await r.json().catch(() => ({ error: 'The shop did not answer. Try again.' }));
    if (!r.ok) throw new Error(data.error);
    return data;
  };
  const draw = () => {
    const rows = orders.filter(o => all || !['delivered', 'cancelled'].includes(o.status));
    $('count').textContent = rows.length ? (all ? 'Orders: ' : 'Open orders: ') + rows.length : all ? 'No orders yet.' : 'No open orders.';
    $('open').setAttribute('aria-pressed', !all); $('all').setAttribute('aria-pressed', all);
    $('list').replaceChildren(...rows.map(o => {
      const card = el('article', ''), info = el('div', ''), steps = el('div', '', { className: 'steps' });
      info.append(el('b', `${o.username}: ${o.amount.toLocaleString('en-PH')} Robux, ₱${o.total.toLocaleString('en-PH')}`),
        el('p', `${o.code}, ${o.pay}, ${new Date(o.created_at).toLocaleString()}`));
      if (o.contact) info.append(el('p', 'Contact: ' + o.contact));
      steps.append(...Object.entries(LABELS).map(([s, label]) => {
        const late = s === 'waiting' && o.status === 'expired', b = el('button', late ? 'Expired' : label, { onclick: () => late || change(o, s) });
        b.setAttribute('aria-pressed', late || o.status === s);
        return b;
      }));
      card.append(info, steps);
      return card;
    }));
  };
  const load = async () => {
    try { orders = await api('orders'); $('err').textContent = ''; draw() }
    catch (e) { $('err').textContent = e.message }
  };
  const change = async (o, status) => {
    if (status === o.status) return;
    try { await api('orders/' + o.code, { method: 'PATCH', body: JSON.stringify({ status }) }); o.status = status; $('err').textContent = ''; draw() }
    catch (e) { $('err').textContent = e.message }
  };
  $('open').onclick = () => { all = false; draw() };
  $('all').onclick = () => { all = true; draw() };
  $('out').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/login' };
  setInterval(() => { if (!document.hidden) load() }, 30000);
  load();
}
