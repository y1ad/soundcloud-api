'use strict';
// Shared code of the SoundCloud API: the client id, the calls to SoundCloud, and the clean JSON
// the Orpheon app reads. SoundCloud has no open API for new apps: this uses its public web API
// with a client_id read from the site (or SC_CLIENT_ID in the environment).

const API = 'https://api-v2.soundcloud.com';
const HOME = 'https://soundcloud.com';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const TTL_MS = 6 * 3600 * 1000;

let known = { id: null, at: 0 };
// Why the last look-up found nothing, shown in the error so a failure can be diagnosed.
let lastWhy = '';

function fail(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

async function getText(url) {
  const r = await fetch(url, {
    headers: {
      'User-Agent': UA,
      Accept: 'text/html,application/xhtml+xml,application/javascript,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!r.ok) throw fail(502, 'HTTP ' + r.status + ' from ' + new URL(url).host);
  return r.text();
}

// Where SoundCloud puts its client id: the page's own data (apiClient), or a script's "client_id".
const ID_PATTERNS = [
  /"hydratable"\s*:\s*"apiClient"\s*,\s*"data"\s*:\s*\{\s*"id"\s*:\s*"([a-zA-Z0-9]{32})"/,
  /client_id\s*[:=]\s*"([a-zA-Z0-9]{32})"/,
  /["']client_id["']\s*:\s*["']([a-zA-Z0-9]{32})["']/,
];

function findId(text) {
  for (const re of ID_PATTERNS) {
    const m = re.exec(text);
    if (m) return m[1];
  }
  return null;
}

// Reads the client id from the home page, else from the scripts it loads (the last ones hold it).
async function discover() {
  let home;
  try {
    home = await getText(HOME);
  } catch (e) {
    lastWhy = 'home page: ' + e.message;
    return null;
  }
  const fromHome = findId(home);
  if (fromHome) return fromHome;
  const urls = [...home.matchAll(/<script[^>]+src="(https:\/\/[^"]+\.js)"/g)]
    .map((m) => m[1])
    .filter((u) => /sndcdn\.com/.test(u))
    .reverse();
  if (!urls.length) {
    lastWhy = 'no scripts in the home page (' + home.length + ' bytes)';
    return null;
  }
  let tried = 0;
  let failed = 0;
  for (const u of urls.slice(0, 10)) {
    tried++;
    try {
      const id = findId(await getText(u));
      if (id) return id;
    } catch (e) {
      failed++;
    }
  }
  lastWhy = tried + ' scripts read, ' + failed + ' failed, none had a client id';
  return null;
}

async function clientId(force) {
  if (process.env.SC_CLIENT_ID) return process.env.SC_CLIENT_ID;
  if (!force && known.id && Date.now() - known.at < TTL_MS) return known.id;
  const id = await discover();
  if (id) known = { id, at: Date.now() };
  return id || known.id;
}

// One GET to SoundCloud with the client id; once more with a fresh one when it is refused.
async function scFetch(base, params) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const cid = await clientId(attempt > 0);
    if (!cid) throw fail(502, 'no SoundCloud client id (' + lastWhy + ')');
    const url = new URL(base);
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    });
    url.searchParams.set('client_id', cid);
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if ((r.status === 401 || r.status === 403) && attempt === 0) continue;
    if (r.status === 401 || r.status === 403) throw fail(502, 'SoundCloud refused the client id (HTTP ' + r.status + ')');
    if (r.status === 404) throw fail(404, 'not found');
    if (r.status === 429) throw fail(429, 'rate limited');
    if (!r.ok) throw fail(502, 'SoundCloud answered ' + r.status);
    return r.json();
  }
  throw fail(502, 'SoundCloud did not answer');
}

const sc = (path, params) => scFetch(API + path, params);

// ── The clean JSON ──

function image(o, size) {
  const u = (o && (o.artwork_url || o.avatar_url || (o.user && o.user.avatar_url))) || '';
  return String(u).replace('-large.', '-' + (size || 't500x500') + '.');
}

// Full and free: never a 30-second preview (SNIP) or a paid-only track (BLOCK).
function playable(t) {
  return t.streamable !== false && (!t.policy || t.policy === 'ALLOW' || t.policy === 'MONETIZE');
}

function mapTrack(t) {
  const pm = t.publisher_metadata || {};
  const u = t.user || {};
  return {
    id: String(t.id),
    title: t.title || '',
    durationMs: t.full_duration || t.duration || 0,
    artistId: u.id ? String(u.id) : '',
    artist: u.username || pm.artist || '',
    art: image(t),
    explicit: !!pm.explicit,
    isrc: pm.isrc || null,
    releaseDate: String(t.release_date || t.created_at || '').slice(0, 10),
    playable: playable(t),
  };
}

function mapArtist(u) {
  return {
    id: String(u.id),
    name: u.username || '',
    art: image(u),
    followers: u.followers_count || 0,
    verified: !!u.verified,
  };
}

function mapAlbum(p) {
  const u = p.user || {};
  return {
    id: String(p.id),
    title: p.title || '',
    artistId: u.id ? String(u.id) : '',
    artist: u.username || '',
    art: image(p) || image(u),
    releaseDate: String(p.release_date || p.display_date || p.created_at || '').slice(0, 10),
    trackCount: p.track_count || 0,
    type: p.is_album ? 'album' : 'playlist',
  };
}

function page(data, items, offset) {
  return {
    items,
    offset,
    total: data.total_results || offset + items.length + (data.next_href ? 1 : 0),
    next: !!data.next_href,
  };
}

// A playlist's tracks in order, the ones SoundCloud only lists by id filled in.
async function playlistTracks(id) {
  const p = await sc('/playlists/' + id);
  const list = p.tracks || [];
  const need = list.filter((t) => !t.title).map((t) => t.id);
  const filled = {};
  for (let i = 0; i < need.length; i += 30) {
    const chunk = await sc('/tracks', { ids: need.slice(i, i + 30).join(',') });
    (Array.isArray(chunk) ? chunk : []).forEach((t) => {
      filled[t.id] = t;
    });
  }
  return list.map((t) => (t.title ? t : filled[t.id])).filter(Boolean);
}

// ── Helpers of the endpoints ──

function num(v) {
  const s = String(v || '').replace(/[^0-9]/g, '');
  if (!s) throw fail(400, 'a numeric id is required');
  return s;
}

function int(v, fallback, max) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max || 100) : fallback;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

// An endpoint: the optional key (API_KEY in the environment), the JSON, the errors.
function handler(fn, opts) {
  return async (req, res) => {
    try {
      const need = process.env.API_KEY;
      const q = req.query || {};
      if (need && q.key !== need && req.headers['x-api-key'] !== need) {
        return send(res, 401, { error: 'a valid key is required' });
      }
      const out = await fn(q);
      res.setHeader('Cache-Control', (opts && opts.cache) || 'no-store');
      return send(res, 200, out);
    } catch (e) {
      return send(res, e.status || 500, { error: String((e && e.message) || e) });
    }
  };
}

module.exports = {
  fail, sc, scFetch, mapTrack, mapArtist, mapAlbum, page, playable, playlistTracks, num, int, handler,
};
