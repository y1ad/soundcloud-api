const { handler, sc, scFetch, playable, num, fail } = require('../lib/sc');

function find(list, protocol, re) {
  return list.find((t) => {
    const f = t.format || {};
    return f.protocol === protocol && re.test(String(f.mime_type || '') + ' ' + String(t.preset || ''));
  });
}

// /api/stream?id=...  ->  { url, mime, durationMs }: a plain MP3 when there is one, else HLS.
module.exports = handler(async (q) => {
  const t = await sc('/tracks/' + num(q.id));
  if (!playable(t)) throw fail(403, 'only a preview or paid-only track');
  const list = (t.media && t.media.transcodings) || [];
  const prog = find(list, 'progressive', /mpeg|mp3/i);
  const hls = find(list, 'hls', /mp4a|aac/i) || find(list, 'hls', /mpeg|mp3/i);
  const pick = prog || hls;
  if (!pick) throw fail(404, 'no stream');
  const r = await scFetch(pick.url, { track_authorization: t.track_authorization });
  if (!r || !r.url) throw fail(502, 'no stream url');
  return {
    url: r.url,
    mime: prog ? 'audio/mpeg' : 'application/x-mpegURL',
    durationMs: t.full_duration || t.duration || 0,
  };
});
