// Small botanical drawings for the scent cards. Layered translucent shapes, so
// overlaps darken the way watercolor does.

const f = (n) => Number(n.toFixed(1));
const at = (x, y, deg, body) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})">${body}</g>`;
const ring = (n, draw, from = 0) => Array.from({ length: n }, (_, i) => draw(from + (i * 360) / n, i)).join('');
const line = (d, color, width = 1.4, opacity = 0.7) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill, opacity = 0.8) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" fill-opacity="${opacity}"/>`;

// Pointed leaf or petal growing upward from the origin.
const blade = (l, w, fill, opacity = 0.75, vein = '') =>
  `<path d="M0 0C${w} ${f(-l * 0.25)} ${f(w * 0.9)} ${f(-l * 0.72)} 0 ${-l}C${f(-w * 0.9)} ${f(-l * 0.72)} ${-w} ${f(-l * 0.25)} 0 0Z" fill="${fill}" fill-opacity="${opacity}"/>` +
  (vein && line(`M0 -2V${f(-l * 0.84)}`, vein, 1, 0.55));
// Round-tipped petal.
const petal = (l, w, fill, edge, opacity = 0.9) =>
  `<path d="M0 0C${f(w * 0.5)} ${f(-l * 0.3)} ${w} ${f(-l * 0.55)} ${f(w * 0.8)} ${f(-l * 0.82)}C${f(w * 0.55)} ${f(-l * 1.05)} ${f(-w * 0.55)} ${f(-l * 1.05)} ${f(-w * 0.8)} ${f(-l * 0.82)}C${-w} ${f(-l * 0.55)} ${f(-w * 0.5)} ${f(-l * 0.3)} 0 0Z" fill="${fill}" fill-opacity="${opacity}" stroke="${edge}" stroke-opacity=".45" stroke-width="1"/>`;

// Leaf with a toothed edge and side veins.
function mintLeaf(l, w, fill, vein) {
  const right = [], left = [], n = 6;
  for (let i = 1; i <= n; i++) {
    const k = i / (n + 0.6), x = w * Math.sin(Math.PI * k ** 0.8);
    right.push(`L${f(x * 1.06)} ${f(-l * k)}L${f(x * 0.9)} ${f(-l * k - 1.5)}`);
    left.unshift(`L${f(-x * 0.9)} ${f(-l * k - 1.5)}L${f(-x * 1.06)} ${f(-l * k)}`);
  }
  const side = [0.25, 0.45, 0.65].map((k) => `M0 ${f(-l * k)}L${f(w * 0.62)} ${f(-l * (k + 0.16))}M0 ${f(-l * k)}L${f(-w * 0.62)} ${f(-l * (k + 0.16))}`).join('');
  return `<path d="M0 0${right.join('')}L0 ${-l}${left.join('')}Z" fill="${fill}" fill-opacity=".72" stroke="${fill}" stroke-linejoin="round"/>` +
    line(`M0 0V${f(-l * 0.9)}${side}`, vein, 1, 0.5);
}

function citrus() {
  const wedge = '<path d="M0 -5L9.4 -25Q0 -31.5 -9.4 -25Z" fill="#F0A24A" fill-opacity=".82" stroke="#F0A24A" stroke-opacity=".8" stroke-width="2.4" stroke-linejoin="round"/>';
  return at(68, 30, 42, blade(34, 11, '#8FA571', 0.8, '#5F7448')) +
    dot(46, 56, 37, '#E8913A', 0.85) + dot(46, 56, 33, '#FFF3DC', 0.95) +
    ring(8, (a) => at(46, 56, a, wedge)) + line('M28 42Q34 33 44 30', '#fff', 2, 0.55);
}

const mint = () =>
  line('M50 96Q52 74 50 52', '#6E9478', 2.4) +
  at(50, 78, 72, mintLeaf(36, 12, '#8DB99A', '#4F7B60')) + at(50, 78, -72, mintLeaf(36, 12, '#8DB99A', '#4F7B60')) +
  at(50, 56, 38, mintLeaf(40, 14, '#7FB08F', '#4A765B')) + at(50, 56, -38, mintLeaf(40, 14, '#7FB08F', '#4A765B')) +
  at(50, 54, 0, mintLeaf(44, 14, '#9CC7A6', '#4F7B60'));

function eucalyptus() {
  const pairs = [[36, 84, 14], [41, 68, 13.5], [47, 52, 12.5], [54, 37, 11], [62, 24, 9]];
  const coin = (r, shade) => `<ellipse cy="${-r}" rx="${f(r * 0.92)}" ry="${r}" fill="${shade}" fill-opacity=".72"/>` + line(`M0 0V${f(-r * 1.5)}`, '#55786F', 1, 0.5);
  return line('M32 97Q42 58 68 13', '#7D8F7C', 2.2) +
    pairs.map(([x, y, r], i) => at(x, y, 92, coin(r, i % 2 ? '#8FB3A9' : '#7FA69C')) + at(x, y, -50, coin(r, i % 2 ? '#7FA69C' : '#9DBDB3'))).join('') +
    at(68, 14, 24, coin(6.5, '#A9C6BC'));
}

