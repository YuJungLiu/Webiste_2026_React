// The keepsake card: an ink-wash forest painted on canvas, so the page preview
// and the downloaded PNG are the same pixels in every browser.
import { T, SYMBOLS, SCENTS, SCENT_COLOR } from './content.js';
import { colorName } from './wheel.js';

const W = 1080, H = 1920;
const KAI = '"LXGW WenKai TC", "Kaiti TC", serif';
const SANS = 'Manrope, "Noto Sans TC", sans-serif';
const SERIF = '"EB Garamond", "LXGW WenKai TC", Georgia, serif';
const INK = '#2F2D2B';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- brushes ---------- */

// Midpoint displacement gives each layer a slightly different bleeding edge.
function bleed(pts, rand, rough, depth) {
  for (let d = 0; d < depth; d++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const j = (rand() - 0.5) * len * rough, k = 0.35 + rand() * 0.3;
      out.push(a, [a[0] + (b[0] - a[0]) * k - ((b[1] - a[1]) / (len || 1)) * j, a[1] + (b[1] - a[1]) * k + ((b[0] - a[0]) / (len || 1)) * j]);
    }
    pts = out;
  }
  return pts;
}

function fillPoly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath(); ctx.fill();
}

function wash(ctx, rand, pts, color, alpha, { layers = 14, rough = 0.5, depth = 3 } = {}) {
  const base = bleed(pts, rand, rough, 1);
  ctx.fillStyle = rgba(color, 1 - Math.pow(1 - alpha, 1 / layers));
  for (let i = 0; i < layers; i++) fillPoly(ctx, bleed(base, rand, rough, depth));
}

const ring = (x, y, rx, ry, n = 10, rot = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, c = Math.cos(a) * rx, s = Math.sin(a) * ry;
  return [x + c * Math.cos(rot) - s * Math.sin(rot), y + c * Math.sin(rot) + s * Math.cos(rot)];
});

// Tapered stroke along a quadratic curve, with dry-brush gaps.
function stroke(ctx, rand, [x0, y0], [cx, cy], [x1, y1], w0, w1, color, alpha) {
  const n = Math.max(8, Math.hypot(x1 - x0, y1 - y0) / 5), left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy), l = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * t) * (0.82 + rand() * 0.36) / 2;
    left.push([x - (dy / l) * w, y + (dx / l) * w]); right.unshift([x + (dy / l) * w, y - (dx / l) * w]);
  }
  ctx.fillStyle = rgba(color, alpha);
  fillPoly(ctx, [...left, ...right]);
}

/* ---------- scene ---------- */

function conifer(ctx, rand, x, base, height, color, alpha) {
  stroke(ctx, rand, [x, base], [x + 2, base - height / 2], [x, base - height], height * 0.022, 1.5, color, alpha * 1.3);
  const tiers = Math.round(height / 21);
  for (let i = 1; i < tiers; i++) {
    const k = i / tiers, y = base - height * 0.1 - k * height * 0.9;
    const span = (1 - k) * height * 0.21 * (0.72 + rand() * 0.5) + 4;
    for (const dir of [-1, 1]) {
      if (rand() < 0.1) continue;
      stroke(ctx, rand, [x, y], [x + dir * span * 0.5, y + span * 0.06], [x + dir * span, y + span * (0.3 + rand() * 0.16)], 11 * (1 - k) + 5, 1.5, color, alpha);
    }
  }
}

function trunk(ctx, rand, x, w, top, base, color, alpha, lean = 0) {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([x + lean * (1 - k) - (w / 2) * (0.66 + k * k * 0.5), top + (base - top) * k]); }
  for (let i = 12; i >= 0; i--) { const k = i / 12; pts.push([x + lean * (1 - k) + (w / 2) * (0.66 + k * k * 0.5), top + (base - top) * k]); }
  wash(ctx, rand, pts, color, alpha, { layers: 8, rough: 0.16, depth: 2 });
  for (let i = 0; i < w / 5; i++) {
    const px = x + (rand() - 0.5) * w * 0.7, y = top + rand() * (base - top) * 0.8, l = 60 + rand() * 220;
    stroke(ctx, rand, [px + lean * 0.5, y], [px + 4, y + l / 2], [px, y + l], 3.5, 1, color, alpha * 0.45);
  }
}

