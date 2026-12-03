const { handler, sc, mapAlbum, page, num, int } = require('../lib/sc');

// /api/artist-albums?id=...&offset=0&limit=50
module.exports = handler(async (q) => {
  const offset = int(q.offset, 0, 10000);
  const limit = int(q.limit, 50, 100);
  const data = await sc('/users/' + num(q.id) + '/albums', { limit, offset, linked_partitioning: 1 });
  return page(data, (data.collection || []).map(mapAlbum), offset);
}, { cache: 'public, s-maxage=600, stale-while-revalidate=3600' });
