const { handler, sc, mapTrack, num } = require('../lib/sc');

// /api/track?id=...
module.exports = handler(async (q) => mapTrack(await sc('/tracks/' + num(q.id))), {
  cache: 'public, s-maxage=300, stale-while-revalidate=3600',
});
