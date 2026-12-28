// Small QR maker: version 10, error level M, up to 213 bytes. Returns rows of 0 and 1.
const makeQR = text => {
  const N = 57, MASK = 0, bytes = [...new TextEncoder().encode(text)], bits = [];
  if (bytes.length > 213) throw Error('Text is too long for this QR size');
  const put = (v, n) => { while (n--) bits.push(v >> n & 1) };
  put(4, 4); put(bytes.length, 16); bytes.forEach(b => put(b, 8)); put(0, 4);
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 236; data.length < 216; p ^= 253) data.push(p);

  // Error correction: 26 check bytes for each of the 5 blocks
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 285 : 0) } return r };
  let gen = [1];
  for (let i = 0, x = 1; i < 26; i++, x = mul(x, 2)) { const g = [...gen, 0]; gen.forEach((c, j) => g[j + 1] ^= mul(c, x)); gen = g }
  const check = block => {
    const r = [...block, ...Array(26).fill(0)];
    block.forEach((_, i) => { const f = r[i]; gen.forEach((c, j) => r[i + j] ^= mul(c, f)) });
    return r.slice(-26);
  };
  const blocks = [0, 1, 2, 3, 4].map(i => data.slice(i * 43, i * 43 + (i === 4 ? 44 : 43))), checks = blocks.map(check), out = [];
  for (let i = 0; i < 44; i++) blocks.forEach(b => i < b.length && out.push(b[i]));
  for (let i = 0; i < 26; i++) checks.forEach(c => out.push(c[i]));

  // Fixed patterns
  const m = Array.from({ length: N }, () => Array(N).fill(null));
  for (const [r, c] of [[0, 0], [0, N - 7], [N - 7, 0]])
    for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++)
      if (m[r + y] && c + x >= 0 && c + x < N) { const d = Math.max(Math.abs(y - 3), Math.abs(x - 3)); m[r + y][c + x] = +(d !== 2 && d < 4) }
  for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = +(i % 2 === 0);
  for (const r of [6, 28, 50]) for (const c of [6, 28, 50])
    if (!(r === 6 && c === 6 || r === 6 && c === 50 || r === 50 && c === 6))
      for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) m[r + y][c + x] = +(Math.max(Math.abs(y), Math.abs(x)) !== 1);
  let f = MASK << 10;
  for (let i = 4; i >= 0; i--) if (f >> i + 10 & 1) f ^= 0x537 << i;
  f = (MASK << 10 | f) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const b = f >> i & 1;
    m[i < 6 ? i : i < 8 ? i + 1 : N - 15 + i][8] = b;
    m[8][i < 8 ? N - 1 - i : i === 8 ? 7 : 14 - i] = b;
  }
  m[N - 8][8] = 1;
  for (let i = 0; i < 18; i++) m[i / 3 | 0][i % 3 + N - 11] = m[i % 3 + N - 11][i / 3 | 0] = 0x0A4D3 >> i & 1;

  // Data, in columns from the right, with mask 0
  let k = 0;
  for (let c = N - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < N; i++) for (const x of [c, c - 1]) {
      const y = up ? N - 1 - i : i;
      if (m[y][x] === null) { m[y][x] = (out[k >> 3] >> 7 - k % 8 & 1) ^ +((y + x) % 2 === 0); k++ }
    }
  }
  return m;
};
