import { db, interruptBuilds } from './db';
import { runningRows } from './build-limits';

/**
 * First-party analytics for the pilot, and everything /admin reads.
 *
 * A visitor is the random id the browser made for itself (app/anon.ts), the
 * same id that already stands behind votes and finished runs, so a visit can
 * be followed to a finished run without knowing who anyone is. No IP address
 * is stored, no cookie is set on visitors, and nothing leaves this server.
 */

export type EventKind = 'view' | 'play';
export type Device = 'phone' | 'tablet' | 'desktop';

export function deviceOf(ua: string): Device {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'phone';
  return 'desktop';
}

/** Link unfurlers, crawlers, headless browsers and scripts are not visitors. */
export const isBot = (ua: string) =>
  !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|embedly|pinterest|whatsapp|telegram|discord|slack|skype|curl|wget|python|node-fetch|axios|go-http/i.test(ua);

export function recordEvent(e: { visitor: string; kind: EventKind; path: string; ref?: string | null; source?: string | null; device: Device }) {
  db.prepare('INSERT INTO events (at, visitor, kind, path, ref, source, device) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(Date.now(), e.visitor, e.kind, e.path, e.ref ?? null, e.source ?? null, e.device);
}

/* ---------------------------------------------------------------- ranges -- */
// 'all' (the owner, 5 Nov: "we need an ALL time or ALL next to 24h, 7 days, 30 days"): from the first thing the site
// recorded to now, in days (in weeks once it is longer than WEEKLY_AFTER days), with no period before it to compare with
export const RANGES = ['24h', '7d', '30d', 'all'] as const;
export type Range = (typeof RANGES)[number];
export type Bucket = 'hour' | 'day' | 'week';
const HOUR = 3_600_000, DAY = 24 * HOUR, WEEK = 7 * DAY, WEEKLY_AFTER = 120;
const SPAN: Record<Exclude<Range, 'all'>, number> = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY };

const one = (sql: string, ...args: number[]) => Number((db.prepare(sql).get(...args) as { n: number | null }).n ?? 0);
/** The earliest of the columns' MIN (each read off an index or a small table); `now` when nothing is recorded yet. */
function firstAt(now: number, ...sqls: string[]) {
  let first = now;
  for (const sql of sqls) {
    const n = (db.prepare(sql).get() as { n: number | null }).n;
    if (n != null && n > 0 && n < first) first = n;
  }
  return first;
}
/** When the site's numbers begin: its first visit (events_by_time), build or published game. */
export const siteStart = (now = Date.now()) => firstAt(now,
  'SELECT MIN(at) AS n FROM events', "SELECT MIN(created_at) AS n FROM generations WHERE model != 'offline'", 'SELECT MIN(created_at) AS n FROM games WHERE featured = 0');
/** When Mog City's numbers begin: its first event (mc_events_by_time). */
export const mcStart = (now = Date.now()) => firstAt(now, 'SELECT MIN(at) AS n FROM mc_events');

/**
 * A range's window and its chart's buckets: on the hour for 24h, else from local midnight (Monday's for weeks), so the
 * chart's last point is the one still filling up. `start` is where 'all' begins (siteStart or mcStart).
 */
function windowOf(range: Range, now: number, start: number) {
  const end = new Date(now);
  if (range === '24h') {
    end.setMinutes(0, 0, 0);
    return { from: now - DAY, bucket: 'hour' as Bucket, size: HOUR, count: 24, first: end.getTime() - 23 * HOUR };
  }
  end.setHours(0, 0, 0, 0);
  if (range !== 'all') {
    const count = SPAN[range] / DAY;
    return { from: now - SPAN[range], bucket: 'day' as Bucket, size: DAY, count, first: end.getTime() - (count - 1) * DAY };
  }
  const day0 = new Date(Math.min(start, now));
  day0.setHours(0, 0, 0, 0);
  // (local days, rounded: a daylight-saving change makes one 23 or 25 hours long)
  const days = Math.round((end.getTime() - day0.getTime()) / DAY) + 1;
  if (days <= WEEKLY_AFTER) return { from: start, bucket: 'day' as Bucket, size: DAY, count: days, first: end.getTime() - (days - 1) * DAY };
  // weeks start on Monday; the first is the one the first day falls in
  day0.setDate(day0.getDate() - ((day0.getDay() + 6) % 7));
  const count = Math.floor((end.getTime() - day0.getTime() + HOUR) / WEEK) + 1;
  return { from: start, bucket: 'week' as Bucket, size: WEEK, count, first: day0.getTime() };
}

