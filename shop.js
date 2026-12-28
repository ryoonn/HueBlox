// Edit your shop here, then save.
const SHOP = {
  discord: 'https://discord.com/users/1377967260047638558',
  email: 'huestore.gg@gmail.com',
  payments: ['GCash', 'Maya', 'QR Ph'],
  // Paste a payment link that starts with https:// between the quotes.
  // {amount} becomes the total in PHP and {order} becomes the order code.
  paymentLinks: {
    GCash: 'https://hueblox.pages.dev/pay?order={order}',
    Maya: 'https://hueblox.pages.dev/pay?order={order}',
    'QR Ph': 'https://hueblox.pages.dev/pay?order={order}',
  },
  // Estimated minutes from the reference number to the Robux. Buyers see this.
  wait: { from: 5, to: 8 },
  // [Robux, price in PHP]
  prices: [
    [100, 70],
    [200, 120],
    [300, 180],
    [400, 230],
    [500, 290],
    [600, 350],
    [700, 410],
    [800, 470],
    [900, 525],
    [1000, 580],
  ],
};

// Buyers can read prices in pesos or US dollars. They always pay in pesos.
const money = {
  cur: 'PHP', rate: 0, date: '',
  php: p => '₱' + p.toLocaleString('en-PH'),
  usd: p => '$' + (p / money.rate).toFixed(2),
  inUsd: () => money.cur === 'USD' && money.rate > 0,
  show: p => money.inUsd() ? money.usd(p) : money.php(p),
  pick: c => { money.cur = c; try { localStorage.setItem('hb-cur', c) } catch {} },
  load: async () => {
    try {
      if (localStorage.getItem('hb-cur') === 'USD') money.cur = 'USD';
    } catch {}
    try {
      const r = await fetch('/api/rate');
      if (r.ok) Object.assign(money, await r.json());
    } catch {}
    return money.rate > 0;
  },
};

// Your own icon file, icon.png. If the file is missing, the page shows no picture.
const coins = q => '<img class="coins" src="/icon.png" width="48" height="48" alt="" style="display:block" onerror="this.remove()">';
