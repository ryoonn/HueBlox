{
  const $ = i => document.getElementById(i);
  const LABELS = { waiting: 'Waiting', paid: 'Payment received', processing: 'Processing', delivered: 'Delivered', cancelled: 'Cancelled' };
  let key = '', orders = [], all = false;
  try { key = sessionStorage.getItem('hb-admin') || '' } catch {}
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const api = async (path, options = {}) => {
    const r = await fetch('/api/admin/' + path, { ...options, headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' } });
    const data = await r.json().catch(() => ({ error: 'The shop did not answer. Try again.' }));
    if (!r.ok) throw Object.assign(new Error(data.error), { status: r.status });
    return data;
  };
  const show = on => { $('login').hidden = on; $('panel').hidden = !on };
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
        const b = el('button', label, { onclick: () => change(o, s) });
        b.setAttribute('aria-pressed', o.status === s);
        return b;
      }));
      card.append(info, steps);
      return card;
    }));
  };
  const load = async () => {
    try { orders = await api('orders'); $('err').textContent = ''; show(true); draw() }
    catch (e) { $('err').textContent = e.message; if (e.status === 401 || e.status === 503) { key = ''; show(false) } }
  };
  const change = async (o, status) => {
    if (status === o.status) return;
    try { await api('orders/' + o.code, { method: 'PATCH', body: JSON.stringify({ status }) }); o.status = status; $('err').textContent = ''; draw() }
    catch (e) { $('err').textContent = e.message }
  };
  $('login').addEventListener('submit', async e => {
    e.preventDefault(); key = $('key').value; await load();
    if (key) { $('key').value = ''; try { sessionStorage.setItem('hb-admin', key) } catch {} }
  });
  $('open').onclick = () => { all = false; draw() };
  $('all').onclick = () => { all = true; draw() };
  $('out').onclick = () => { key = ''; orders = []; try { sessionStorage.removeItem('hb-admin') } catch {} show(false) };
  setInterval(() => { if (key && !document.hidden) load() }, 30000);
  if (key) load();
}
