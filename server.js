// Kamionka Royale – serwer multiplayer (bez zależności, tylko Node.js >= 18)
// Uruchomienie:  node server.js     (port z zmiennej PORT, domyślnie 8080)
// Klienci łączą się przez WebSocket: wss://TWOJ-SERWER/?room=KOD
const http = require('http'), crypto = require('crypto');
const PORT = process.env.PORT || 8080, MAX_ROOM = 16, MAX_SOCIAL = 400, SOCIAL = 'socialhub9x';
const rooms = new Map();

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' });
  res.end(req.url === '/health' ? 'ok' : 'Kamionka Royale server OK | pokoje: ' + rooms.size + ' | graczy: ' + [...rooms.values()].reduce((a, s) => a + s.size, 0));
});

function frame(str, op = 1) {
  const p = Buffer.from(str), n = p.length;
  const h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([h, p]);
}
function send(c, obj) { if (c.sock.destroyed || c.sock.writableLength > 1e6) return; try { c.sock.write(frame(JSON.stringify(obj))); } catch (e) {} }
function bcast(c, obj) { const s = rooms.get(c.room); if (!s) return; const f = frame(JSON.stringify(obj)); for (const o of s) if (o !== c && !o.sock.destroyed && o.sock.writableLength < 1e6) { try { o.sock.write(f); } catch (e) {} } }
function drop(c) {
  if (c.dead) return; c.dead = true;
  const s = rooms.get(c.room); if (s) { s.delete(c); bcast(c, { t: 'l', id: c.id }); if (!s.size) rooms.delete(c.room); }
  try { c.sock.destroy(); } catch (e) {}
}
function handle(c, txt) {
  const now = Date.now(); if (now - c.win > 1000) { c.win = now; c.n = 0; }
  if (++c.n > 150 || txt.length > 6000) return;            // limit szybkości i rozmiaru
  let m; try { m = JSON.parse(txt); } catch (e) { return; }
  if (m.t === 'p' && m.d && typeof m.d === 'object') {
    for (const k in m.d) { if (m.d[k] === null) delete c.pres[k]; else c.pres[k] = m.d[k]; }
    bcast(c, { t: 'p', id: c.id, d: m.d });
  } else if (m.t === 'e') {
    bcast(c, { t: 'e', topic: String(m.topic || '').slice(0, 16), data: m.data, from: c.id });
  }
}
function parse(c) {
  for (;;) {
    const b = c.buf; if (b.length < 2) return;
    const fin = !!(b[0] & 0x80), op = b[0] & 15, masked = !!(b[1] & 0x80); let len = b[1] & 127, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
    if (len > 65536 || !masked) return drop(c);
    if (b.length < off + 4 + len) return;
    const mask = b.slice(off, off + 4), data = Buffer.from(b.slice(off + 4, off + 4 + len));
    for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
    c.buf = b.slice(off + 4 + len); c.seen = Date.now();
    if (op === 8) return drop(c);
    if (op === 9) { try { c.sock.write(frame(data.toString(), 10)); } catch (e) {} continue; }
    if (op === 10) continue;
    if (op === 1 || op === 0) { c.frag = op === 1 ? [data] : (c.frag || []).concat([data]); if (fin) { handle(c, Buffer.concat(c.frag).toString()); c.frag = null; } }
  }
}
server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x'), room = (u.searchParams.get('room') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24), key = req.headers['sec-websocket-key'];
  if (!key || !room || String(req.headers.upgrade).toLowerCase() !== 'websocket') { sock.destroy(); return; }
  const set = rooms.get(room) || new Set();
  if (set.size >= (room === SOCIAL ? MAX_SOCIAL : MAX_ROOM)) { sock.write('HTTP/1.1 503 Service Unavailable\r\n\r\n'); sock.destroy(); return; }
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  sock.setNoDelay(true);
  const c = { sock, room, id: 'p' + crypto.randomBytes(4).toString('hex'), pres: {}, buf: Buffer.alloc(0), n: 0, win: 0, seen: Date.now() };
  set.add(c); rooms.set(room, set);
  const others = {}; for (const o of set) if (o !== c) others[o.id] = o.pres;
  send(c, { t: 'init', me: c.id, pres: others });
  sock.on('data', d => { c.buf = Buffer.concat([c.buf, d]); parse(c); });
  sock.on('close', () => drop(c)); sock.on('error', () => drop(c));
});
setInterval(() => { const now = Date.now(); for (const s of rooms.values()) for (const c of [...s]) { if (now - c.seen > 90000) drop(c); else try { c.sock.write(frame('', 9)); } catch (e) {} } }, 25000);
server.listen(PORT, () => console.log('Kamionka Royale server nasłuchuje na porcie ' + PORT));
