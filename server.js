import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { randomBytes } from 'node:crypto';
import { resolve, extname } from 'node:path';

const isDev = process.env.NODE_ENV !== 'production';
const root = process.cwd();
const vite = isDev ? await (await import('vite')).createServer({ server: { middlewareMode: true }, appType: 'spa' }) : null;
const server = createServer(async (req, res) => {
  if (vite) return vite.middlewares(req, res, () => {});
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = path === '/' ? 'index.html' : `.${path}`;
  try {
    const body = await readFile(resolve(root, 'dist', file));
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 1_500_000 });
const rooms = new Map();
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => Array.from(randomBytes(6), b => alphabet[b % alphabet.length]).join('');
const token = () => randomBytes(24).toString('hex');
function send(ws, type, data = {}) { if (ws.readyState === 1) ws.send(JSON.stringify({ type, ...data })); }
function presence(room) { return { teacher: !!room.slots.teacher?.ws, cctv: !!room.slots.cctv?.ws }; }
function leave(slot, immediate = false) {
  if (!slot) return;
  const { room, role } = slot;
  if (slot.ws?.slot === slot) slot.ws.slot = null;
  slot.ws = null;
  if (slot.timer) clearTimeout(slot.timer);
  slot.timer = setTimeout(() => {
    if (room.slots[role] !== slot) return;
    room.slots[role] = null;
    if (role === 'teacher') {
      for (const peerRole of ['cctv']) { const peer = room.slots[peerRole]; if (peer?.ws) send(peer.ws, 'room_closed'); if (peer?.timer) clearTimeout(peer.timer); }
      rooms.delete(room.code);
    } else if (room.slots.teacher?.ws) send(room.slots.teacher.ws, 'peer_presence', { peers: presence(room) });
  }, immediate ? 0 : 30_000);
  if (room.slots.teacher?.ws) send(room.slots.teacher.ws, 'peer_presence', { peers: presence(room) });
}
function connect(ws, msg) {
  const fail = message => send(ws, 'room_error', { message });
  if (msg.type === 'create_room') {
    let roomCode; do roomCode = code(); while (rooms.has(roomCode));
    const room = { code: roomCode, slots: { teacher: null, cctv: null }, state: null, board: null };
    rooms.set(roomCode, room);
    const slot = { room, role: 'teacher', token: token(), ws };
    room.slots.teacher = slot; ws.slot = slot;
    send(ws, 'room_joined', { role: slot.role, code: room.code, token: slot.token, peers: presence(room), state: room.state, board: room.board });
    return;
  }
  if (msg.type === 'join_room') {
    const room = rooms.get(String(msg.code || '').toUpperCase());
    if (!room) return fail('Kode kelas tidak ditemukan.');
    const slot = room.slots.cctv;
    if (slot) return fail(slot.ws ? 'Slot CCTV sudah digunakan.' : 'Slot CCTV sedang menunggu koneksi ulang.');
    const joined = { room, role: 'cctv', token: token(), ws };
    room.slots.cctv = joined; ws.slot = joined;
    send(ws, 'room_joined', { role: joined.role, code: room.code, token: joined.token, peers: presence(room), state: room.state, board: room.board });
    if (room.slots.teacher?.ws) send(room.slots.teacher.ws, 'peer_presence', { peers: presence(room) });
    return;
  }
  if (msg.type === 'resume') {
    const room = rooms.get(String(msg.code || '').toUpperCase());
    const slot = room?.slots?.[msg.role];
    if (!slot || slot.token !== msg.token || slot.ws) return fail('Sesi tidak dapat dilanjutkan.');
    clearTimeout(slot.timer); slot.timer = null; slot.ws = ws; ws.slot = slot;
    send(ws, 'room_joined', { role: slot.role, code: room.code, token: slot.token, peers: presence(room), state: room.state, board: room.board });
    return;
  }
  const slot = ws.slot;
  if (!slot) return fail('Buat atau gabung kelas terlebih dahulu.');
  if (msg.type === 'teacher_state' || msg.type === 'board_snapshot') {
    if (slot.role !== 'teacher') return fail('Hanya guru yang dapat mengubah keadaan kelas.');
    if (msg.type === 'teacher_state') slot.room.state = msg.state;
    else slot.room.board = typeof msg.data === 'string' ? msg.data.slice(0, 1_400_000) : null;
    const cctv = slot.room.slots.cctv?.ws;
    if (cctv) send(cctv, msg.type, msg.type === 'teacher_state' ? { state: slot.room.state } : { data: slot.room.board });
  }
}
wss.on('connection', ws => {
  ws.on('message', raw => { try { connect(ws, JSON.parse(raw)); } catch { send(ws, 'room_error', { message: 'Pesan tidak valid.' }); } });
  ws.on('close', () => leave(ws.slot));
});
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://localhost').pathname !== '/ws') return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
const port = Number(process.env.PORT || 5173);
server.listen(port, '0.0.0.0', () => console.log(`Ruang Kelas ${isDev ? 'dev' : 'server'} listening on :${port}`));
process.on('SIGTERM', async () => { server.close(); await vite?.close(); process.exit(0); });
