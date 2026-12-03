# soundcloud-api

A small Vercel API in front of SoundCloud: search, tracks, sets (albums), artists and stream URLs as
clean JSON. It is the backend of the Orpheon SoundCloud catalog and of the SoundCloud extension.

SoundCloud has no open API for new apps: this uses its public web API with a `client_id` read from
the site's own scripts (or `SC_CLIENT_ID` in the environment). It can stop working when SoundCloud
changes its site, and using it may go against SoundCloud's terms: use it at your own risk. It only
returns full, free tracks (never previews or paid-only ones).

## Endpoints

| Endpoint | Answers |
|---|---|
| `/api/search?type=tracks\|albums\|artists&q=&offset=&limit=` | `{ items, offset, total, next }` |
| `/api/track?id=` | a track |
| `/api/album?id=` | a set (album or playlist) |
| `/api/album-tracks?id=&offset=&limit=` | `{ items, offset, total, next }` |
| `/api/artist?id=` | a user |
| `/api/artist-tracks?id=&limit=` | `{ items }`: popular, else latest |
| `/api/artist-albums?id=&offset=&limit=` | `{ items, offset, total, next }` |
| `/api/stream?id=` | `{ url, mime, durationMs }` |
| `/api/health` | `{ ok: true }` |

Track: `{ id, title, durationMs, artistId, artist, art, explicit, isrc, releaseDate, playable }`.

## Deploy

Import this repository in Vercel (no build settings needed). Optional environment variables:

- `API_KEY`: when set, every call needs `?key=<API_KEY>` (or the header `x-api-key`).
- `SC_CLIENT_ID`: a SoundCloud client id, instead of looking one up.