/* ----------------------------------------------------------------- spend -- */
/**
 * Before 9 Oct GameMog did not record tokens, so an older build's spend is
 * estimated from how long it wrote for, calibrated on builds whose tokens were
 * counted (25 Sep): about $0.11 a minute for a world and $0.17 for a Mog, which
 * also reads the original's code, and never more than a full pass ($0.84 and
 * $1.35) per pass. A quick race spec from the first days costs cents; a
 * stalled build is capped. Since the owner's safety limits (9 Oct) a build
 * records what each pass really used, priced in lib/build-limits.ts
 * (cost_usd), and that is what buildSpend reads; the Console has the bill.
 */
const RATE = { world: { minute: 0.11, pass: 0.84 }, mog: { minute: 0.17, pass: 1.35 } };
export function buildCost(b: { model: string; attempts: number; ms: number }) {
  if (b.model === 'offline') return 0;
  const r = b.model.includes('+mog') ? RATE.mog : RATE.world;
  const passes = b.attempts > 0 ? b.attempts : Math.min(2, Math.max(1, Math.round(b.ms / 720_000)));
  // the rates were measured on Opus 5.5; Sonnet 5.5 costs half per token, so a
  // pass costs half (it also writes faster, so the per-minute rate stands)
  const price = b.model.startsWith('claude-sonnet') ? 0.5 : 1;
  return Math.min((b.ms / 60_000) * r.minute, passes * r.pass * price);
}

/** How a build stands (lib/db.ts): a row from before 9 Oct has no status, and ended as its ok says. */
export type BuildStatus = 'running' | 'done' | 'error' | 'abandoned' | 'interrupted';
type BuildRow = { model: string; attempts: number; ok: number; ms: number; status: string | null; cost_usd: number | null; usage: string | null };
const statusOf = (b: BuildRow): BuildStatus => (b.status as BuildStatus | null) ?? (b.ok ? 'done' : 'error');
/**
 * What a build cost: its passes' real cost when it has one, else (a build from before 9 Oct) the estimate. `floor`:
 * a pass was cut short before its output was counted (the creator left, or the server stopped under it), so it cost
 * at least this. A build logged since with no cost never reached the model.
 */
export function buildSpend(b: BuildRow): { usd: number; estimated: boolean; floor: boolean } {
  let partial = false;
  try { partial = !!b.usage && !!(JSON.parse(b.usage) as { partial?: boolean }).partial; } catch { /* keep false */ }
  if (b.cost_usd != null) return { usd: b.cost_usd, estimated: false, floor: partial || b.status === 'interrupted' };
  if (b.status != null) return { usd: 0, estimated: false, floor: b.status === 'interrupted' };
  return { usd: buildCost(b), estimated: true, floor: false };
}

/* -------------------------------------------------------------- overview -- */
export type Kpis = {
  visitors: number; views: number; gameViewers: number; starters: number; starts: number; finishers: number;
  createViewers: number; builds: number; buildsOk: number; buildMinutes: number; published: number; mogs: number; spend: number;
  // builds the creator left before the end, builds a restart stopped, and builds running now (their spend so far is in
  // spend, so each is a build to share it by); and how much of the spend is estimated
  abandoned: number; interrupted: number; running: number; spendEstimated: number;
};

