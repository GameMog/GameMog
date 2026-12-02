import http from 'node:http';

/**
 * Hold idle keep-alive connections longer than Render's proxy does (2 Dec). Node's default is 5 s, so the proxy could
 * send a request down a socket Node had just closed: a 502 in 0 ms. `next start --keepAliveTimeout` would do it, but
 * Render's start command lives in its dashboard, so the server Next made is set here (instrumentation.ts), on its first
 * connection: Node reads keepAliveTimeout when a socket goes idle, so setting it then covers every request.
 */
export function bootKeepAlive(ms = 120_000) {
  const proto = http.Server.prototype as http.Server & { __gmKeepAlive?: boolean };
  if (proto.__gmKeepAlive) return;
  proto.__gmKeepAlive = true;
  const emit = proto.emit as (...a: unknown[]) => boolean;
  proto.emit = function (this: http.Server, event: string | symbol, ...args: unknown[]) {
    if (event === 'connection' && this.keepAliveTimeout < ms) {
      this.keepAliveTimeout = ms;
      if (this.headersTimeout <= ms) this.headersTimeout = ms + 1_000;
    }
    return emit.apply(this, [event, ...args]);
  } as typeof proto.emit;
}
