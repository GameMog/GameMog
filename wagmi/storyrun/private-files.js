// Mog City story runner: the purchased models a world draws (Hotel Week's: Det. Doug's interceptor, "Interceptor Police
// Car" by Naudaff3D, and Room 1412, "Modern Hotel Room" by Next Level 3D; both Fab Standard License, bought by the owner).
// Their licence allows use in the game, not redistribution, so their processed game files are in no public repository:
// gamemog.com serves them beside the world's own files, content-addressed (/storykit/f/<sha256>.glb, kept in the site's
// private folder, data/storykit-private/<sha256>.glb, as the private bodies are). Named here by repo path -> SHA-256.
//   setPackAt(url)            the world's address (pack.js load): a content-addressed world's files come from its origin
//   privateUrl(rel, repoHref) where rel (a path under assets/) is fetched: the world's origin when the world is a sealed
//                             one (gamemog.com, or a dev host's store); else repoHref, the file beside the game (a local
//                             checkout that has it; on mc.gamemog.com it is not there and the caller's fallback draws)
//   isPrivate(rel)            whether rel is one of them
export const PRIVATE_FILES = {
  'vehicles/hotel-week/doug-interceptor.glb': 'abe3e5579a2025cee41c2fcf6c1b7f7004578813708e55c5646dc1542e412006',
  'vehicles/hotel-week/doug-interceptor-phone.glb': 'ac09722c235cf8acdbca8b787e51469e35a4bb8006f321129d61d43151d25ce2',
  'vehicles/hotel-week/doug-interceptor-lod1.glb': 'a50b2e44d9376e384e10dca1a95ae72b293e648ed2a45f8dbb6600913cca270c',
  'vehicles/hotel-week/doug-interceptor-lod2.glb': '0f593fbb13b13e3bbe7ffba2ea9638c57ed95418bd29c6370aac03c97f27400f',
  'places/hotel-week/room-1412.glb': '3b149bb031a1fe34a86fb20e3706eaaafd3169d89715929693b56a04b39762e9',
  'places/hotel-week/room-1412-phone.glb': '5a21882efdc056e57ef8bc859bfaed03b15f91a60438825717487fc31cf6ffc2',
};
const SEALED = /^\/storykit\/f\/[0-9a-f]{64}\.json$/;
let packAt = null;
export function setPackAt(url) { packAt = typeof url === 'string' ? url : null; }
export const isPrivate = (rel) => Object.prototype.hasOwnProperty.call(PRIVATE_FILES, rel);
export function privateUrl(rel, repoHref) {
  const sha = PRIVATE_FILES[rel];
  if (!sha || !packAt) return repoHref;
  try { const u = new URL(packAt); if (SEALED.test(u.pathname)) return `${u.origin}/storykit/f/${sha}.glb`; } catch {}
  return repoHref;
}
