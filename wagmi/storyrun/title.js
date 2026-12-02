// Mog City story runner: a world's own title on the instant title (index.html #wg-boot), the start gate (mission/ui.js
// .wg-gtitle) and the tab. Mog City is the engine, never the world's name (the owner, 4 Nov): under ?pack= the lockup is
// the world's title alone, in the lockup's lettering (its last word in the gold, as CITY is), and the tag line under it
// the world's kicker (none: no tag). index.html keeps its MOG CITY lockup out of sight under ?pack= (html.wg-pk) until
// this has put the world's in (html.wg-pk-t), or until the world was refused and the game is Mog City as it is.
//   showTitle(def)        the instant title and the tab, as soon as the world is in (pack.js load())
//   showTitle(def, gate)  the start gate's lockup too (index.js install(), gate = the .wg-gtitle element)
//   plainTitle()          a refused world: Mog City's own lockup shown again (the game is Mog City as it is)
//   showTitle(def, gate, own, art)  a world with key art (pack.js titleArtOf: its stills' addresses): the still under the
//                         title (index.html html.wg-art, which may have it already from the page's first script), the
//                         lockup set as GameMog's thumbnails are (index.html html.wg-tl): kicker, name, rule, subtitle
// Mog City's own story as a world (packs/mog-city.json from the game's own origin, the parity world) is Mog City's own
// game: it keeps MOG CITY's lockup with its episode under it, as the shipped game has it (isOwn).

// (a world from before the title rule, 'Mog City: Night Shift', shows its own part only)
export const ownTitle = (t) => String(t || '').replace(/^\s*mog\s*city\s*[:·\-–—]?\s*/i, '').trim() || 'Untitled';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// the letters a box each, --x their place from the middle spread over -5..5 (the slam's stagger, as MOG CITY's)
function letters(text) {
  const chars = [...text.toUpperCase()], n = chars.length, mid = (n - 1) / 2;
  const box = (c, i) => (c === ' ' ? ' ' : `<span style="--x:${n > 1 ? Math.round(((i - mid) / Math.max(mid, 1)) * 5) : 0}">${esc(c)}</span>`);
  const cut = chars.lastIndexOf(' ');
  if (cut <= 0) return chars.map(box).join('');
  return `${chars.slice(0, cut).map(box).join('')} <b>${chars.slice(cut + 1).map((c, j) => box(c, cut + 1 + j)).join('')}</b>`;
}

// a long title steps down and may take two lines, so it never runs off a phone's width: --tn its letters, the lockup's
// sizes in index.html (html.wg-tl) worked from it per screen shape; over 14 letters it may wrap
function size(el, text) {
  const n = [...text].length;
  el.style.removeProperty('font-size');
  el.style.setProperty('--tn', String(Math.max(6, Math.min(n, 14))));
  el.style.whiteSpace = n <= 14 ? 'nowrap' : 'normal';
}

// (worlds before 30 Nov 21:05 named a lockup of their own, 'room': the owner dropped that look ("a brochure for a broadway
// play"). Every title is now set as GameMog's thumbnails are (index.html html.wg-tl): the kicker, the name in the heavy
// italic, its last word in the world's accent (def.titleArt.accent), the rule, the subtitle (def.kicker), 'play free')
export const LOCKUPS = [];
const HEX = /^#[0-9a-fA-F]{6}$/;
// the line over the name: the world's own short one (titleArt.kick), else its tagline; at most 90 letters
export function kickOf(def) {
  const k = String(def?.titleArt?.kick || def?.tagline || '').replace(/\s+/g, ' ').trim();
  return k.length > 90 ? '' : k;
}
export const accentOf = (def) => (HEX.test(def?.titleArt?.accent || '') ? def.titleArt.accent : null);

// the stills under the title (index.html's mcTitleArt the same, from the page's first script: whichever is first)
function applyArt(art) {
  const H = document.documentElement;
  if (!art?.land) return;
  if (!H.classList.contains('wg-art')) {
    for (const k of ['land', 'port', 'fold']) H.style.setProperty(`--wg-art-${k}`, `url("${art[k] || art.land}")`);
    H.classList.add('wg-art');
    const shape = matchMedia('(max-aspect-ratio: 3/4)').matches ? 'port' : matchMedia('(max-aspect-ratio: 6/5)').matches ? 'fold' : 'land';
    const im = new Image(), inn = () => H.classList.add('wg-art-in');
    im.onload = () => (im.decode ? im.decode().then(inn, inn) : inn()); im.onerror = inn; im.src = art[shape] || art.land;
  }
}

