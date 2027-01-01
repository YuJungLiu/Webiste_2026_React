// Talks to /api/capsule. Writes are queued so a late draft can never land after the seal.

const ENDPOINT = '/api/capsule';
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const localKey = (code) => `capsule-preview-${code}`;

export let previewMode = false;
let queue = Promise.resolve();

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

function localCall({ action, code, data, seal }) {
  const saved = JSON.parse(localStorage.getItem(localKey(code)) || 'null');
  if (action === 'open') return { capsule: saved };
  if (saved?.sealedAt) throw new Error('sealed');
  const capsule = { ...data, sealedAt: seal ? new Date().toISOString() : null };
  localStorage.setItem(localKey(code), JSON.stringify(capsule));
  return { capsule };
}

export const openCapsule = (code) => call({ action: 'open', code }).then((r) => r.capsule);

export function saveCapsule(code, data, seal = false) {
  const job = queue.then(() => call({ action: 'save', code, data, seal })).then((r) => r.capsule);
  queue = job.catch(() => {});
  return job;
}