function kpis(from: number, to: number): Kpis {
  const views = (extra = '') => `FROM events WHERE kind = 'view' ${extra} AND at >= ? AND at < ?`;
  const builds = db.prepare("SELECT model, attempts, ok, ms, status, cost_usd, usage FROM generations WHERE model != 'offline' AND created_at >= ? AND created_at < ?").all(from, to) as BuildRow[];
  const pub = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(parent_id IS NOT NULL), 0) AS mogs FROM games WHERE featured = 0 AND created_at >= ? AND created_at < ?').get(from, to) as { n: number; mogs: number };
  // a build counts as built once it ended with a world or without one; one still running, left or stopped is counted apart
  const ended = builds.filter((b) => ['done', 'error'].includes(statusOf(b))), done = ended.filter((b) => b.ok);
  const spent = builds.map(buildSpend);
  return {
    visitors: one(`SELECT COUNT(DISTINCT visitor) AS n ${views()}`, from, to),
    views: one(`SELECT COUNT(*) AS n ${views()}`, from, to),
    gameViewers: one(`SELECT COUNT(DISTINCT visitor) AS n ${views("AND path LIKE '/g/%'")}`, from, to),
    starters: one("SELECT COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'play' AND at >= ? AND at < ?", from, to),
    starts: one("SELECT COUNT(*) AS n FROM events WHERE kind = 'play' AND at >= ? AND at < ?", from, to),
    finishers: one('SELECT COUNT(DISTINCT player) AS n FROM plays WHERE last_at >= ? AND last_at < ?', from, to),
    createViewers: one(`SELECT COUNT(DISTINCT visitor) AS n ${views("AND path = '/create'")}`, from, to),
    builds: ended.length,
    buildsOk: done.length,
    buildMinutes: done.length ? done.reduce((s, b) => s + b.ms, 0) / done.length / 60_000 : 0,
    published: pub.n,
    mogs: pub.mogs,
    spend: spent.reduce((s, c) => s + c.usd, 0),
    abandoned: builds.filter((b) => b.status === 'abandoned').length,
    interrupted: builds.filter((b) => b.status === 'interrupted').length,
    running: builds.filter((b) => b.status === 'running').length,
    spendEstimated: spent.reduce((s, c) => s + (c.estimated ? c.usd : 0), 0),
  };
}

export type Point = { at: number; visitors: number; views: number };
export type Row = { label: string; href?: string; value: number; sub?: number };
export type Stats = {
  // before: the same span just before it, to compare with; null for 'all' (nothing came before it)
  range: Range; from: number; now: Kpis; before: Kpis | null; series: Point[]; bucket: Bucket;
  pages: Row[]; sources: Row[]; devices: Row[]; games: Row[];
};

