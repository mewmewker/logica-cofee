import * as THREE from 'three';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = t => t * t * (3 - 2 * t);
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const step = (a, b, x) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 1.02);
  g.bezierCurveTo(x - s * .28, y + s * .62, x - s * 1.08, y + s * .3, x - s * .98, y - s * .3);
  g.bezierCurveTo(x - s * .9, y - s * .86, x - s * .22, y - s * .92, x, y - s * .42);
  g.bezierCurveTo(x + s * .22, y - s * .92, x + s * .9, y - s * .86, x + s * .98, y - s * .3);
  g.bezierCurveTo(x + s * 1.08, y + s * .3, x + s * .28, y + s * .62, x, y + s * 1.02);
  g.fill();
}

function spiralPoint(angle, pitch, startRadius) {
  const radius = startRadius + angle * pitch + Math.sin(angle * 2.3) * .012;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

function latteSpiral(g) {
  const point = angle => spiralPoint(angle, .047, .065);
  const end = Math.PI * 5.2;
  const trail = new Path2D();
  for (const side of [1, -1]) {
    for (let i = 0; i <= 330; i++) {
      const progress = (side === 1 ? i : 330 - i) / 330;
      const angle = progress * end;
      const [x, y] = point(angle);
      const width = Math.sin(progress * Math.PI) ** .65 * (.009 + .006 * Math.sin(angle * 2) ** 2);
      trail.lineTo(x + Math.cos(angle) * width * side, y + Math.sin(angle) * width * side);
    }
  }
  trail.closePath();
  g.fillStyle = '#666';
  g.fill(trail);

  for (let angle = 2.3; angle < end - .27;) {
    const [x, y] = point(angle);
    const [nextX, nextY] = point(angle + .08);
    const size = .049 + angle * .0024;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(nextY - y, nextX - x) - Math.PI / 2);
    g.scale(size, size);
    const tint = g.createLinearGradient(0, -.85, 0, 2.1);
    tint.addColorStop(0, '#232323');
    tint.addColorStop(.58, '#151515');
    tint.addColorStop(1, '#666');
    g.fillStyle = tint;
    g.fill(new Path2D('M -.23 -.34 C -.56 -1.02 -1.09 -.81 -1.02 -.15 C -.97 .48 -.54 1.05 -.22 1.67 Q -.09 1.92 .10 2.16 C -.07 1.21 .67 .65 .84 .07 C 1.06 -.65 .46 -.97 .12 -.54 Q -.10 -.30 -.19 .49 Q -.28 .07 -.23 -.34 Z'));
    g.restore();
    angle += .17 / Math.hypot(x, y);
  }
}

// Маска молока: белое = молоко, чёрное = кофе.
function milkMask(art, n) {
  const c = canvas(n), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  g.scale(n / 2, n / 2); g.translate(1, 1);
  const W = '#fff', K = '#000';
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (art === 'heart') {
    [[.7, W], [.645, K], [.622, W], [.55, K], [.522, W], [.445, K], [.41, W]].forEach(([s, f], i) => {
      g.fillStyle = f; heart(g, 0, .02 - i * .02, s);
    });
  }
  if (art === 'feather') {
    g.save();
    g.scale(.86, 1);
    g.fillStyle = W;
    heart(g, 0, -.59, .17);
    // Paired petals taper toward the center, leaving a narrow gap for the stem.
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      g.beginPath();
      g.moveTo(.016, -.19);
      g.bezierCurveTo(.019, -.33, .09, -.43, .23, -.46);
      g.bezierCurveTo(.36, -.49, .31, -.34, .22, -.29);
      g.bezierCurveTo(.13, -.24, .061, -.25, .016, -.19);
      g.fill();
      g.beginPath();
      g.moveTo(.018, .075);
      g.bezierCurveTo(.076, -.067, .28, -.16, .43, -.31);
      g.bezierCurveTo(.52, -.24, .45, -.13, .32, -.071);
      g.bezierCurveTo(.2, -.018, .09, .003, .018, .075);
      g.fill();
      g.restore();
    }
    g.fill(new Path2D('M 0 .30 C .08 .15 .46 .20 .58 -.20 C .74 .03 .54 .49 0 .49 C -.54 .49 -.74 .03 -.58 -.20 C -.46 .20 -.08 .15 0 .30 Z'));
    g.fill(new Path2D('M 0 .55 C .43 .55 .71 .32 .72 -.13 C .94 .17 .66 .72 0 .72 C -.66 .72 -.94 .17 -.72 -.13 C -.71 .32 -.43 .55 0 .55 Z'));
    g.restore();
  }
  if (art === 'latteSpiral') {
    g.fillStyle = W; g.fillRect(-1, -1, 2, 2);
    latteSpiral(g);
  }
  if (art === 'mocha') {
    g.strokeStyle = W; g.lineWidth = .053;
    g.beginPath();
    for (let a = 0; a < Math.PI * 7; a += .05) {
      g.lineTo(...spiralPoint(a, .032, .035));
    }
    g.stroke();
  }
  const o = canvas(n), q = o.getContext('2d');
  q.filter = `blur(${n / (art === 'mocha' || art === 'latteSpiral' ? 270 : 420)}px)`; q.drawImage(c, 0, 0);
  return q.getImageData(0, 0, n, n).data;
}

