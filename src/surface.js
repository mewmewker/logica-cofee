export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = t => t * t * (3 - 2 * t);
// Exact lattice values reused by the paper and drink shaders.
const grid = new Float64Array(577 * 128);
for (let y = -64; y < 64; y++)
  for (let x = -64; x < 513; x++) grid[(y+64)*577+x+64] = hash(x,y);
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  const k = (j+64)*577+i+64;
  const a = grid[k], b = grid[k+1], c = grid[k+577], d = grid[k+578];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const step = (a, b, x) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export function paint({ base, edge, art, only }, mask) {
  const n = 1024, d = new Uint8ClampedArray(n*n*4);
  const B = rgb(base), E = rgb(edge), M = [250, 240, 222];
  const milky = !['clear', 'crema'].includes(art);
  const sample = (x, y) => {
    x = Math.min(n - 2, Math.max(0, x)); y = Math.min(n - 2, Math.max(0, y));
    const i = x | 0, j = y | 0, u = x - i, v = y - j, p = (a, b) => mask[(b * n + a) * 4] / 255;
    return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * 2 - 1, v = y / n * 2 - 1, r = Math.hypot(u, v), k = (y * n + x) * 4;
    if (r > 1.03) { if (only) continue; d[k] = E[0]; d[k + 1] = E[1]; d[k + 2] = E[2]; d[k + 3] = 255; continue; }
    const n1 = noise(u * 5 + 9, v * 5 + 3), n2 = noise(u * 5 + 40, v * 5 + 21);
    let m = 0;
    if (art === 'feather') m = sample(x,y);
    else if (mask) {
      const s1 = noise(Math.abs(u) * 3.2 + 9 + u * .5, v * 3.2 + 3), s2 = noise(Math.abs(u) * 3.2 + 40, v * 3.2 + 21 + u * .5);
      const wx = (s1 - .5) * n * .03 * Math.sign(u), wy = (s2 - .5) * n * .035;
      m = sample(x + wx, y + wy);
    }
    if (art === 'silk') m = .09 + .13 * n1 * (1 - r * .6);
    if (art === 'foam') m = .02 + .16 * step(.82, .99, r + (n1 - .5) * .09);
    let e = step(.5, 1, r + (n1 - .5) * .22);
    if (art === 'crema') e = Math.max(e * .85, step(.23, .79, n2) * .65);
    m *= .93 + .07 * n2;
    if (milky) m = Math.max(m, step(.945, .985, r + (n2 - .5) * .03) * (art === 'foam' ? .24 : .42));
    // only: 'art' оставляет один молочный рисунок на прозрачном фоне, он растёт при вливании.
    if (only === 'art') { d[k] = M[0]; d[k + 1] = M[1]; d[k + 2] = M[2]; d[k + 3] = 255 * Math.min(1, m) * (r < .93 ? 1 : 0); continue; }
    const grain = (hash(x, y) - .5) * (milky ? 9 : 4) + (noise(u * 60, v * 60) - .5) * (art === 'clear' ? 0 : 12);
    let bubble = 0;
    if (art !== 'clear' && r > .8) bubble = step(.8, .93, noise(u * 48 + 7, v * 48)) * step(.8, .97, r) * 38;
    for (let q = 0; q < 3; q++) {
      const col = B[q] + (E[q] - B[q]) * e;
      d[k + q] = col + (M[q] - col) * m + grain * (1 - m * .6) + bubble;
    }
    d[k + 3] = 255;
  }
  return d;
}
