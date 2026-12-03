const { handler, sc, mapAlbum, num } = require('../lib/sc');

// /api/album?id=...   (a SoundCloud set: an album or a playlist)
module.exports = handler(async (q) => mapAlbum(await sc('/playlists/' + num(q.id))), {
  cache: 'public, s-maxage=300, stale-while-revalidate=3600',
});