const cache = new Map();
export function surfaceTexture(id, { base, edge, art, only }) {
  if (cache.has(id)) return cache.get(id);
  const n = 1024, mask = milkMask(art, n), c = canvas(n), g = c.getContext('2d');
  const img = g.createImageData(n, n), d = img.data;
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
    const s1 = noise(Math.abs(u) * 3.2 + 9 + u * .5, v * 3.2 + 3), s2 = noise(Math.abs(u) * 3.2 + 40, v * 3.2 + 21 + u * .5);
    const wx = (s1 - .5) * n * .03 * Math.sign(u), wy = (s2 - .5) * n * .035;
    let m = art === 'feather' ? sample(x, y) : sample(x + wx, y + wy);
    if (art === 'silk') m = .09 + .13 * n1 * (1 - r * .6);
    if (art === 'foam') m = .02 + .16 * step(.82, .99, r + (n1 - .5) * .09);
    let e = step(.5, 1, r + (n1 - .5) * .22);
    if (art === 'crema') e = Math.max(e * .85, step(.23, .79, n2) * .65);
    m *= .93 + .07 * n2;
    if (milky) m = Math.max(m, step(.945, .985, r + (n2 - .5) * .03) * (art === 'foam' ? .24 : .42));
    const grain = (hash(x, y) - .5) * (milky ? 9 : 4) + (noise(u * 60, v * 60) - .5) * (art === 'clear' ? 0 : 12);
    let bubble = 0;
    if (art !== 'clear' && r > .8) bubble = step(.8, .93, noise(u * 48 + 7, v * 48)) * step(.8, .97, r) * 38;
    // only: 'art' оставляет один молочный рисунок на прозрачном фоне, он растёт при вливании.
    if (only === 'art') { d[k] = M[0]; d[k + 1] = M[1]; d[k + 2] = M[2]; d[k + 3] = 255 * Math.min(1, m) * (r < .93 ? 1 : 0); continue; }
    for (let q = 0; q < 3; q++) {
      const col = B[q] + (E[q] - B[q]) * e;
      d[k + q] = col + (M[q] - col) * m + grain * (1 - m * .6) + bubble;
    }
    d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  cache.set(id, t);
  return t;
}