function lavender() {
  const spike = (x, y, deg, n) => at(x, y, deg,
    line('M0 0V-52', '#8C9C78', 1.8) +
    Array.from({ length: n }, (_, i) => {
      const yy = -26 - i * 7, s = 1 - (i / n) * 0.45;
      return [-1, 0, 1].map((d) => `<ellipse cx="${f(d * 5.4 * s)}" cy="${f(yy - (d ? 0 : 3))}" rx="${f(3.5 * s)}" ry="${f(5 * s)}" transform="rotate(${d * 28} ${f(d * 5.4 * s)} ${yy})" fill="${d ? '#9C8DC2' : '#B3A5D3'}" fill-opacity=".82"/>`).join('');
    }).join(''));
  return at(50, 97, -24, blade(38, 4, '#98A883', 0.7)) + at(50, 97, 26, blade(36, 4, '#98A883', 0.7)) +
    spike(46, 97, -15, 7) + spike(56, 97, 17, 7) + spike(51, 97, 1, 9);
}

const rose = () =>
  at(34, 74, -118, blade(34, 11, '#8DA27A', 0.8, '#5E7350')) + at(66, 74, 122, blade(34, 11, '#8DA27A', 0.8, '#5E7350')) +
  ring(5, (a) => at(50, 48, a, petal(36, 23, '#DE9C9A', '#A85F62', 0.72)), 14) +
  ring(5, (a) => at(50, 48, a, petal(26, 17, '#D4827F', '#9C5054', 0.68)), 50) +
  dot(50, 48, 12, '#C46C6C', 0.75) +
  line('M50 48C54 45 55 51 50 53C43 55 41 45 48 41C57 37 63 48 57 56', '#8F4347', 1.6, 0.7);

const jasmine = () =>
  at(32, 66, -128, blade(36, 11, '#8EA67C', 0.8, '#5B7350')) + at(70, 66, 118, blade(32, 10, '#8EA67C', 0.8, '#5B7350')) +
  ring(5, (a) => at(50, 47, a, petal(39, 14, '#FFFBEF', '#A39163', 0.95) + line('M0 -9V-26', '#CDBE92', 1, 0.6))) +
  dot(50, 47, 6, '#EBCB74', 0.9) + dot(50, 47, 2.6, '#B98F3C', 0.7);

const chamomile = () =>
  line('M50 46Q55 76 47 98', '#8FA272', 2.2) +
  line('M52 72L68 62M52 72L70 72M51 80L34 70M51 80L32 80M59 67L62 59M43 75L39 68', '#8FA272', 1.6) +
  ring(13, (a) => at(50, 40, a, petal(32, 6.6, '#FFFCF3', '#A39672', 0.95))) +
  dot(50, 40, 12, '#EDBD4F', 0.95) + ring(7, (a) => at(50, 40, a, dot(0, -7, 1.3, '#B47E22', 0.55))) + dot(50, 40, 1.6, '#B47E22', 0.5);

function pine() {
  const sprig = (len) => {
    let d = '';
    for (let y = 4; y < len; y += 4) { const s = 21 - (y / len) * 7; d += `M0 ${-y}L${f(s * 0.72)} ${f(-y - s)}M0 ${-y}L${f(-s * 0.72)} ${f(-y - s)}`; }
    return line(`${d}M0 ${-len}V${-len - 14}`, '#5F8768', 1.9, 0.75) + line(`M0 0V${-len}`, '#8A6B4C', 2.4);
  };
  let cone = '';
  for (const [y, w, n] of [[-29, 7, 2], [-23, 11, 3], [-16, 13, 3], [-9, 12, 3], [-3, 8, 2]])
    for (let i = 0; i < n; i++) cone += `<path d="M${f(-w + (i * 2 * w) / n)} ${y}q${f(w / n)} 9 ${f((2 * w) / n)} 0q${f(-w / n)} -6 ${f((-2 * w) / n)} 0Z" fill="#8F6441" fill-opacity=".85" stroke="#694628" stroke-opacity=".5" stroke-width=".9"/>`;
  return at(26, 92, 38, sprig(66)) + at(40, 76, -18, sprig(40)) +
    at(68, 90, -14, `<ellipse cy="-15" rx="13.5" ry="18.5" fill="#B58A62" fill-opacity=".85"/>${cone}`);
}

