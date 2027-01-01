// Watercolor-style hue/saturation wheel with a depth slider.
import { COLOR_NAMES } from './content.js';

export function hslToHex(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function colorName(hex, lang) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  let best = COLOR_NAMES[0], min = Infinity;
  for (const entry of COLOR_NAMES) {
    const [x, y, z] = rgb(entry[0]);
    const m = (r + x) / 2;
    const d = (2 + m / 256) * (r - x) ** 2 + 4 * (g - y) ** 2 + (2 + (255 - m) / 256) * (b - z) ** 2;
    if (d < min) { min = d; best = entry; }
  }
  return lang === 'zh' ? best[1] : best[2];
}

const SIZE = 320;
const RADIUS = 146;
const MAX_S = 0.86;   // stop short of neon so the disc keeps a pigment feel

// Wobbly rim so the disc reads as a pool of pigment, not a UI widget.
const rim = (a) => RADIUS + 4 * Math.sin(a * 3 + 0.6) + 2.6 * Math.sin(a * 7 + 2) + 1.4 * Math.sin(a * 13);

function paint(canvas, l) {
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = x - SIZE / 2, dy = y - SIZE / 2;
      const dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), edge = rim(ang);
      if (dist > edge) continue;
      const h = ((ang * 180) / Math.PI + 360) % 360, s = MAX_S * Math.min(1, dist / RADIUS);
      const a = s * Math.min(l, 1 - l), i = (y * SIZE + x) * 4;
      const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
      img.data[i] = f(0); img.data[i + 1] = f(8); img.data[i + 2] = f(4);
      img.data[i + 3] = 255 * Math.min(1, (edge - dist) / 9);
    }
  }
  ctx.putImageData(img, 0, 0);
}

// root needs .wheel > canvas + .wheel-thumb, and an input[type=range].
export function mountWheel(root, range, color, onChange) {
  const canvas = root.querySelector('canvas'), thumb = root.querySelector('.wheel-thumb');
  const c = { ...color };
  const update = () => {
    const a = (c.h * Math.PI) / 180, r = (Math.min(1, c.s / MAX_S) * RADIUS) / SIZE;
    thumb.style.left = `${50 + Math.cos(a) * r * 100}%`;
    thumb.style.top = `${50 + Math.sin(a) * r * 100}%`;
    const hex = hslToHex(c.h, c.s, c.l);
    thumb.style.setProperty('--picked', hex);
    onChange(hex, c);
  };
  const pick = (e) => {
    const box = root.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width - 0.5) * SIZE, y = ((e.clientY - box.top) / box.height - 0.5) * SIZE;
    c.h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    c.s = MAX_S * Math.min(1, Math.hypot(x, y) / RADIUS);
    update();
  };
  root.addEventListener('pointerdown', (e) => { root.setPointerCapture(e.pointerId); pick(e); });
  root.addEventListener('pointermove', (e) => { if (root.hasPointerCapture(e.pointerId)) pick(e); });
  root.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (!move) return;
    e.preventDefault();
    c.h = (c.h + move[0] + 360) % 360;
    c.s = Math.min(MAX_S, Math.max(0, c.s + move[1]));
    update();
  });
  range.value = Math.round((1 - c.l) * 100);
  range.addEventListener('input', () => { c.l = 1 - range.value / 100; paint(canvas, c.l); update(); });
  paint(canvas, c.l);
  update();
}
