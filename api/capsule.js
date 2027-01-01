// Time capsule storage. Used only by /capsule.
// Requires a private Vercel Blob store connected to the project.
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
  };
}

const isComplete = (c) => c.name && c.symbol && c.color && c.prophecy && c.wish && c.scents.length > 0;
const sameAnswers = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{6}$/.test(code)) return reply(400, { error: 'bad_request' });

  try {
    if (body.action === 'open') {
      const capsule = await read(code);
      return capsule ? reply(200, { capsule }) : reply(404, { error: 'not_found' });
    }
    if (body.action !== 'seal') return reply(400, { error: 'bad_request' });

    const capsule = clean(body.data);
    if (!isComplete(capsule)) return reply(400, { error: 'incomplete' });

    // A sealed capsule never changes. A repeat of the same answers is a retry whose reply was lost.
    const existing = await read(code);
    if (existing) return sameAnswers(existing, capsule) ? reply(200, { capsule: existing }) : reply(409, { error: 'taken' });

    capsule.sealedAt = new Date().toISOString();
    await put(pathFor(code), JSON.stringify(capsule), {
      access: 'private',
      allowOverwrite: false,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    });
    return reply(200, { capsule });
  } catch (error) {
    console.error('capsule storage failed', error);
    return reply(503, { error: 'not_ready' });
  }
}