function scene(ctx, tint) {
  const rand = rng(2027);
  const dark = [52, 50, 48], ink = mix(dark, tint, 0.34), far = mix([150, 148, 144], tint, 0.45);

  const paper = ctx.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, '#FCFBF8'); paper.addColorStop(0.6, '#F4F0E8'); paper.addColorStop(1, '#EAE4D9');
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);

  ctx.translate(0, 150);   // leave open sky above for the writing

  // Mist in the chosen color. Few layers: very low alpha rounds per channel and shifts the hue.
  wash(ctx, rand, ring(200, 300, 420, 300), tint, 0.2, { layers: 4, rough: 0.7 });
  wash(ctx, rand, ring(960, 820, 340, 420), tint, 0.17, { layers: 4, rough: 0.7 });
  wash(ctx, rand, ring(420, 1150, 640, 190), tint, 0.16, { layers: 4, rough: 0.7 });

  // Forest, pale to dark.
  for (let i = 0; i < 17; i++) conifer(ctx, rand, 30 + i * 64 + rand() * 30, 1190 + rand() * 26, 190 + rand() * 210, far, 0.17);
  wash(ctx, rand, ring(540, 1190, 760, 60), [248, 245, 239], 0.55, { layers: 10 });
  for (const [x, h] of [[70, 620], [168, 430], [262, 300], [830, 330], [930, 470], [1022, 650]])
    conifer(ctx, rand, x, 1262 + rand() * 20, h, mix(far, ink, 0.45), 0.26);

  // Sun through the gaps.
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  for (const [x, w, a] of [[1010, 90, 0.8], [850, 150, 0.9], [650, 80, 0.7], [1180, 130, 0.8]]) {
    const g = ctx.createLinearGradient(x, 0, x - 560, 1300);
    g.addColorStop(0, `rgba(255,246,214,${a})`); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    fillPoly(ctx, [[x, -170], [x + w, -170], [x - 430 + w * 1.5, 1310], [x - 600, 1310]]);
  }
  ctx.restore();

  // Ground.
  wash(ctx, rand, [[-60, 1300], [200, 1278], [520, 1290], [820, 1276], [1140, 1298], [1140, 1480], [-60, 1480]], mix(ink, [190, 178, 158], 0.55), 0.4, { layers: 14, rough: 0.22 });
  for (const [x, w, lean] of [[18, 92, 20], [1056, 104, -24]]) trunk(ctx, rand, x, w, -190, 1420, ink, 0.66, lean);

  const fx = 690, fy = 1368;
  const glow = ctx.createRadialGradient(fx, fy - 50, 10, fx, fy - 50, 400);
  glow.addColorStop(0, 'rgba(255,196,112,.72)'); glow.addColorStop(0.35, 'rgba(255,190,120,.3)'); glow.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(fx - 400, fy - 450, 800, 800);

  bear(ctx, rand, 440, 1392, tint);
  fire(ctx, rand, fx, fy);

  for (let i = 0; i < 130; i++) {
    const x = rand() * W, y = 1370 + rand() * 80, l = 12 + rand() * 30;
    if (Math.abs(x - fx) < 95 && y < 1415) continue;
    stroke(ctx, rand, [x, y], [x + 2, y - l * 0.6], [x + (rand() - 0.5) * 18, y - l], 3.2, 0.8, ink, 0.34);
  }
}

