// Time capsule storage. Used only by /capsule.
// Requires a private Vercel Blob store connected to the project, and the
// CAPSULE_CODES env var: comma-separated six-character codes.
/* global process */
import { get, put } from '@vercel/blob';

const SYMBOLS = ['saule', 'aka', 'laima', 'mara', 'jumis', 'zalktis', 'udens', 'koks'];
const SCENTS = ['citrus', 'mint', 'eucalyptus', 'lavender', 'rose', 'jasmine', 'chamomile', 'pine', 'hinoki', 'sandalwood', 'agarwood', 'vanilla'];
const TEXT_LIMIT = 120;
const NAME_LIMIT = 24;
const MAX_SCENTS = 5;

const reply = (status, body) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

const pathFor = (code) => `capsules/2027/${code}.json`;

async function read(code) {
  // Skip the CDN cache, otherwise a fresh save can look missing for up to a minute.
  const result = await get(pathFor(code), { access: 'private', useCache: false });
  return result?.statusCode === 200 ? new Response(result.stream).json() : null;
}

const text = (value, limit = TEXT_LIMIT) => (typeof value === 'string' ? value.trim().slice(0, limit) : '');

function clean(data) {
  const scents = Array.isArray(data?.scents) ? data.scents : [];
  return {
    name: text(data?.name, NAME_LIMIT),
    symbol: SYMBOLS.includes(data?.symbol) ? data.symbol : null,
    color: /^#[0-9a-f]{6}$/i.test(data?.color) ? data.color : null,
    prophecy: text(data?.prophecy),
    wish: text(data?.wish),
    scents: [...new Set(scents)].filter((id) => SCENTS.includes(id)).slice(0, MAX_SCENTS),
    step: Number.isInteger(data?.step) ? Math.min(5, Math.max(1, data.step)) : 1,
  };
}

const isComplete = (c) => c.name && c.symbol && c.color && c.prophecy && c.wish && c.scents.length > 0;

export async function POST(request) {
  const codes = (process.env.CAPSULE_CODES || '').toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (!codes.length) return reply(503, { error: 'not_ready' });

  const body = await request.json().catch(() => null);
  const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{6}$/.test(code) || !codes.includes(code)) return reply(401, { error: 'bad_code' });

  try {
    const existing = await read(code);
    if (body.action === 'open') return reply(200, { capsule: existing });
    if (body.action !== 'save') return reply(400, { error: 'bad_request' });
    if (existing?.sealedAt) return reply(409, { error: 'sealed' });

    const capsule = clean(body.data);
    if (body.seal && !isComplete(capsule)) return reply(400, { error: 'incomplete' });
    const now = new Date().toISOString();
    capsule.updatedAt = now;
    capsule.sealedAt = body.seal ? now : null;

    await put(pathFor(code), JSON.stringify(capsule), {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    });
    return reply(200, { capsule });
  } catch (error) {
    console.error('capsule storage failed', error);
    return reply(503, { error: 'not_ready' });
  }
}