// Two pale logs, end grain facing out, with a flat cypress sprig.
function hinoki() {
  const log = (x, y, r) => `<path d="M${x} ${y - r}H${x + 34}a${f(r * 0.5)} ${r} 0 0 1 0 ${2 * r}H${x}Z" fill="#D9AE7E" fill-opacity=".8"/>` +
    line(`M${x + 12} ${y - r + 5}H${x + 34}M${x + 15} ${y + 3}H${x + 37}`, '#A97B4D', 1, 0.45) +
    `<ellipse cx="${x}" cy="${y}" rx="${f(r * 0.86)}" ry="${r}" fill="#F3DBB6" fill-opacity=".97" stroke="#B98957" stroke-opacity=".6" stroke-width="1.4"/>` +
    [0.68, 0.42, 0.18].map((k) => `<ellipse cx="${x - 1}" cy="${y}" rx="${f(r * 0.86 * k)}" ry="${f(r * k)}" fill="none" stroke="#BF8F5C" stroke-opacity=".6"/>`).join('');
  const frond = (l) => line(`M0 0V${-l}`, '#6F8F62', 2.6) + [0.25, 0.45, 0.65, 0.84].map((k) => {
    const s = (1 - k) * l * 0.5 + 5;
    return line(`M0 ${f(-l * k)}l${f(s)} ${f(-s * 0.8)}M0 ${f(-l * k)}l${f(-s)} ${f(-s * 0.8)}`, '#7E9F70', 4, 0.7);
  }).join('');
  return at(60, 50, 22, frond(44)) + at(56, 50, -24, frond(36)) + log(42, 76, 19) + log(30, 58, 16);
}

// Split sticks tied in a bundle.
function sandalwood() {
  const stick = (x, y, deg, l, face) => at(x, y, deg,
    `<path d="M-6 0L-5 ${-l}L5 ${-l - 2}L6 0Z" fill="${face}" fill-opacity=".88"/><path d="M-5 ${-l}L0 ${-l - 6}L9 ${-l - 7}L5 ${-l - 2}Z" fill="#EBCBA2" fill-opacity=".95"/><path d="M6 0L5 ${-l - 2}L9 ${-l - 7}L10 -4Z" fill="#8E5D3B" fill-opacity=".7"/>` +
    line(`M-2 -6L-1.5 ${-l + 6}M2.5 -12V${-l + 12}`, '#7A4B2D', 0.9, 0.45));
  return stick(30, 92, -12, 64, '#C08A5E') + stick(72, 92, 16, 60, '#B57E54') + stick(44, 95, -4, 74, '#CB9769') + stick(58, 95, 6, 68, '#BD875B') +
    '<path d="M26 64Q50 72 79 62L78 70Q50 80 27 72Z" fill="#F1E3C8" fill-opacity=".95" stroke="#A58A5E" stroke-opacity=".45"/>' +
    line('M52 74l-9 12M54 74l7 13', '#D8C49D', 2.4, 0.95);
}

// Splintered slivers of heartwood, dark where the resin has settled.
function agarwood() {
  const sliver = (x, y, deg, k, face) => at(x, y, deg, `<g transform="scale(${k})">` +
    `<path d="M-44 4L-36 -3L-40 -8L-26 -12L4 -15L30 -12L38 -7L34 -3L45 1L36 7L39 11L16 14L-14 13L-33 11L-30 7Z" fill="${face}" fill-opacity=".9"/>` +
    '<path d="M-24 2Q-10 -8 8 -5T32 0Q18 8 0 7T-24 2Z" fill="#3E281C" fill-opacity=".66"/>' +
    '<path d="M-20 -10Q-4 -13 14 -12Q4 -8 -8 -8Z" fill="#4A3022" fill-opacity=".5"/>' +
    line('M-34 -4Q-18 -9 -6 -9M-32 7Q-10 11 20 10M16 -9L32 -7M-38 3L-28 2', '#4A3022', 1.3, 0.55) +
    line('M-12 1Q2 -4 18 0', '#D9A15E', 1.5, 0.75) + '</g>');
  return '<ellipse cx="50" cy="87" rx="40" ry="4.5" fill="#6B4A33" fill-opacity=".14"/>' +
    sliver(56, 32, -24, 0.8, '#B28A63') + sliver(46, 54, 9, 0.92, '#A0764F') + sliver(52, 75, -5, 1, '#93694A');
}

const vanilla = () =>
  line('M22 94Q30 56 76 30', '#5E3F2C', 5.5, 0.82) + line('M36 97Q48 66 88 50', '#734F37', 5, 0.8) + line('M25 88Q34 58 72 34', '#A67D5C', 1.2, 0.6) +
  line('M76 30q6 -3 5 -8M88 50q6 -2 6 -7', '#5E3F2C', 2.4, 0.75) +
  ring(5, (a) => at(38, 38, a, blade(33, 11, '#FBEFC6', 0.95) + line('M0 -6V-24', '#CDB368', 1, 0.6)), -90) +
  ring(5, (a) => at(38, 38, a, `<path d="M0 0C11 -8 10 -24 0 -33C-10 -24 -11 -8 0 0Z" fill="none" stroke="#B39A55" stroke-opacity=".5"/>`), -90) +
  '<path d="M38 34C48 36 50 46 44 53Q38 57 32 53C26 46 28 36 38 34Z" fill="#F0CE72" fill-opacity=".92" stroke="#B08A35" stroke-opacity=".5"/>' + dot(38, 42, 3, '#B98A33', 0.6);

const DRAW = { citrus, mint, eucalyptus, lavender, rose, jasmine, chamomile, pine, hinoki, sandalwood, agarwood, vanilla };

export const scentIcon = (id) => `<svg class="scent-art" viewBox="0 0 100 100" aria-hidden="true">${DRAW[id]()}</svg>`;