/** Everything the Overview and Traffic tabs show for one range, with the range before it for comparison. */
export function stats(range: Range, now = Date.now()): Stats {
  const { from, bucket, size, count, first } = windowOf(range, now, range === 'all' ? siteStart(now) : now);
  const series: Point[] = Array.from({ length: count }, (_, i) => ({ at: first + i * size, visitors: 0, views: 0 }));
  for (const r of db.prepare("SELECT CAST((at - ?) / ? AS INTEGER) AS b, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors FROM events WHERE kind = 'view' AND at >= ? GROUP BY b").all(first, size, first) as { b: number; views: number; visitors: number }[]) {
    const p = series[Math.floor(r.b)];
    if (p) { p.views = r.views; p.visitors = r.visitors; }
  }

  const titles = new Map((db.prepare('SELECT slug, title FROM games').all() as { slug: string; title: string }[]).map((g) => [g.slug, g.title]));
  const pageName = (path: string) => {
    if (path === '/') return 'Home';
    const g = path.match(/^\/g\/([a-z0-9-]+)/);
    if (g) return titles.get(g[1]) ?? path;
    const m = path.match(/^\/mog\/([a-z0-9-]+)/);
    if (m) return `Mog: ${titles.get(m[1]) ?? m[1]}`;
    return path;
  };
  const pages = (db.prepare("SELECT path, COUNT(*) AS n, COUNT(DISTINCT visitor) AS v FROM events WHERE kind = 'view' AND at >= ? GROUP BY path ORDER BY n DESC LIMIT 12").all(from) as { path: string; n: number; v: number }[])
    .map((r) => ({ label: pageName(r.path), href: r.path, value: r.n, sub: r.v }));

  // where a visit came from is recorded once, on the page it landed on
  const visitors = one("SELECT COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'view' AND at >= ?", from);
  const referred = db.prepare("SELECT COALESCE(source, ref) AS s, COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'view' AND at >= ? AND (source IS NOT NULL OR ref IS NOT NULL) GROUP BY s ORDER BY n DESC LIMIT 10").all(from) as { s: string; n: number }[];
  const withSource = one("SELECT COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'view' AND at >= ? AND (source IS NOT NULL OR ref IS NOT NULL)", from);
  const sources: Row[] = [...referred.map((r) => ({ label: r.s, value: r.n })), ...(visitors - withSource > 0 ? [{ label: 'Direct or unknown', value: visitors - withSource }] : [])]
    .sort((a, b) => b.value - a.value);

  const devices = (db.prepare("SELECT device, COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'view' AND at >= ? GROUP BY device ORDER BY n DESC").all(from) as { device: string; n: number }[])
    .map((r) => ({ label: r.device[0].toUpperCase() + r.device.slice(1), value: r.n }));

  // a game's reach: people who opened it, and how many pressed Play
  const opened = db.prepare("SELECT substr(path, 4) AS slug, COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'view' AND path LIKE '/g/%' AND at >= ? GROUP BY slug").all(from) as { slug: string; n: number }[];
  const pressed = new Map((db.prepare("SELECT substr(path, 4) AS slug, COUNT(DISTINCT visitor) AS n FROM events WHERE kind = 'play' AND at >= ? GROUP BY slug").all(from) as { slug: string; n: number }[]).map((r) => [r.slug, r.n]));
  const games = opened.filter((r) => titles.has(r.slug)).sort((a, b) => b.n - a.n).slice(0, 10)
    .map((r) => ({ label: titles.get(r.slug)!, href: `/g/${r.slug}`, value: r.n, sub: pressed.get(r.slug) ?? 0 }));

  return { range, from, now: kpis(from, now), before: range === 'all' ? null : kpis(from - (now - from), from), series, bucket, pages, sources, devices, games };
}

/** People on the site in the last five minutes. */
export const activeNow = () => one("SELECT COUNT(DISTINCT visitor) AS n FROM events WHERE at >= ?", Date.now() - 5 * 60_000);

/* -------------------------------------------------------------- mog city -- */
/**
 * Mog City (mc.gamemog.com; the owner, 27 Oct: "add something to analytics for MOG CITY subdomain"), counted apart in
 * lib/db.ts mc_events so none of it reaches the numbers above. Its wagmi/stats.js sends app/api/mc a page load (land,
 * with where it came from), a press of start on the title gate (start), each mission's title card (mission, the name in
 * detail), a pass, a fail ("<mission>: <reason>") and the time played with the tab in view (time, in ms). The visitor
 * is the random id that browser made for itself; the owner's own visits are dropped there.
 */
export const MC_KINDS = ['land', 'start', 'mission', 'pass', 'fail', 'time'] as const;
export type McKind = (typeof MC_KINDS)[number];

