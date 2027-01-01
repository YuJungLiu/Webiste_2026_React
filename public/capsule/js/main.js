import { T, SYMBOLS, SCENTS, TEXT_LIMIT, NAME_LIMIT, OPEN_AT } from './content.js';
import { createInk } from './ink.js';
import { mountWheel, hexToHsl, colorName } from './wheel.js';
import { BOTTLE_SVG, setLiquid, drop, mountDrag, isFull } from './bottle.js';
import { scentIcon } from './icons.js';
import { openCapsule, sealCapsule, newCode, readDraft, writeDraft, clearDraft, previewMode } from './store.js';
import { drawCard, drawForest, drawWalker } from './card.js';

const $ = (sel, root = document) => root.querySelector(sel);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const stage = $('#stage'), backBtn = $('#back'), progress = $('#progress');
const ink = createInk($('#ink'));
const forest = $('#forest');
let forestWidth = 0;
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 8), { passive: true });

// Phones resize the viewport height while scrolling. Only a new width needs new trees.
const growForest = () => { if (innerWidth !== forestWidth) { forestWidth = innerWidth; drawForest(forest); } };
addEventListener('resize', growForest); growForest();
const DEFAULT_COLOR = '#7C9CB0';
const themeColor = $('meta[name="theme-color"]'), PAPER = themeColor.content;

// Peter stands at the foot of the page and walks on with every step, wearing the chosen color.
const bear = $('#bear'), walker = $('canvas', bear);
let bearAt = 0, scarf = '', restTimer;
function walkTo(depth) {
  const color = state.color || DEFAULT_COLOR;
  if (color !== scarf) { scarf = color; drawWalker(walker, color); }
  if (depth === bearAt) return;
  bear.classList.toggle('back', depth < bearAt);
  bear.classList.add('walking');
  bearAt = depth;
  clearTimeout(restTimer);
  restTimer = setTimeout(() => bear.classList.remove('walking', 'back'), 2600);
}
// Only the color step blooms in a hue. Everything else spreads as ink or soft light.
const INK_BLOOM = { color: '#EEDFC9' };
const LIGHT_BLOOM = { color: '#FFF5E4', light: true };