function fill(logo, tag, def, kick) {
  const title = ownTitle(def.title), kicker = String(def.kicker || '').trim();
  if (logo) { logo.innerHTML = letters(title); logo.setAttribute('data-t', title.toUpperCase()); size(logo, title); }
  if (tag) {
    if (kicker) { const k = [...kicker], mid = Math.floor((k.length - 1) / 2); tag.innerHTML = k.map((c, i) => (c === ' ' ? ' ' : `<span style="--x:${i - mid}">${esc(c)}</span>`)).join(''); tag.style.display = ''; }
    else { tag.textContent = ''; tag.style.display = 'none'; }
  }
  // (the line over the name: the world's tagline, a sentence a line where it has two)
  // (the title card is a trailer's (index.html, 2 Dec): one short line at most; a longer one (two sentences) is left off)
  if (kick) { const k = kickOf(def); kick.innerHTML = esc(k).replace(/([.!?])\s+(?=\S)/g, '$1<br>'); kick.style.display = k ? '' : 'none'; kick.classList.toggle('long', k.length > 40); }
}

export const isOwn = (world) => {
  try { return world?.def?.id === 'mog-city' && new URL(world.url).origin === location.origin && new URL(world.url).pathname === '/packs/mog-city.json'; } catch { return false; }
};

// the loading screen's name (index.html #loading-overlay, a direct start's: ?nogate, ?mission=) the world's: its title and
// its first letter in the bullet, as soon as its file is read (pack.js load(), before a town has loaded behind it); the
// line under it is the town's own already ('Loading Bozeman…', cities/pkg/js/pkg-hud.js). null: Mog City's again (a
// refused world, or Mog City's own story)
export function loaderTitle(def) {
  if (typeof document === 'undefined') return;
  try {
    const t = document.querySelector('#loading-overlay .loader-title'), b = document.querySelector('#loading-overlay .loader-bullet');
    const title = def ? ownTitle(def.title) : 'MOG CITY';
    if (t) t.textContent = title.toUpperCase();
    if (b) b.textContent = ([...title.replace(/[^\p{L}\p{N}]/gu, '')][0] || 'M').toUpperCase();
    const main = document.getElementById('canvas-container'); if (main) main.setAttribute('aria-label', title);
    if (def) document.documentElement.classList.add('wg-pk-l');
  } catch {}
}

export function showTitle(def, gate = null, own = false, art = null) {
  if (typeof document === 'undefined' || !def) return;
  if (own) {
    // (Mog City's own: its lockup, the episode on the tag line and the tab, as before)
    const ep = String(def.title || '');
    try { document.title = `MOG CITY: ${ep}`; } catch {}
    try { const tag = document.querySelector('#wg-boot .wg-boot-tag'); if (tag) tag.textContent = ep; const g = gate?.querySelector('.tag'); if (g) g.textContent = ep; } catch {}
    document.documentElement.classList.add('wg-pk-t');
    return;
  }
  const title = ownTitle(def.title);
  try { document.title = title; } catch {}
  loaderTitle(def);
  if (art) try { applyArt(art); } catch {}
  // (its accent: the last word, the rule, the glint and the start's pill; Mog City's gold otherwise)
  const acc = accentOf(def); if (acc) try { document.documentElement.style.setProperty('--wg-acc', acc); } catch {}
  try { const boot = document.querySelector('#wg-boot .wg-boot-title'); if (boot) fill(boot.querySelector('.wg-boot-logo'), boot.querySelector('.wg-boot-tag'), def, boot.querySelector('.wg-boot-kick')); } catch {}
  if (gate) try { fill(gate.querySelector('.logo'), gate.querySelector('.tag'), def, gate.querySelector('.kick')); gate.setAttribute('aria-label', title); } catch {}
  document.documentElement.classList.add('wg-pk-t');
}

// (a refused world: the game is plain Mog City, so the page is no story world's either: html.wg-pk off, which brings
// back the free-roam HUD index.html puts away under ?pack=)
export function plainTitle() {
  if (typeof document !== 'undefined') { loaderTitle(null); document.documentElement.classList.remove('wg-pk-l', 'wg-pk'); document.documentElement.classList.add('wg-pk-t'); }
}
