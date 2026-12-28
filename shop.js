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

// Draws piles of gold coins: one more coin for each step up in amount.
const coins = q => {
  let left = Math.ceil(q / 100) + (q > 50), out = '';
  for (let x = 15; left > 0; x += 27) for (let i = 0; i < 4 && left > 0; i++, left--) {
    const y = 36 - i * 7;
    out += `<path d="M${x - 13} ${y - 5}v5a13 5.5 0 0 0 26 0v-5z" fill="#c98a1b"/><ellipse cx="${x}" cy="${y - 5}" rx="13" ry="5.5" fill="#f6c94c"/><ellipse cx="${x}" cy="${y - 5}" rx="8" ry="3" fill="none" stroke="#dd9f28" stroke-width="1.6"/>`;
  }
  return `<svg class="coins" viewBox="0 0 84 43" width="84" height="43" aria-hidden="true">${out}</svg>`;
};