function fire(ctx, rand, x, y) {
  // Smoke
  for (let i = 0; i < 3; i++)
    stroke(ctx, rand, [x + i * 7, y - 110], [x + 46 - i * 34, y - 230], [x + 8 + i * 15, y - 350 - i * 36], 16, 3, [255, 252, 246], 0.34);
  const flame = (w, h, dx, color, a) => wash(ctx, rand, [
    [x + dx - w * 0.5, y - 6], [x + dx - w * 0.56, y - h * 0.3], [x + dx - w * 0.2, y - h * 0.58], [x + dx - w * 0.1, y - h],
    [x + dx + w * 0.18, y - h * 0.66], [x + dx + w * 0.52, y - h * 0.36], [x + dx + w * 0.48, y - 6], [x + dx, y + 8],
  ], color, a, { layers: 10, rough: 0.24, depth: 2 });
  flame(112, 140, 0, [226, 112, 52], 0.72);
  flame(78, 102, 6, [244, 160, 66], 0.84);
  flame(42, 62, 2, [255, 226, 150], 0.92);
  const log = [74, 54, 42];
  stroke(ctx, rand, [x - 84, y + 20], [x, y + 2], [x + 78, y - 8], 21, 17, log, 0.92);
  stroke(ctx, rand, [x + 86, y + 20], [x, y + 6], [x - 76, y - 6], 20, 17, mix(log, [120, 90, 66], 0.35), 0.94);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(240,150,70,${0.3 + rand() * 0.5})`;
    ctx.beginPath(); ctx.arc(x + (rand() - 0.5) * 130, y - 120 - rand() * 170, 1.6 + rand() * 2.6, 0, 7); ctx.fill();
  }
}

// Seated in profile, facing the fire. Origin is the ground under the hips.
function bear(ctx, rand, ox, oy, tint) {
  const at = (pts) => pts.map(([x, y]) => [ox + x * 1.12, oy + y * 1.12]);
  const fur = [112, 84, 64], deep = [78, 58, 46], warm = [176, 130, 92], cream = [214, 182, 146];
  const body = { layers: 12, rough: 0.14, depth: 3 };

  wash(ctx, rand, ring(ox + 14, oy + 6, 165, 17), [60, 52, 46], 0.34, { layers: 8 });
  wash(ctx, rand, at(ring(-104, -34, 20, 19)), deep, 0.9, body);
  wash(ctx, rand, at([[-62, 2], [-98, -28], [-108, -82], [-94, -136], [-62, -176], [-20, -192], [22, -182], [48, -146], [60, -98], [60, -46], [40, 2]]), fur, 0.96, body);
  wash(ctx, rand, at([[10, -160], [42, -140], [57, -96], [56, -48], [34, -16], [14, -52], [8, -110]]), warm, 0.5, body);

  wash(ctx, rand, at(ring(-30, -284, 21, 21)), deep, 0.95, body);
  wash(ctx, rand, at(ring(32, -292, 20, 20)), fur, 0.95, body);
  wash(ctx, rand, at(ring(32, -290, 10, 10)), cream, 0.6, body);
  wash(ctx, rand, at(ring(4, -234, 66, 59, 12)), fur, 0.97, body);
  wash(ctx, rand, at(ring(58, -217, 31, 22, 10, 0.08)), cream, 0.94, body);
  wash(ctx, rand, at(ring(84, -227, 10, 8)), [44, 36, 32], 0.96, { layers: 6, rough: 0.1, depth: 2 });

  // A closed, contented eye and a small smile.
  const line = (a, c, b, w = 4) => stroke(ctx, rand, ...at([a, c, b]), w, w * 0.7, [44, 36, 32], 0.9);
  line([20, -244], [30, -234], [41, -243]);
  line([80, -211], [70, -202], [58, -206], 3.4);
  wash(ctx, rand, at(ring(22, -219, 12, 7)), [222, 128, 100], 0.34, body);

  // Near leg, foot and arm.
  wash(ctx, rand, at([[-40, 4], [-44, -34], [-10, -58], [40, -54], [84, -30], [108, -12], [106, 5], [40, 8]]), mix(fur, deep, 0.32), 0.95, body);
  wash(ctx, rand, at(ring(110, -20, 16, 27, 10, 0.16)), mix(fur, deep, 0.15), 0.96, body);
  wash(ctx, rand, at(ring(115, -20, 8, 14, 10, 0.16)), cream, 0.75, body);
  wash(ctx, rand, at([[-14, -148], [16, -150], [44, -112], [86, -84], [90, -68], [74, -58], [26, -76], [-10, -106]]), mix(fur, deep, 0.25), 0.95, body);

  // Scarf in the chosen color.
  const scarf = mix(tint, [120, 70, 60], 0.12);
  wash(ctx, rand, at([[-54, -194], [-20, -184], [22, -180], [54, -190], [58, -170], [24, -156], [-24, -160], [-60, -174]]), scarf, 0.97, body);
  wash(ctx, rand, at([[-48, -178], [-26, -172], [-38, -128], [-50, -98], [-76, -104], [-62, -140]]), mix(scarf, deep, 0.16), 0.96, body);
  for (let i = 0; i < 26; i++) {
    const x = -88 + rand() * 110, y = -36 - rand() * 110;
    stroke(ctx, rand, ...at([[x, y], [x - 2, y + 7], [x - 5, y + 15]]), 2.4, 0.8, deep, 0.3);
  }
}

/* ---------- text ---------- */

// Breaks between CJK characters, and at spaces for Latin words.
function wrap(ctx, text, max) {
  const parts = text.match(/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF][，。、！？；：」』）…]*|[^\s\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]+|\s+/gu) || [];
  const lines = []; let line = '';
  for (let part of parts) {
    if (ctx.measureText(line + part).width <= max) { line += part; continue; }
    if (line.trim()) lines.push(line.trim());
    line = part.trimStart();
    while (ctx.measureText(line).width > max) {          // a single unbroken run
      let n = line.length; while (n > 1 && ctx.measureText(line.slice(0, n)).width > max) n--;
      lines.push(line.slice(0, n)); line = line.slice(n);
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function fitted(ctx, text, x, y, max, maxLines, size, font) {
  let lines;
  const roomy = size - 10;   // shrink a little to avoid leaving one or two characters on the last line
  for (; ; size -= 2) {
    ctx.font = `${font[0]} ${size}px ${font[1]}`;
    lines = wrap(ctx, text, max);
    const widow = lines.length > 1 && lines.at(-1).length <= 2 && size > roomy;
    if ((lines.length <= maxLines(size) && !widow) || size <= 20) break;
  }
  lines.forEach((l, i) => ctx.fillText(l, x, y + size + i * size * 1.45));
  return y + lines.length * size * 1.45;
}

// What they wrote, set large in the open sky above the trees.
function words(ctx, state, lang) {
  const t = T[lang], x = 126, max = 830;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const label = (s, y) => { ctx.fillStyle = '#625F5B'; ctx.font = `500 27px ${SANS}`; ctx.fillText(s, x, y); ctx.fillStyle = INK; };
  ctx.fillStyle = '#625F5B'; ctx.font = `700 27px ${SANS}`; ctx.fillText([t.title, state.name].filter(Boolean).join('  ·  '), x, 142);
  label(t.wishLead, 262);
  const bottom = fitted(ctx, state.wish, x, 282, max, (s) => Math.floor(390 / (s * 1.45)), 54, lang === 'zh' ? [700, KAI] : [500, SERIF]);
  label(t.cardProphecy, bottom + 84);
  fitted(ctx, state.prophecy, x, bottom + 102, max, (s) => Math.floor(250 / (s * 1.45)), 36, [500, SANS]);
}

// Frosted glass: blur by shrinking and regrowing the pixels underneath.
function frost(ctx, canvas, x, y, w, h, r) {
  let src = canvas, sx = x, sy = y, sw = w, sh = h;
  for (const k of [4, 14, 36]) {
    const c = document.createElement('canvas'); c.width = Math.ceil(w / k); c.height = Math.ceil(h / k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    src = c; sx = sy = 0; sw = c.width; sh = c.height;
  }
  const path = () => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  ctx.save(); path(); ctx.clip(); ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, sw, sh, x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(255,255,255,.74)'); g.addColorStop(1, 'rgba(255,255,255,.5)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore();
  path(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
}

function record(ctx, canvas, state, lang, tint) {
  const t = T[lang], x = 72, y = 1590, w = W - 144, h = 250, left = x + 44, top = y + 36;
  frost(ctx, canvas, x, y, w, h, 20);
  const label = (s, lx, ly) => { ctx.font = `500 23px ${SANS}`; ctx.fillStyle = '#625F5B'; ctx.fillText(s, lx, ly); ctx.fillStyle = INK; };
  const symbol = SYMBOLS.find((s) => s.id === state.symbol);
  const name = (s, lx) => { ctx.font = `700 38px ${SANS}`; ctx.fillText(s, lx, top + 72); };

  ctx.save(); ctx.translate(left - 6, top - 6); ctx.scale(0.92, 0.92);
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = 'miter'; ctx.stroke(new Path2D(symbol.d)); ctx.restore();
  label(t.cardSymbol, left + 112, top + 24); name(symbol[lang], left + 112);

  const cx = left + 452;
  wash(ctx, rng(7), ring(cx + 42, top + 40, 43, 43), tint, 0.95, { layers: 10, rough: 0.2 });
  label(t.cardColor, cx + 112, top + 24); name(colorName(state.color, lang), cx + 112);

  ctx.fillStyle = 'rgba(60,56,52,.16)'; ctx.fillRect(left, top + 112, w - 88, 1);
  const row = top + 162, scents = state.scents.map((id) => SCENTS.find((s) => s.id === id));
  label(t.cardScent, left, row);
  const start = left + 92, room = x + w - 44 - start;
  let size = 36, total;
  do {
    size -= 2; ctx.font = `600 ${size}px ${SANS}`;
    total = scents.reduce((sum, s) => sum + ctx.measureText(s[lang][0]).width + size * 1.5, 0) - size * 0.5;
  } while (total > room && size > 18);
  let sx = start;
  for (const s of scents) {
    ctx.fillStyle = SCENT_COLOR; ctx.beginPath(); ctx.arc(sx + size * 0.3, row - size * 0.28, size * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = INK; ctx.fillText(s[lang][0], sx + size * 0.85, row);
    sx += ctx.measureText(s[lang][0]).width + size * 1.5;
  }

  if (state.code) {
    ctx.textAlign = 'center'; ctx.font = `600 26px ${SANS}`; ctx.fillStyle = '#625F5B';
    ctx.fillText(`${t.yourCode}  ${state.code}`, W / 2, y + h + 46);
    ctx.textAlign = 'left';
  }
}

// Peter on his way through the forest: a strip with one standing frame, then a walk cycle.
export const WALK_FRAMES = 8;
export function drawWalker(canvas, hex) {
  const fw = 440, fh = 310, k = 0.75;
  canvas.width = fw * (WALK_FRAMES + 1) * k; canvas.height = fh * k;
  const ctx = canvas.getContext('2d');
  const fur = [112, 84, 64], deep = [78, 58, 46], warm = [176, 130, 92], cream = [214, 182, 146], dark = [44, 36, 32];
  const scarf = mix(rgb(hex), [120, 70, 60], 0.12), soft = { layers: 7, rough: 0.14, depth: 2 };

  // The body never changes, so it is painted once and stamped into every frame.
  const body = document.createElement('canvas'); body.width = fw * k; body.height = fh * k;
  const b = body.getContext('2d'), rand = rng(88);
  b.scale(k, k); b.translate(190, 290);
  wash(b, rand, ring(-158, -126, 18, 17), deep, 0.92, soft);
  wash(b, rand, [[-128, -56], [-160, -96], [-154, -150], [-112, -188], [-44, -194], [30, -188], [84, -172], [104, -124], [90, -74], [40, -54], [-60, -48]], fur, 0.97, soft);
  wash(b, rand, [[-96, -66], [-40, -84], [40, -84], [84, -96], [76, -66], [34, -54], [-56, -50]], warm, 0.42, soft);
  wash(b, rand, [[70, -196], [42, -176], [6, -168], [-14, -146], [6, -132], [40, -146], [78, -160]], mix(scarf, deep, 0.16), 0.96, soft);
  wash(b, rand, [[58, -212], [92, -226], [126, -130], [104, -104], [76, -122]], scarf, 0.97, soft);
  wash(b, rand, ring(98, -236, 20, 20), deep, 0.95, soft);
  wash(b, rand, ring(146, -242, 19, 19), fur, 0.96, soft);
  wash(b, rand, ring(147, -240, 9, 9), cream, 0.6, soft);
  wash(b, rand, ring(130, -184, 61, 55, 12), fur, 0.98, soft);
  wash(b, rand, ring(180, -167, 29, 21, 10, 0.08), cream, 0.95, soft);
  wash(b, rand, ring(205, -177, 10, 8), dark, 0.96, { layers: 6, rough: 0.1, depth: 2 });
  stroke(b, rand, [143, -193], [153, -184], [164, -192], 4.4, 3, dark, 0.9);
  stroke(b, rand, [200, -161], [190, -152], [179, -156], 3.6, 2.4, dark, 0.85);
  wash(b, rand, ring(144, -168, 12, 7), [222, 128, 100], 0.34, soft);
  for (let i = 0; i < 22; i++) {
    const x = -130 + rand() * 190, y = -76 - rand() * 90;
    stroke(b, rand, [x, y], [x - 4, y + 5], [x - 11, y + 9], 2.4, 0.8, deep, 0.3);
  }

  const leg = (r, hip, phase, color, stand) => {
    const swing = stand ? 0 : Math.sin(phase) * 30, lift = stand ? 0 : Math.max(0, Math.cos(phase)) * 15;
    const x = hip + swing, y = -lift;
    wash(ctx, r, [[hip - 31, -106], [hip + 29, -106], [hip + 25 + swing * 0.5, -52], [x + 17, y - 12], [x + 27, y - 3], [x + 20, y + 3], [x - 17, y + 3], [x - 19, y - 16], [hip - 27 + swing * 0.4, -54]], color, 0.96, soft);
  };
  for (let i = 0; i <= WALK_FRAMES; i++) {
    const stand = i === 0, turn = ((i - 1) / WALK_FRAMES) * Math.PI * 2, bob = stand ? 0 : Math.abs(Math.sin(turn * 2)) * 3;
    ctx.save(); ctx.scale(k, k); ctx.translate(i * fw + 190, 290);
    wash(ctx, rng(3), ring(6, 2, 168, 11), [70, 56, 44], 0.24, { layers: 5, depth: 2 });
    leg(rng(5), -82, turn + Math.PI, deep, stand); leg(rng(6), 74, turn + Math.PI * 1.5, deep, stand);
    ctx.drawImage(body, -190, -290 - bob, fw, fh);
    leg(rng(7), -108, turn, mix(fur, deep, 0.22), stand); leg(rng(8), 48, turn + Math.PI / 2, mix(fur, deep, 0.22), stand);
    ctx.restore();
  }
}

// The same trees, far off in the fog, along the foot of every page.
export function drawForest(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * k; canvas.height = h * k;
  const ctx = canvas.getContext('2d'), rand = rng(41), unit = h / 420;
  ctx.scale(k * unit, k * unit);
  const width = w / unit;
  for (let x = -20; x < width + 40; x += 34 + rand() * 44) conifer(ctx, rand, x, 400, 130 + rand() * 130, [138, 142, 132], 0.2);
  for (let x = 10; x < width + 40; x += 90 + rand() * 150) conifer(ctx, rand, x, 430, 190 + rand() * 190, [112, 112, 100], 0.26);
}

export async function drawCard(canvas, state, lang) {
  const t = T[lang];
  const text = [t.title, state.name || '', t.yourCode, state.code || '', t.wishLead, t.cardProphecy, t.cardSymbol, t.cardColor, t.cardScent, state.prophecy, state.wish, colorName(state.color, lang),
    ...SYMBOLS.map((s) => s[lang]), ...SCENTS.map((s) => s[lang][0])].join('');
  // Canvas text needs its font slices loaded up front. Fall back to system fonts when offline.
  await Promise.race([
    Promise.all([...[`700 40px ${KAI}`, `500 40px ${SERIF}`, ...[500, 600, 700].map((w) => `${w} 40px ${SANS}`)].map((font) => document.fonts.load(font, text))]).catch(() => {}),
    new Promise((done) => setTimeout(done, 6000)),
  ]);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d'), tint = rgb(state.color);
  ctx.save(); scene(ctx, tint); ctx.restore();
  words(ctx, state, lang);
  record(ctx, canvas, state, lang, tint);
}
