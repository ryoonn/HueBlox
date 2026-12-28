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
    $('count').textContent = rows.length ? (all ? 'Orders: ' : 'Open orders: ') + rows.length + '.' : all ? 'No orders yet.' : 'No open orders.';
    const rated = orders.filter(o => o.stars);
    if (rated.length) $('count').textContent += ` Average rating: ${(rated.reduce((a, o) => a + o.stars, 0) / rated.length).toFixed(1)} out of 5, from ${rated.length}.`;
    $('open').setAttribute('aria-pressed', !all); $('all').setAttribute('aria-pressed', all);
    $('list').replaceChildren(...rows.map(o => {
      const card = el('article', ''), info = el('div', ''), steps = el('div', '', { className: 'steps' });
      info.append(el('b', `${o.username}: ${o.amount.toLocaleString('en-PH')} Robux, ₱${o.total.toLocaleString('en-PH')}`),
        el('p', `${o.code}, ${o.pay}, ${new Date(o.created_at).toLocaleString()}`));
      if (o.contact) info.append(el('p', 'Contact: ' + o.contact));
      if (o.ref) {
        info.append(el('p', `Reference: ${o.ref}, sent ${new Date(o.ref_at).toLocaleTimeString([], { timeStyle: 'short' })}`));
        const twin = orders.find(x => x.ref === o.ref && x.code !== o.code);
        if (twin) info.append(el('p', 'Warning: order ' + twin.code + ' has the same reference.', { className: 'err' }));
      }
      if (o.claimed_at && !o.ref) info.append(el('p', `Customer says they paid at ${new Date(o.claimed_at).toLocaleTimeString([], { timeStyle: 'short' })}. No reference number yet.`));
      if (o.stars) info.append(el('p', `Rating: ${o.stars} out of 5. Payment: ${o.easy}. Delivery: ${o.fast}.${o.comment ? ' “' + o.comment + '”' : ''}`),
        el('button', o.shown ? 'Hide from site' : 'Show on site', { className: 'pub', onclick: () => publish(o) }));
      steps.append(...Object.entries(LABELS).map(([s, label]) => {
        const late = s === 'waiting' && { expired: 'Expired', checking: 'Check payment' }[o.status], b = el('button', late || label, { onclick: () => late || change(o, s) });
        b.setAttribute('aria-pressed', !!late || o.status === s);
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
  const publish = async o => {
    const shown = !o.shown;
    try { await api('orders/' + o.code, { method: 'PATCH', body: JSON.stringify({ shown }) }); o.shown = shown; $('err').textContent = ''; draw() }
    catch (e) { $('err').textContent = e.message }
  };
  $('open').onclick = () => { all = false; draw() };
  $('all').onclick = () => { all = true; draw() };
  $('out').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/login' };
  setInterval(() => { if (!document.hidden) load() }, 30000);
  load();
}
