// Sealed capsules live behind /api/capsule. Until then the draft stays in this browser.

const ENDPOINT = '/api/capsule';
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const DRAFT_KEY = 'capsule-draft';
const localKey = (code) => `capsule-preview-${code}`;

export let previewMode = false;

async function call(payload) {
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('offline');
  }
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  // `npm run dev` has no API. Keep the page usable there with browser storage.
  if (!isJson && LOCAL) {
    previewMode = true;
    return localCall(payload);
  }
  if (!isJson) throw new Error('offline');
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || 'offline');
  return body;
}

function localCall({ action, code, data }) {
  if (action === 'open') {
    const saved = JSON.parse(localStorage.getItem(localKey(code)) || 'null');
    if (!saved) throw new Error('not_found');
    return { capsule: saved };
  }
  const capsule = { ...data, sealedAt: new Date().toISOString() };
  localStorage.setItem(localKey(code), JSON.stringify(capsule));
  return { capsule };
}

export const openCapsule = (code) => call({ action: 'open', code }).then((r) => r.capsule);
export const sealCapsule = (code, data) => call({ action: 'seal', code, data }).then((r) => r.capsule);

// Six characters, always mixing letters and digits, without the lookalikes 0/O and 1/I.
export function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => chars[n % 32]).join('');
  } while (!/[A-Z]/.test(code) || !/[0-9]/.test(code));
  return code;
}

// Browser storage may be blocked or hold something unreadable. The page works without it.
export function readDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { return null; }
}
export function writeDraft(draft) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* keep playing without a draft */ }
}
export function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ }
}
