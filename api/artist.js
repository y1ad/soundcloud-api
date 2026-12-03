const { handler, sc, mapArtist, num } = require('../lib/sc');

// /api/artist?id=...   (a SoundCloud user)
module.exports = handler(async (q) => mapArtist(await sc('/users/' + num(q.id))), {
  cache: 'public, s-maxage=600, stale-while-revalidate=3600',
});
