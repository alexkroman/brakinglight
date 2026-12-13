// A bad network between one test phone and the server: a TCP proxy (HTTP and the game's WebSocket both go through it)
// that holds each chunk for half the round trip, give or take the jitter, in order, the way a mobile link does. A
// lost packet on TCP isn't a gap, it's a stall: the bytes behind it wait for the resend, so with chance `loss` a chunk
// holds everything behind it for a resend (RTO) more. cut(s) drops every connection and refuses new ones for s seconds
// (the signal gone): the phone has to find its own way back. cut(s, true) goes silent instead (a tunnel): nothing
// moves for s seconds, then everything held comes through, as TCP gets it there in the end. Used by the play test (--net, --cut).
import net from 'node:net';

// round trip ms, jitter ms (each way), loss (chance a chunk needs a resend), resend ms (TCP's retransmit wait)
export const NET_PROFILES = {
  good: { rtt: 0, jitter: 0, loss: 0, rto: 0 },
  wifi: { rtt: 30, jitter: 5, loss: 0.002, rto: 200 },
  '4g': { rtt: 80, jitter: 20, loss: 0.005, rto: 220 },
  '3g': { rtt: 220, jitter: 60, loss: 0.015, rto: 300 },
  bad: { rtt: 380, jitter: 140, loss: 0.04, rto: 400 },
};

export function startProxy(target, prof) {
  const socks = new Set();
  let cutUntil = 0, quietUntil = 0, stalls = 0, chunks = 0;
  // one direction of one connection: each chunk leaves no sooner than the one before it (TCP keeps order)
  // (one queue a direction, sent in order by one timer: a chunk is never written ahead of one still waiting)
  const pipe = (from, to) => {
    let last = 0, timer = null;
    const q = [];
    const drain = () => {
      timer = null;
      const now = Date.now();
      while (q.length && q[0].at <= now) { const { buf } = q.shift(); if (!to.destroyed) to.write(buf); }
      if (q.length) timer = setTimeout(drain, q[0].at - now);
    };
    from.on('data', buf => {
      chunks++;
      let at = Date.now() + prof.rtt / 2 + (Math.random() * 2 - 1) * prof.jitter;
      if (prof.loss && Math.random() < prof.loss) { at += prof.rto; stalls++; }
      at = Math.max(at, last, quietUntil); last = at;
      q.push({ at, buf });
      if (!timer) drain();
    });
  };
  const server = net.createServer(c => {
    if (Date.now() < cutUntil) { c.destroy(); return; }
    const s = net.connect(target, '127.0.0.1');
    socks.add(c); socks.add(s);
    const end = () => { c.destroy(); s.destroy(); socks.delete(c); socks.delete(s); };
    c.on('error', end); s.on('error', end); c.on('close', end); s.on('close', end);
    pipe(c, s); pipe(s, c);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({
    port: server.address().port,
    cut(secs, quiet = false) {
      if (quiet) { quietUntil = Date.now() + secs * 1000; return; }
      cutUntil = Date.now() + secs * 1000; for (const k of socks) k.destroy(); socks.clear();
    },
    get stalls() { return stalls; }, get chunks() { return chunks; },
    close() { for (const k of socks) k.destroy(); server.close(); },
  })));
}