export function kraftTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#c3a47d'; g.fillRect(0, 0, 1024, 512);
  const img = g.getImageData(0, 0, 1024, 512), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const x = i / 4 % 1024, y = i / 4 / 1024 | 0;
    const v = (noise(x * .012 % 12, y * .02) - .5) * 14 + (noise(x * .5, y * .07) - .5) * 13 + (hash(x, y) - .5) * 12;
    d[i] += v; d[i + 1] += v * .92; d[i + 2] += v * .8;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 1500; i++) {
    const x = hash(i, 1) * 1024, y = hash(i, 2) * 512, a = (hash(i, 3) - .5) * 1.6, l = 4 + hash(i, 4) * 13;
    g.strokeStyle = hash(i, 5) > .55 ? 'rgba(88,55,24,.18)' : 'rgba(232,196,146,.23)'; g.lineWidth = .5 + hash(i, 6) * .9;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y + a * 6, x + l, y + a * l * .6); g.stroke();
  }
  g.fillStyle = 'rgba(108,75,46,.24)'; g.fillRect(0, 0, 2, 512);
  g.fillStyle = 'rgba(247,220,180,.25)'; g.fillRect(2, 0, 1.5, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

const glassTextures = new WeakMap();
export function glassTexture(look) {
  if (glassTextures.has(look)) return glassTextures.get(look);
  const n = 256, c = canvas(n), g = c.getContext('2d'), img = g.createImageData(n, n);
  const [a, b, top] = look.glass.map(rgb);
  for (let x = 0; x < n; x++) {
    const angle = x / (n - 1) * Math.PI * 2;
    const wave = Math.sin(angle * 3 + .8) * .045 + Math.sin(angle * 7) * .019;
    const plume = Math.sin(angle * 5 + Math.sin(angle * 2)) ** 4;
    for (let y = 0; y < n; y++) {
      const h = 1 - y / (n - 1), i = (y * n + x) * 4;
      const mid = look.mix === 'latte' ? step(.32 - plume * .18, .8 - plume * .15, h + wave) : step(.28, .62, h);
      let coffee = step(.62, .83, h);
      if (look.mix === 'bumble') coffee = step(.55 - plume * .08, .73, h + wave);
      if (look.mix === 'latte') coffee = step(.46 - plume * .3, .96, h + wave);
      if (look.mix === 'coldFoam') coffee = step(.9, .965, h + wave * .15);
      for (let ch = 0; ch < 3; ch++) {
        const base = a[ch] + (b[ch] - a[ch]) * mid;
        img.data[i + ch] = base + (top[ch] - base) * coffee;
      }
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (look.fizz) {
    for (let i = 0; i < 170; i++) {
      const x = 3 + hash(i, 2) * (n - 6), y = 2 + hash(i, 9) ** 1.5 * (n - 4);
      const r = .45 + hash(i, 8) * 1.45;
      g.beginPath(); g.ellipse(x, y, r, r * 1.18, 0, 0, Math.PI * 2);
      g.strokeStyle = `rgba(255,251,232,${.17 + hash(i, 18) * .29})`; g.lineWidth = .6; g.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  glassTextures.set(look, texture);
  return texture;
}

export function plasticDetail(ice = false) {
  const n = 256, c = canvas(n), g = c.getContext('2d');
  g.fillStyle = '#777'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < (ice ? 65 : 240); i++) {
    const x = 6 + hash(i, 3) * 244, y = 6 + hash(i, 2) * 244;
    const r = 1 + hash(i, 6) ** 3 * (ice ? 10 : 5.5);
    const shade = g.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, ice ? '#bcbcbc' : '#dedede');
    shade.addColorStop(1, 'rgba(119,119,119,0)');
    g.fillStyle = shade; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (ice) {
    g.strokeStyle = '#535353'; g.lineWidth = 1.2;
    for (let i = 0; i < 12; i++) {
      const x = hash(i, 9) * 205, y = hash(i, 7) * 214;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 13, y + 9);
      g.lineTo(x + 19, y + 8); g.lineTo(x + 36, y + 26); g.stroke();
    }
  }
  return new THREE.CanvasTexture(c);
}

export function citrusTexture() {
  const c = canvas(256), g = c.getContext('2d'); g.translate(128, 128);
  g.fillStyle = '#ef8a14'; g.fillRect(-128, -128, 256, 256);
  g.fillStyle = '#fbe3b4'; g.beginPath(); g.arc(0, 0, 114, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) {
    g.save(); g.rotate(i / 9 * Math.PI * 2); g.fillStyle = i % 2 ? '#f59a1f' : '#f7a733';
    g.beginPath(); g.moveTo(10, 0); g.lineTo(96, -28); g.quadraticCurveTo(114, 0, 96, 28); g.closePath(); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function shadowTexture() {
  const c = canvas(256), g = c.getContext('2d'), l = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  l.addColorStop(0, 'rgba(0,0,0,.75)'); l.addColorStop(.55, 'rgba(0,0,0,.42)'); l.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = l; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