export function recordMcEvent(e: { visitor: string; kind: McKind; detail?: string | null; ms?: number | null; ref?: string | null; source?: string | null; device: Device }) {
  db.prepare('INSERT INTO mc_events (at, visitor, kind, detail, ms, ref, source, device) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(Date.now(), e.visitor, e.kind, e.detail ?? null, e.ms ?? null, e.ref ?? null, e.source ?? null, e.device);
}

/** The story's missions in order, by the names their title cards show; a renamed mission keeps its counts (M3 was KOLs until 27 Oct). */
export const MC_MISSIONS: { label: string; names: string[] }[] = [
  { label: 'M1 Bagged', names: ['Bagged'] },
  { label: 'M2 Burner', names: ['Burner'] },
  { label: 'M3 Occupied', names: ['Occupied', 'KOLs'] },
];

export type McKpis = { visitors: number; loads: number; players: number; starts: number; playMs: number };
export type McMission = { label: string; started: number; passed: number; fails: number };
export type McPoint = { at: number; visitors: number; players: number };
export type McStats = {
  range: Range; from: number; now: McKpis; before: McKpis | null; series: McPoint[]; bucket: Bucket;
  missions: McMission[]; fails: Row[]; sources: Row[]; devices: Row[];
};

const mcOne = (sql: string, ...args: (string | number)[]) => Number((db.prepare(sql).get(...args) as { n: number | null }).n ?? 0);

function mcKpis(from: number, to: number): McKpis {
  const span = 'at >= ? AND at < ?';
  return {
    // anyone with a moment in the range, so a run that crosses midnight still has its player
    visitors: mcOne(`SELECT COUNT(DISTINCT visitor) AS n FROM mc_events WHERE ${span}`, from, to),
    loads: mcOne(`SELECT COUNT(*) AS n FROM mc_events WHERE kind = 'land' AND ${span}`, from, to),
    players: mcOne(`SELECT COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'start' AND ${span}`, from, to),
    starts: mcOne(`SELECT COUNT(*) AS n FROM mc_events WHERE kind = 'start' AND ${span}`, from, to),
    playMs: mcOne(`SELECT SUM(ms) AS n FROM mc_events WHERE kind = 'time' AND ${span}`, from, to),
  };
}

/** Everything the Mog City tab shows for one range, with the range before it for comparison. */
export function mcStats(range: Range, now = Date.now()): McStats {
  // (every count below is of [from, now), as the numbers' are, so a range asked of an earlier moment holds nothing after it)
  const IN = 'at >= ? AND at < ?';
  // the same buckets as stats(); 'all' begins at Mog City's first event
  const { from, bucket, size, count, first } = windowOf(range, now, range === 'all' ? mcStart(now) : now);
  const series: McPoint[] = Array.from({ length: count }, (_, i) => ({ at: first + i * size, visitors: 0, players: 0 }));
  for (const r of db.prepare("SELECT CAST((at - ?) / ? AS INTEGER) AS b, COUNT(DISTINCT visitor) AS visitors, COUNT(DISTINCT CASE WHEN kind = 'start' THEN visitor END) AS players FROM mc_events WHERE at >= ? AND at < ? GROUP BY b").all(first, size, first, now) as { b: number; visitors: number; players: number }[]) {
    const p = series[Math.floor(r.b)];
    if (p) { p.visitors = r.visitors; p.players = r.players; }
  }

  // the story's missions in order (and any other title card seen, after them): who reached it, who passed it, and how
  // many runs of it failed. Names are matched without case; a fail is "<mission>: <reason>"
  const known = MC_MISSIONS.flatMap((m) => m.names.map((n) => n.toLowerCase()));
  const others = (db.prepare(`SELECT MIN(detail) AS name, COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'mission' AND detail IS NOT NULL AND lower(detail) NOT IN (${known.map(() => '?').join(', ')}) AND ${IN} GROUP BY lower(detail) ORDER BY n DESC LIMIT 6`).all(...known, from, now) as { name: string; n: number }[])
    .map((r) => ({ label: r.name, names: [r.name] }));
  const missions = [...MC_MISSIONS, ...others].map((m) => {
    const names = m.names.map((n) => n.toLowerCase()), marks = names.map(() => '?').join(', ');
    const failed = `kind = 'fail' AND (${names.map(() => "substr(lower(detail), 1, length(?) + 2) = ? || ': '").join(' OR ')})`, failArgs = names.flatMap((n) => [n, n]);
    return {
      label: m.label,
      // reached: its title card, or its pass or a fail of it (a run whose title came before the range began), so a step's
      // passes are never more than its starts
      started: mcOne(`SELECT COUNT(DISTINCT visitor) AS n FROM mc_events WHERE ((kind IN ('mission', 'pass') AND lower(detail) IN (${marks})) OR (${failed})) AND ${IN}`, ...names, ...failArgs, from, now),
      passed: mcOne(`SELECT COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'pass' AND lower(detail) IN (${marks}) AND ${IN}`, ...names, from, now),
      fails: mcOne(`SELECT COUNT(*) AS n FROM mc_events WHERE ${failed} AND ${IN}`, ...failArgs, from, now),
    };
  });
  const fails = (db.prepare(`SELECT detail, COUNT(*) AS n, COUNT(DISTINCT visitor) AS v FROM mc_events WHERE kind = 'fail' AND detail IS NOT NULL AND ${IN} GROUP BY detail ORDER BY n DESC LIMIT 8`).all(from, now) as { detail: string; n: number; v: number }[])
    .map((r) => ({ label: r.detail, value: r.n, sub: r.v }));

  // where a visit came from is sent once, with the page load
  const landed = mcOne(`SELECT COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'land' AND ${IN}`, from, now);
  const referred = db.prepare(`SELECT COALESCE(source, ref) AS s, COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'land' AND ${IN} AND (source IS NOT NULL OR ref IS NOT NULL) GROUP BY s ORDER BY n DESC LIMIT 10`).all(from, now) as { s: string; n: number }[];
  const withSource = mcOne(`SELECT COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'land' AND ${IN} AND (source IS NOT NULL OR ref IS NOT NULL)`, from, now);
  const sources: Row[] = [...referred.map((r) => ({ label: r.s, value: r.n })), ...(landed - withSource > 0 ? [{ label: 'Direct or unknown', value: landed - withSource }] : [])]
    .sort((a, b) => b.value - a.value);

  const devices = (db.prepare(`SELECT device, COUNT(DISTINCT visitor) AS n FROM mc_events WHERE kind = 'land' AND ${IN} GROUP BY device ORDER BY n DESC`).all(from, now) as { device: string; n: number }[])
    .map((r) => ({ label: r.device[0].toUpperCase() + r.device.slice(1), value: r.n }));

  return { range, from, now: mcKpis(from, now), before: range === 'all' ? null : mcKpis(from - (now - from), from), series, bucket, missions, fails, sources, devices };
}

/* ------------------------------------------------------------ moderation -- */
// node:sqlite rows have no prototype; the admin page hands these to the
// browser, which takes plain objects only, hence the spreads below.
export type AdminWorld = {
  id: string; slug: string; title: string; format: string; featured: number; plays: number; created_at: number; hidden: number;
  /** 1: hidden from every list but open to anyone with the link (lib/db.ts getUnlistedGameBySlug) */
  unlisted: number;
  /** 1: on New Releases (the owner's tick, 29 Nov) */
  new_release: number;
  parent_title: string | null; prompt: string | null; mog_prompt: string | null; players: number; up: number; down: number; mogs: number;
};
export const adminWorlds = () => db.prepare(`
  SELECT g.id, g.slug, g.title, g.format, g.featured, g.plays, g.created_at, g.hidden, g.new_release, g.prompt, g.mog_prompt,
    COALESCE(json_extract(g.meta, '$.unlisted'), 0) AS unlisted,
    (SELECT p.title FROM games p WHERE p.id = g.parent_id) AS parent_title,
    (SELECT COUNT(*) FROM plays p WHERE p.game_id = g.id) AS players,
    (SELECT COUNT(*) FROM votes v WHERE v.game_id = g.id AND v.value = 1) AS up,
    (SELECT COUNT(*) FROM votes v WHERE v.game_id = g.id AND v.value = -1) AS down,
    (SELECT COUNT(*) FROM games c WHERE c.parent_id = g.id) AS mogs
  FROM games g ORDER BY g.created_at DESC`).all().map((r) => ({ ...r })) as AdminWorld[];

/** A build on the Builds tab: how it stands, and what it cost (`estimated` before 9 Oct; `floor`: at least this). */
export type AdminBuild = {
  id: number; at: number; prompt: string; mogOf: string | null; photo: boolean; mog: boolean; passes: number; ok: boolean; minutes: number; cost: number; problem: string | null;
  status: BuildStatus; estimated: boolean; floor: boolean;
};
export function adminBuilds(limit = 80, now = Date.now()): AdminBuild[] {
  // a row still 'running' that this server is not running was left by one that stopped (deploy/boot.mjs marks them as
  // the server starts; this catches a server started without it, as on the Mac)
  interruptBuilds(runningRows());
  const rows = db.prepare("SELECT id, prompt, model, attempts, ok, findings, ms, created_at, status, cost_usd, usage FROM generations WHERE model != 'offline' ORDER BY id DESC LIMIT ?").all(limit) as (BuildRow & { id: number; prompt: string; findings: string; created_at: number })[];
  return rows.map((r) => {
    const m = r.prompt.match(/^\[mog of ([a-z0-9-]+)\] ([\s\S]*)$/);
    let problem: string | null = null;
    const status = statusOf(r), spend = buildSpend(r);
    if (status === 'error') {
      try { const f = JSON.parse(r.findings) as unknown[]; const x = f[0]; problem = typeof x === 'string' ? x : x && typeof x === 'object' && 'message' in x ? String((x as { message: unknown }).message) : null; } catch { /* keep null */ }
    }
    return {
      id: r.id, at: r.created_at, prompt: m ? m[2] : r.prompt, mogOf: m ? m[1] : null, photo: r.model.includes('+vision'), mog: r.model.includes('+mog'),
      passes: r.attempts, ok: !!r.ok, minutes: (status === 'running' ? now - r.created_at : r.ms) / 60_000, cost: spend.usd, problem,
      status, estimated: spend.estimated, floor: spend.floor,
    };
  });
}

export type AdminScore = { id: number; player: string; title: string; slug: string; time_ms: number; score: number | null; created_at: number; hidden: number };
export const adminScores = (limit = 120) => db.prepare(`
  SELECT s.id, s.player, g.title, g.slug, s.time_ms, s.score, s.created_at, s.hidden
  FROM scores s JOIN games g ON g.id = s.game_id ORDER BY s.id DESC LIMIT ?`).all(limit).map((r) => ({ ...r })) as AdminScore[];

export const setWorldHidden = (id: string, hidden: boolean) =>
  db.prepare('UPDATE games SET hidden = ? WHERE id = ?').run(hidden ? 1 : 0, id).changes > 0;
/**
 * Who can open a world (the owner, 14 Nov: "I need to have control over that"):
 *   live   listed: home, lists, search, Mogs (hidden 0)
 *   link   unlisted: every list but the homepage (2 Dec), and anyone with its link can play it (hidden 1, meta.unlisted 1)
 *   owner  only the owner's session can open it; its link is "not found" for everyone else (hidden 1, no unlisted)
 */
export type WorldVisibility = 'live' | 'link' | 'owner';
export const setWorldVisibility = (id: string, v: WorldVisibility) =>
  db.prepare(v === 'link'
    ? "UPDATE games SET hidden = 1, meta = json_set(COALESCE(meta, '{}'), '$.unlisted', 1) WHERE id = ?"
    : "UPDATE games SET hidden = ?, meta = CASE WHEN meta IS NULL THEN NULL ELSE json_remove(meta, '$.unlisted') END WHERE id = ?")
    .run(...(v === 'link' ? [id] : [v === 'live' ? 0 : 1, id])).changes > 0;
/** Tick or untick a world for New Releases (the owner, 29 Nov). */
export const setWorldNewRelease = (id: string, on: boolean) =>
  db.prepare('UPDATE games SET new_release = ? WHERE id = ?').run(on ? 1 : 0, id).changes > 0;
export const setScoreHidden = (id: number, hidden: boolean) =>
  db.prepare('UPDATE scores SET hidden = ? WHERE id = ?').run(hidden ? 1 : 0, id).changes > 0;
