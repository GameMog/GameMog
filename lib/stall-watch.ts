import http from 'node:http';

/**
 * Event-loop stall watchdog (2 Dec). Render restarts the single instance when its 5 s health check gets no answer,
 * and the site is down for ~4 minutes each time. This names the cause: every request in flight is tracked, the loop's
 * lag is sampled every 250 ms, and a stall of a second or more logs the lag and the requests that were running
 * (method, path, age), plus the requests that ended during the stall (the culprit is usually one of those). A request that took 3 s or more is logged when it ends. Paths only: no query strings.
 */
export function bootStallWatch(stallMs = 1_000, slowMs = 3_000) {
  const G = globalThis as unknown as { __gmStallWatch?: boolean };
  if (G.__gmStallWatch) return;
  G.__gmStallWatch = true;
  const live = new Map<object, { at: number; what: string }>();
  const recent: { at: number; end: number; what: string }[] = [];
  const proto = http.Server.prototype as http.Server;
  const emit = proto.emit as (...a: unknown[]) => boolean;
  proto.emit = function (this: http.Server, event: string | symbol, ...args: unknown[]) {
    if (event === 'request') {
      const req = args[0] as http.IncomingMessage, res = args[1] as http.ServerResponse;
      const what = `${req.method} ${(req.url ?? '').split('?')[0].slice(0, 120)}`, at = Date.now();
      live.set(res, { at, what });
      const done = () => {
        if (!live.delete(res)) return;
        const end = Date.now(), ms = end - at;
        recent.push({ at, end, what }); if (recent.length > 32) recent.shift();
        if (ms >= slowMs) console.warn(`[slow] ${ms} ms ${what} ${res.statusCode}`);
      };
      res.once('finish', done); res.once('close', done);
    }
    return emit.apply(this, [event, ...args]);
  } as typeof proto.emit;
  let last = Date.now();
  const t = setInterval(() => {
    const now = Date.now(), lag = now - last - 250;
    last = now;
    if (lag < stallMs) return;
    const running = [...live.values()].sort((a, b) => a.at - b.at).slice(0, 8).map((r) => `${r.what} (${now - r.at} ms)`);
    const ended = recent.filter((r) => r.end >= now - lag - 300).slice(-8).map((r) => `${r.what} (took ${r.end - r.at} ms)`);
    console.warn(`[stall] event loop blocked ~${lag} ms; in flight: ${running.join(', ') || 'none'}; just finished: ${ended.join(', ') || 'none'}; rss ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
  }, 250);
  t.unref?.();
}