const readLang = () => { try { return localStorage.getItem('capsule-lang'); } catch { return null; } };
let lang = readLang() || (navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en');
const t = () => T[lang];

const blank = () => ({ code: '', name: '', symbol: null, color: null, prophecy: '', wish: '', scents: [], step: 1, sealedAt: null });
// The code is created at the seal. Before that, answers are kept as a draft in this browser.
let state = { ...blank(), ...(readDraft() || {}) };
let entry = { name: state.name, code: '', returning: false };   // what is typed on the welcome form
let screen = 'welcome';   // welcome | 1..5 | review | seal | end
let busy = false;
let editing = false;       // one answer was reopened from the review page
let picked = null;         // wheel position before it is confirmed

/* ---------- shell ---------- */

const symbolSvg = (s) => `<svg viewBox="-4 -4 108 108" class="glyph" aria-hidden="true"><path d="${s.d}"/></svg>`;

function renderBar() {
  const step = screen === 'review' ? 6 : screen;
  const inSteps = typeof step === 'number';
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  document.title = t().title;
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));

  backBtn.hidden = !inSteps;
  backBtn.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg><span>${editing ? t().backToReview : t().back}</span>`;
  backBtn.setAttribute('aria-label', editing ? t().backToReview : t().back);

  progress.hidden = !inSteps;
  if (!inSteps) return;
  progress.setAttribute('aria-label', t().progress);
  progress.innerHTML = `
    <ol style="--done:${Math.min(1, (step - 1) / 4)}">${t().steps.map((name, i) => {
      const n = i + 1, kind = n < step ? 'done' : n === step ? 'now' : 'todo';
      return `<li class="${kind}"><button type="button" data-step="${n}" ${n >= step ? 'disabled' : ''}
        ${n === step ? 'aria-current="step"' : ''} aria-label="${n} / 5 ${name}"></button></li>`;
    }).join('')}</ol>
    <p>${step > 5 ? '' : `${step} / 5`}<b>${t().steps[step - 1] || t().reviewStep}</b></p>`;
}

function render() {
  document.body.dataset.screen = screen;
  renderBar();
  const depth = typeof screen === 'number' ? screen : { welcome: 0, review: 5, seal: 5.5, end: 6 }[screen];
  ink.setScene(depth);
  document.body.style.setProperty('--walk', depth / 6);
  walkTo(depth);
  ink.setDensity(0);
  VIEWS[screen]();
  if (previewMode) stage.insertAdjacentHTML('beforeend', `<p class="preview-tag">${t().preview}</p>`);
  window.scrollTo(0, 0);
}

async function go(next, bloom) {
  if (busy) return;
  busy = true;
  stage.classList.add('leaving');
  if (bloom) {
    themeColor.content = bloom.color;   // the phone's status bar joins in
    await ink.bloom(bloom.x, bloom.y, bloom.color, bloom.light);
  } else {
    await wait(380);
  }
  screen = next;
  if (typeof next !== 'number') editing = false;
  if (typeof next === 'number') { state.step = next; }
  render();
  if (bloom) { ink.dissolve(); themeColor.content = PAPER; }
  stage.classList.remove('leaving');
  stage.focus({ preventScroll: true });
  busy = false;
}

function back() {
  if (editing) return go('review');
  if (screen === 'review') return go(5);
  go(screen === 1 ? 'welcome' : screen - 1);
}

const centerOf = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
const answers = () => ({ name: state.name, symbol: state.symbol, color: state.color, prophecy: state.prophecy, wish: state.wish, scents: state.scents });
// An answer changed from the review page goes straight back there.
const after = (next) => (editing ? 'review' : next);
const saveDraft = (step) => writeDraft({ ...state, step });

function begin(input, btn, msg) {
  const name = input.value.replace(/\s+/g, ' ').trim();
  if (!name) { msg.textContent = t().nameNeeded; input.focus(); return; }
  // The same name picks up where it left off. A different name is a different person.
  if (name !== state.name) { state = { ...blank(), name }; picked = null; }
  entry.name = name;
  saveDraft(state.step);
  go(state.step, { ...centerOf(btn), ...LIGHT_BLOOM });
}

async function openSealed(input, btn, msg) {
  const code = input.value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) { msg.textContent = t().codeShort; input.focus(); return; }
  btn.disabled = true; btn.textContent = t().opening;
  try {
    const saved = await openCapsule(code);
    state = { ...blank(), ...saved, code };
    go('end', { ...centerOf(btn), ...LIGHT_BLOOM });
  } catch (err) {
    msg.textContent = { not_found: t().codeWrong, not_ready: t().notReady }[err.message] || t().offline;
    btn.disabled = false; btn.textContent = t().open;
  }
}

// The code is saved with the draft first, so a retry after a lost reply reuses it
// instead of sealing a second copy.
async function seal() {
  for (let tries = 0; ; tries++) {
    state.code ||= newCode();
    saveDraft(5);
    try {
      return await sealCapsule(state.code, answers());
    } catch (err) {
      if (err.message !== 'taken' || tries === 4) throw err;
      state.code = '';
    }
  }
}

backBtn.addEventListener('click', back);
progress.addEventListener('click', (e) => {
  const n = Number(e.target.dataset?.step);
  if (!n || busy) return;
  if (screen === 'review') editing = true;
  go(n);
});
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
  if (busy || lang === b.dataset.lang) return;
  lang = b.dataset.lang;
  try { localStorage.setItem('capsule-lang', lang); } catch { /* storage may be blocked */ }
  render();
}));

/* ---------- screens ---------- */

const VIEWS = {
  welcome() {
    const returning = entry.returning;
    stage.innerHTML = `
      <section class="screen welcome">
        <h1 class="poem">${t().poem.map((l) => `<span>${l}</span>`).join(' ')}</h1>
        <div class="welcome-side">
          <p class="kicker">${t().title}</p>
          <p class="lead">${t().invite}</p>
          <form class="glass gate" novalidate>
            <label for="entry">${returning ? t().codeLabel : t().nameLabel}</label>
            <div class="gate-row">
              ${returning
                ? `<input id="entry" class="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="gate-msg" value="${esc(entry.code)}" />`
                : `<input id="entry" maxlength="${NAME_LIMIT}" autocomplete="name" spellcheck="false" aria-describedby="gate-msg" value="${esc(entry.name)}" />`}
              <button class="btn" type="submit">${returning ? t().open : t().enter}</button>
            </div>
            <p class="msg" id="gate-msg" role="alert"></p>
          </form>
          <div class="gate-foot">
            <p class="privacy">${t().privacy}</p>
            <button type="button" class="link">${returning ? t().noCode : t().haveCode}</button>
          </div>
        </div>
      </section>`;
    const form = $('form', stage), input = $('#entry'), msg = $('#gate-msg'), btn = $('.btn', form);
    input.addEventListener('input', () => { msg.textContent = ''; entry[returning ? 'code' : 'name'] = input.value; });
    $('.gate-foot .link').addEventListener('click', () => {
      if (busy) return;
      entry.returning = !returning;
      render();
      $('#entry').focus();
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (busy || btn.disabled) return;
      if (returning) openSealed(input, btn, msg); else begin(input, btn, msg);
    });
  },

  1() {
    stage.innerHTML = `
      <section class="screen">
        <header class="head"><h1>${t().symbolTitle}</h1><p>${t().symbolSub}</p></header>
        <div class="glass signs">${SYMBOLS.map((s) => `
          <button type="button" class="sign" data-id="${s.id}" aria-pressed="${state.symbol === s.id}">
            ${symbolSvg(s)}<span class="word">${s[lang]}</span><span class="origin" lang="lv">${s.sign}</span>
          </button>`).join('')}</div>
      </section>`;
    stage.querySelectorAll('.sign').forEach((b) => b.addEventListener('click', () => {
      if (busy) return;
      state.symbol = b.dataset.id;
      b.classList.add('lit');
      $('.signs').classList.add('chosen');
      saveDraft(2);
      go(after(2), { ...centerOf($('.glyph', b)), ...LIGHT_BLOOM });
    }));
  },

  2() {
    const initial = picked || state.color || DEFAULT_COLOR;
    stage.innerHTML = `
      <section class="screen">
        <header class="head"><h1>${t().colorTitle}</h1><p>${t().colorSub}</p></header>
        <div class="palette">
          <div class="wheel" tabindex="0" role="application" aria-label="${t().wheel}" aria-describedby="picked">
            <canvas></canvas><span class="wheel-thumb"></span>
          </div>
          <div class="palette-side">
            <p class="picked" id="picked" aria-live="polite"><b></b><span></span></p>
            <label class="depth"><span>${t().lightness}</span><input type="range" min="12" max="88" /></label>
            <button type="button" class="btn">${t().colorConfirm}</button>
          </div>
        </div>
      </section>`;
    const side = $('.palette-side');
    let current = initial;
    mountWheel($('.wheel'), $('input[type=range]'), hexToHsl(initial), (hex, c) => {
      current = picked = hex;
      side.style.setProperty('--picked', hex);
      side.style.setProperty('--pure', `hsl(${c.h} ${c.s * 100}% 50%)`);
      $('.picked b').textContent = colorName(hex, lang);
      $('.picked span').textContent = hex;
    });
    $('.btn', side).addEventListener('click', () => {
      if (busy) return;
      state.color = current;
      saveDraft(3);
      go(after(3), { ...centerOf($('.wheel-thumb')), color: current });
    });
  },

  3() {
    stage.innerHTML = `
      <section class="screen">
        <svg class="leaf" viewBox="0 0 120 150" aria-hidden="true">
          <path class="leaf-wash" d="M60 8 C92 34 108 70 92 102 C84 118 70 126 60 130 C48 126 34 116 27 100 C14 68 30 32 60 8Z"/>
          <path class="leaf-vein" d="M60 14 C58 54 62 96 58 146 M59 46 L40 34 M60 46 L80 33 M60 66 L34 54 M60 67 L90 54 M60 88 L32 78 M60 89 L90 78 M60 108 L42 102 M60 108 L78 102"/>
        </svg>
        <header class="head"><h1>${t().prophecyTitle}</h1><p>${t().prophecySub}</p></header>
        <form class="glass write" novalidate>
          <textarea id="words" rows="3" maxlength="${TEXT_LIMIT}" aria-label="${t().steps[2]}" placeholder="${t().prophecyPlaceholder}">${esc(state.prophecy)}</textarea>
          ${writeFoot()}
        </form>
      </section>`;
    mountWriting('prophecy', 4);
  },

  4() {
    stage.innerHTML = `
      <section class="screen">
        <header class="head"><h1>${t().wishTitle}</h1><p>${t().wishSub}</p></header>
        <form class="glass write letter" novalidate>
          <label for="words">${t().wishLead}</label>
          <textarea id="words" rows="3" maxlength="${TEXT_LIMIT}" placeholder="${t().wishPlaceholder}">${esc(state.wish)}</textarea>
          ${writeFoot()}
        </form>
      </section>`;
    mountWriting('wish', 5);
  },

  5() {
    stage.innerHTML = `
      <section class="screen">
        <header class="head"><h1>${t().scentTitle}</h1><p>${t().scentSub}</p></header>
        <div class="lab">
          <div class="bottle-side">
            <div class="bottle">${BOTTLE_SVG}</div>
            <div class="inside" aria-live="polite"></div>
            <button type="button" class="btn blend">${t().scentDone}</button>
          </div>
          <div class="scents">${SCENTS.map((s) => `
            <button type="button" class="scent" data-scent="${s.id}">
              ${scentIcon(s.id)}<b>${s[lang][0]}</b><span>${s[lang][1]}</span>
            </button>`).join('')}</div>
        </div>
      </section>`;
    const bottle = $('.bottle'), inside = $('.inside'), done = $('.blend');
    const mark = () => stage.querySelectorAll('.scent').forEach((c) => c.setAttribute('aria-pressed', state.scents.includes(c.dataset.scent)));
    const update = (note) => {
      setLiquid(bottle, state.scents.length);
      mark();
      inside.innerHTML = note ? `<p>${note}</p>` : !state.scents.length ? `<p>${t().scentEmpty}</p>` :
        `<p class="picked">${state.scents.map((id) => SCENTS.find((x) => x.id === id)[lang][0]).join(lang === 'zh' ? '、' : ', ')}</p>` +
        state.scents.map((id) => {
          const s = SCENTS.find((x) => x.id === id);
          return `<button type="button" data-out="${id}" aria-label="${t().scentRemove} ${s[lang][0]}">${s[lang][0]}<i aria-hidden="true">×</i></button>`;
        }).join('');
      done.disabled = !state.scents.length;
    };
    let noteTimer;
    const takeOut = (id) => { clearTimeout(noteTimer); state.scents = state.scents.filter((x) => x !== id); update(); };
    // Choosing a scent that is already in the bottle takes it out again.
    mountDrag(stage.querySelectorAll('.scent'), bottle, (id) => {
      if (busy) return;
      if (state.scents.includes(id)) { takeOut(id); return; }
      clearTimeout(noteTimer);
      if (isFull(state.scents)) {
        update(t().scentFull);
        noteTimer = setTimeout(() => inside.isConnected && update(), 2400);
        return;
      }
      drop(bottle);
      state.scents = [...state.scents, id];
      mark();
      setTimeout(() => inside.isConnected && update(), ink.calm ? 0 : 420);
    });
    inside.addEventListener('click', (e) => {
      const out = e.target.closest('[data-out]');
      if (out && !busy) takeOut(out.dataset.out);
    });
    done.addEventListener('click', () => { if (!busy) { saveDraft(5); go('review'); } });
    update();
  },

  review() {
    const symbol = SYMBOLS.find((x) => x.id === state.symbol);
    const scents = state.scents.map((id) => SCENTS.find((x) => x.id === id)[lang][0]);
    const rows = [
      `${symbolSvg(symbol)}<b>${symbol[lang]}</b>`,
      `<i class="swatch" style="background:${esc(state.color)}"></i><b>${colorName(state.color, lang)}</b>`,
      `<span>${esc(state.prophecy)}</span>`,
      `<span>${esc(state.wish)}</span>`,
      `<b>${scents.join(lang === 'zh' ? '、' : ', ')}</b>`,
    ];
    stage.innerHTML = `
      <section class="screen">
        <header class="head"><h1>${t().reviewTitle}</h1><p>${t().reviewSub}</p></header>
        <div class="glass review">
          <label class="row"><span class="row-name">${t().nameLabel}</span>
            <input id="review-name" maxlength="${NAME_LIMIT}" autocomplete="name" spellcheck="false" value="${esc(state.name)}" /></label>
          ${rows.map((value, i) => `
          <button type="button" class="row" data-edit="${i + 1}">
            <span class="row-name">${t().steps[i]}</span><span class="row-value">${value}</span><span class="row-edit">${t().edit}</span>
          </button>`).join('')}
        </div>
        <div class="seal-now"><button type="button" class="btn">${t().seal}</button><p class="msg" role="alert"></p></div>
      </section>`;
    const nameInput = $('#review-name'), btn = $('.seal-now .btn'), msg = $('.seal-now .msg');
    nameInput.addEventListener('input', () => {
      msg.textContent = '';
      const name = nameInput.value.replace(/\s+/g, ' ').trim();
      if (name) { state.name = entry.name = name; saveDraft(5); }
    });
    stage.querySelectorAll('[data-edit]').forEach((row) => row.addEventListener('click', () => {
      if (busy) return;
      editing = true;
      go(Number(row.dataset.edit));
    }));
    btn.addEventListener('click', async () => {
      if (busy) return;
      if (!nameInput.value.trim()) { msg.textContent = t().nameNeeded; nameInput.focus(); return; }
      busy = true;
      btn.disabled = true; btn.textContent = t().sealing; msg.textContent = '';
      try {
        const sealed = await seal();   // sets state.code, so wait before copying state
        state = { ...state, ...sealed };
        busy = false;
        go('seal', { ...centerOf(btn), ...LIGHT_BLOOM });
      } catch {
        busy = false;
        msg.textContent = t().sealFail;
        btn.disabled = false; btn.textContent = t().seal;
      }
    });
  },

  seal() {
    stage.innerHTML = `
      <section class="screen sealing">
        <div class="bottle finale">${BOTTLE_SVG}</div>
        <header class="head"><h1>${t().sealTitle}</h1><p>${t().sealSub}</p></header>
        <div class="seal-row"><button type="button" class="btn">${t().openCard}</button></div>
      </section>`;
    const bottle = $('.bottle');
    setLiquid(bottle, state.scents.length);
    $('.seal-row .btn').addEventListener('click', () => go('end', { ...centerOf(bottle), ...LIGHT_BLOOM }));
  },

  end() {
    // Kept until the code is on screen, so closing the page a moment too early loses nothing.
    if (readDraft()?.code === state.code) clearDraft();
    const opened = Date.now() >= OPEN_AT.getTime();
    stage.innerHTML = `
      <section class="screen end">
        <blockquote class="blessing">
          <p>${t().blessing.map((l) => `<span>${l}</span>`).join(' ')}</p>
          <cite>${t().sign}</cite>
        </blockquote>
        <div class="keepsake">
          <p class="code-tag"><span>${t().yourCode}</span><b>${esc(state.code)}</b></p>
          <canvas class="card" role="img" aria-label="${t().cardAlt}"></canvas>
          <div class="keepsake-row">
            <button type="button" class="btn" disabled>${t().saving}</button>
            <button type="button" class="link">${t().leave}</button>
          </div>
          <p class="note">${opened ? t().endOpen : t().endSealed}</p>
        </div>
      </section>`;
    const canvas = $('.card'), btn = $('.keepsake .btn');
    $('.keepsake .link').addEventListener('click', () => {
      // Looking at a sealed card must not lose somebody's unfinished draft on this device.
      state = { ...blank(), ...(readDraft() || {}) };
      entry = { name: state.name, code: '', returning: false };
      picked = null;
      go('welcome');
    });
    prepareCard(canvas, btn);
  },
};

// iOS can leave "Save Image" out of a share sheet opened by a page (WebKit bug 255544), and
// browsers inside chat apps often ignore downloads. Holding the image works in both.
const HOLD_TO_SAVE = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  || /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(navigator.userAgent);

function showCard(card) {
  const box = document.createElement('dialog');
  box.className = 'save-card';
  box.innerHTML = `<p>${t().holdToSave}</p><button type="button" class="btn">${t().close}</button>`;
  const big = card.cloneNode(); big.className = '';
  box.prepend(big);
  box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('button')) box.close(); });
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
}

async function prepareCard(canvas, btn) {
  await wait(60);   // let the screen paint before the heavy drawing
  await drawCard(canvas, state, lang);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
  if (!btn.isConnected || !blob) return;
  // A real image can be long-pressed into the photo library. A canvas cannot.
  const card = new Image();
  card.className = 'card'; card.alt = t().cardAlt; card.src = canvas.toDataURL('image/png');
  await card.decode().catch(() => {});
  if (!btn.isConnected) return;
  canvas.replaceWith(card);
  btn.disabled = false; btn.textContent = t().save;
  btn.addEventListener('click', () => {
    if (HOLD_TO_SAVE) { showCard(card); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `time-capsule-2027-${lang}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    btn.textContent = t().saved;
    setTimeout(() => { if (btn.isConnected) btn.textContent = t().save; }, 2200);
  });
}

const writeFoot = () => `
  <div class="write-foot"><span class="count" aria-hidden="true"></span><p class="msg" role="alert"></p>
  <button class="btn" type="submit">${t().next}</button></div>`;

function mountWriting(key, next) {
  const form = $('form', stage), area = $('textarea', form), msg = $('.msg', form), count = $('.count', form);
  const update = () => {
    state[key] = area.value;
    count.textContent = `${area.value.length} / ${TEXT_LIMIT}`;
    ink.setDensity(Math.min(1, area.value.length / 40));   // the ink deepens as you write
  };
  area.addEventListener('input', () => { msg.textContent = ''; update(); });
  // One sentence: Enter moves on, unless an IME is still composing.
  area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    state[key] = area.value.replace(/\s+/g, ' ').trim();
    if (!state[key]) { msg.textContent = t().needText; area.focus(); return; }
    saveDraft(next);
    go(after(next), { ...centerOf($('.btn', form)), ...INK_BLOOM });
  });
  update();
}

render();
