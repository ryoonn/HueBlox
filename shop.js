// Edit your shop here, then save.
const SHOP = {
  discord: 'https://discord.com/users/1377967260047638558',
  payments: ['GCash', 'QR Ph'],
  // Paste a payment link that starts with https:// between the quotes.
  // {amount} becomes the total in PHP and {order} becomes the order code.
  paymentLinks: {
    GCash: 'https://hueblox.pages.dev/pay?order={order}',
    'QR Ph': 'https://hueblox.pages.dev/pay?order={order}',
  },
  // [Robux, price in PHP]
  prices: [
    [50, 35],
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
