const { handler, sc, mapTrack, mapArtist, mapAlbum, page, playable, int, fail } = require('../lib/sc');

// /api/search?type=tracks|albums|artists&q=...&offset=0&limit=20
module.exports = handler(async (q) => {
  const text = String(q.q || '').trim();
  if (!text) throw fail(400, 'q is required');
  const limit = int(q.limit, 20, 50);
  const offset = int(q.offset, 0, 10000);
  const type = String(q.type || 'tracks');
  const path = { tracks: '/search/tracks', albums: '/search/albums', artists: '/search/users' }[type];
  if (!path) throw fail(400, 'type must be tracks, albums or artists');
  const data = await sc(path, { q: text, limit, offset, linked_partitioning: 1 });
  let rows = data.collection || [];
  if (type === 'tracks') rows = rows.filter(playable);
  const map = type === 'tracks' ? mapTrack : type === 'albums' ? mapAlbum : mapArtist;
  return page(data, rows.map(map), offset);
}, { cache: 'public, s-maxage=120, stale-while-revalidate=600' });
