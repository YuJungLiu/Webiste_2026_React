// Scent blending: a square glass bottle, draggable cards, and two crossed reeds.
import { MAX_SCENTS, SCENT_COLOR } from './content.js';

const FLOOR = 262;   // bottom of the cavity in viewBox units
const STEP = 38;     // liquid height added per scent

export const BOTTLE_SVG = `
<svg viewBox="0 -70 240 370" aria-hidden="true" class="bottle-svg">
  <defs>
    <linearGradient id="liq" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="156"><stop offset="0" stop-color="#C9A680" stop-opacity=".86"/><stop offset="1" stop-color="#A67E5A" stop-opacity=".9"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity=".16"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".5"/>
    </linearGradient>
    <linearGradient id="reedfill" x1="0" x2="1"><stop offset="0" stop-color="#8a6a4c"/><stop offset=".45" stop-color="#c9a983"/><stop offset="1" stop-color="#9a7858"/></linearGradient>
    <clipPath id="cavity"><rect x="44" y="106" width="152" height="156" rx="9"/></clipPath>
    <filter id="soft" x="-80%" y="-40%" width="260%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>
  <ellipse cx="122" cy="287" rx="104" ry="8" fill="#7a5a3c" opacity=".2" filter="url(#soft)"/>
  <rect x="30" y="90" width="180" height="194" rx="17" fill="url(#glass)"/>
  <g transform="rotate(-19 120 70)"><rect class="reed" x="117.5" y="-62" width="5" height="312" rx="2.5" fill="url(#reedfill)"/></g>
  <g transform="rotate(15 120 70)"><rect class="reed" x="117.5" y="-54" width="5" height="306" rx="2.5" fill="url(#reedfill)"/></g>
  <g clip-path="url(#cavity)">
    <g class="liquid"><path class="wave" d="M-152 4 Q-114 -3 -76 4 T0 4 T76 4 T152 4 T228 4 T304 4 V180 H-152 Z" fill="url(#liq)"/></g>
    <g class="drops"></g>
  </g>
  <g fill="none" stroke="#6b5544">
    <rect x="30" y="90" width="180" height="194" rx="17" stroke-opacity=".42" stroke-width="1.6"/>
    <rect x="44" y="106" width="152" height="156" rx="9" stroke-opacity=".2"/>
    <path d="M100 90 V62 M140 90 V62" stroke-opacity=".42" stroke-width="1.6"/>
    <rect x="93" y="48" width="54" height="15" rx="4" fill="#fff" fill-opacity=".55" stroke-opacity=".42" stroke-width="1.6"/>
  </g>
  <path d="M56 122 V232" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"/>
  <path d="M70 122 V156" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>
  <g class="wisp" filter="url(#soft)" fill="none" stroke="#fff" stroke-linecap="round">
    <path d="M77 -58 C55 -82 101 -102 75 -132 S93 -176 71 -202" stroke-width="9"/>
    <path d="M152 -54 C174 -78 134 -104 158 -134 S142 -178 162 -206" stroke-width="5"/>
  </g>
</svg>`;

export function setLiquid(root, count) {
  root.querySelector('.liquid').style.transform = `translate(44px, ${count ? FLOOR - count * STEP : FLOOR + 8}px)`;
}

export function drop(root) {
  const g = root.querySelector('.drops');
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
  for (const [k, v] of Object.entries({ cx: 120, cy: 108, rx: 7, ry: 10, fill: SCENT_COLOR })) el.setAttribute(k, v);
  el.addEventListener('animationend', () => el.remove());
  g.append(el);
}

// Drag with any pointer. On touch a short hold lifts the card, so a swipe still scrolls
// the page. A plain tap, click or key press adds the card as well.
export function mountDrag(cards, bottle, onPick) {
  for (const card of cards) {
    let start = null, ghost = null, dragged = false, hold;
    const over = (e) => {
      const b = bottle.getBoundingClientRect();
      return e.clientX > b.left - 24 && e.clientX < b.right + 24 && e.clientY > b.top - 24 && e.clientY < b.bottom + 24;
    };
    const end = () => { clearTimeout(hold); ghost?.remove(); ghost = null; start = null; card.classList.remove('lifted', 'held'); bottle.classList.remove('near'); };

    card.addEventListener('pointerdown', (e) => {
      dragged = false;
      if (card.getAttribute('aria-pressed') === 'true' || e.button) return;   // already in: a tap takes it out
      const b = card.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, left: b.left, top: b.top, width: b.width, height: b.height, ready: e.pointerType !== 'touch' };
      if (!start.ready) hold = setTimeout(() => { start.ready = true; card.classList.add('held'); }, 170);
      card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('touchmove', (e) => { if (start?.ready) e.preventDefault(); }, { passive: false });
    card.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.ready) { if (Math.hypot(dx, dy) > 8) end(); return; }
      if (!ghost) {
        if (Math.hypot(dx, dy) < 6) return;
        dragged = true;
        ghost = card.cloneNode(true);
        ghost.className = 'scent ghost';
        ghost.removeAttribute('data-scent');
        ghost.style.cssText += `left:${start.left}px;top:${start.top}px;width:${start.width}px;height:${start.height}px`;
        document.body.append(ghost);
        card.classList.add('lifted');
      }
      ghost.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-5, Math.min(5, dx / 30))}deg)`;
      bottle.classList.toggle('near', over(e));
    });
    card.addEventListener('pointerup', (e) => {
      const hit = ghost && over(e);
      end();
      if (hit) onPick(card.dataset.scent);
    });
    card.addEventListener('pointercancel', end);
    card.addEventListener('click', () => {
      if (dragged) { dragged = false; return; }
      onPick(card.dataset.scent);
    });
  }
}

export const isFull = (scents) => scents.length >= MAX_SCENTS;
