const { handler, playlistTracks, mapTrack, playable, num, int } = require('../lib/sc');

// /api/album-tracks?id=...&offset=0&limit=50
module.exports = handler(async (q) => {
  const offset = int(q.offset, 0, 10000);
  const limit = int(q.limit, 50, 100);
  const all = (await playlistTracks(num(q.id))).filter(playable);
  return {
    items: all.slice(offset, offset + limit).map(mapTrack),
    offset,
    total: all.length,
    next: offset + limit < all.length,
  };
}, { cache: 'public, s-maxage=300, stale-while-revalidate=3600' });
