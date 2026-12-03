const { handler, sc, mapTrack, playable, num, int } = require('../lib/sc');

// /api/artist-tracks?id=...&limit=10   (what is popular; else the latest)
module.exports = handler(async (q) => {
  const id = num(q.id);
  const limit = int(q.limit, 10, 50);
  let rows = [];
  try {
    const top = await sc('/users/' + id + '/toptracks', { limit });
    rows = (top.collection || []).map((r) => r.track || r);
  } catch (e) {
    rows = [];
  }
  if (!rows.length) {
    const all = await sc('/users/' + id + '/tracks', { limit, linked_partitioning: 1 });
    rows = all.collection || [];
  }
  return { items: rows.filter(playable).map(mapTrack) };
}, { cache: 'public, s-maxage=600, stale-while-revalidate=3600' });
