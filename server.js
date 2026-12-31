import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { readFile, readdir } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { randomBytes } from 'node:crypto';
import { resolve, extname } from 'node:path';
import { canWalkTo, CLASSROOM_REAR_Z, findSeatPosition, SEATED_AVATAR_ROOT_Y, studentSeats, TEACHER_SEATED_AVATAR_ROOT_Y } from './src/classroom/furniture_collision.js';
import { MAX_CHAT_LENGTH } from './src/network/chat_constants.js';
import { SessionStore } from './session_store.js';

const isDev = process.env.NODE_ENV !== 'production';
const root = process.cwd();
const vite = isDev ? await (await import('vite')).createServer({ server: { middlewareMode: true }, appType: 'spa' }) : null;
const lessonDirectory = resolve(root, 'content/lessons');
const lessonAccents = new Set(['sage', 'terracotta', 'coral', 'ochre', 'blue', 'green', 'rose', 'violet', 'ink']);
const nonEmptyText = value => typeof value === 'string' && value.trim().length > 0;
function validateLesson(lesson) {
  if (!lesson || typeof lesson !== 'object' || Array.isArray(lesson)) return 'Root harus berupa object JSON.';
  for (const field of ['id', 'subject', 'status', 'accent', 'title', 'summary', 'objective']) {
    if (!nonEmptyText(lesson[field])) return `Field "${field}" wajib diisi.`;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(lesson.id)) return 'id hanya boleh memakai huruf kecil, angka, dan tanda hubung.';
  if (!lessonAccents.has(lesson.accent)) return `accent harus salah satu dari: ${[...lessonAccents].join(', ')}.`;
  if (!lesson.lesson || !['explanation', 'exampleLabel', 'example'].every(key => nonEmptyText(lesson.lesson[key]))) return 'lesson wajib berisi explanation, exampleLabel, dan example.';
  if (!Array.isArray(lesson.concepts) || !lesson.concepts.length || lesson.concepts.some(item => !nonEmptyText(item?.label) || !nonEmptyText(item?.text))) return 'concepts harus berisi setidaknya satu item dengan label dan text.';

  const activity = lesson.activity;
  if (!activity || !['choice', 'classify', 'sequence', 'matching', 'compose'].includes(activity.type) || !nonEmptyText(activity.prompt) || !nonEmptyText(activity.success)) return 'activity wajib memiliki type yang didukung, prompt, dan success.';
  if (activity.type !== 'compose' && !nonEmptyText(activity.retry)) return 'activity.retry wajib diisi selain untuk type compose.';
  if (activity.type === 'choice') {
    if (!Array.isArray(activity.options) || activity.options.length < 2 || activity.options.some(item => !nonEmptyText(item?.id) || !nonEmptyText(item?.label))) return 'choice.options harus berisi setidaknya dua item dengan id dan label.';
    if (!activity.anyAnswer && (!nonEmptyText(activity.answer) || !activity.options.some(item => item.id === activity.answer))) return 'choice.answer harus cocok dengan salah satu options[].id, kecuali anyAnswer bernilai true.';
  } else if (activity.type === 'classify') {
    if (!Array.isArray(activity.categories) || !activity.categories.length || !Array.isArray(activity.items) || !activity.items.length || activity.items.some(item => !nonEmptyText(item?.id) || !nonEmptyText(item?.label) || !activity.categories.includes(item.answer))) return 'classify membutuhkan categories dan items; setiap item harus punya id, label, dan answer yang cocok dengan kategori.';
  } else if (activity.type === 'sequence') {
    if (!Array.isArray(activity.items) || activity.items.length < 2 || activity.items.some(item => !nonEmptyText(item?.id) || !nonEmptyText(item?.label))) return 'sequence.items harus berisi setidaknya dua langkah dengan id dan label.';
  } else if (activity.type === 'matching') {
    if (!Array.isArray(activity.pairs) || !activity.pairs.length || !Array.isArray(activity.choices) || !activity.choices.length || activity.pairs.some(item => !nonEmptyText(item?.id) || !nonEmptyText(item?.term) || !activity.choices.includes(item.answer))) return 'matching membutuhkan pairs dan choices; setiap pasangan harus memiliki id, term, dan answer yang cocok dengan choices.';
  } else if (activity.type === 'compose') {
    if (!Array.isArray(activity.shapes) || !activity.shapes.length || !Array.isArray(activity.colors) || !activity.colors.length || activity.shapes.some(item => !nonEmptyText(item?.id) || !nonEmptyText(item?.label) || !nonEmptyText(item?.symbol)) || activity.colors.some(item => !nonEmptyText(item?.id) || !nonEmptyText(item?.label) || !/^#[0-9a-f]{6}$/i.test(item?.value || ''))) return 'compose membutuhkan shapes dan colors yang valid.';
  }
  return null;
}
async function loadLessons() {
  const files = (await readdir(lessonDirectory)).filter(name => /^\d{2,}-[a-z0-9-]+\.lesson\.json$/.test(name)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const lessons = [];
  const ids = new Set();
  for (const file of files) {
    let lesson;
    try { lesson = JSON.parse(await readFile(resolve(lessonDirectory, file), 'utf8')); }
    catch { throw new Error(`${file}: JSON tidak valid.`); }
    const problem = validateLesson(lesson);
    if (problem) throw new Error(`${file}: ${problem}`);
    if (ids.has(lesson.id)) throw new Error(`${file}: id "${lesson.id}" sudah dipakai.`);
    ids.add(lesson.id);
    lessons.push(lesson);
  }
  return lessons;
}
const requestHandler = async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  if (requestUrl.pathname === '/api/lessons' && req.method === 'GET') {
    try {
      const lessons = await loadLessons();
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(lessons));
    } catch (error) {
      res.writeHead(500, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ error: `Materi tidak dapat dimuat: ${error.message}` }));
    }
    return;
  }
  const uploadMatch = requestUrl.pathname.match(/^\/api\/rooms\/([A-Z0-9]{6})\/presentation$/);
  const pdfMatch = requestUrl.pathname.match(/^\/api\/rooms\/([A-Z0-9]{6})\/presentation\.pdf$/);
  if (uploadMatch && req.method === 'POST') {
    const room = rooms.get(uploadMatch[1]);
    const auth = req.headers.authorization || '';
    if (!room || !room.teacher || auth !== `Bearer ${room.teacher.token}`) {
      res.writeHead(403, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Hanya guru kelas yang dapat mengunggah presentasi.' })); return;
    }
    if (!/^application\/pdf(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
      res.writeHead(415, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'File harus berupa PDF.' })); return;
    }
    const pageCount = Number(req.headers['x-pdf-pages']);
    if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 300) {
      res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Presentasi dibatasi hingga 300 halaman.' })); return;
    }
    const maxBytes = 25 * 1024 * 1024;
    if (Number(req.headers['content-length']) > maxBytes) {
      res.writeHead(413, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Ukuran PDF maksimal 25 MB.' })); req.resume(); return;
    }
    const chunks = []; let size = 0; let rejected = false;
    req.on('data', chunk => {
      if (rejected) return;
      size += chunk.length;
      if (size > maxBytes) {
        rejected = true;
        res.writeHead(413, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Ukuran PDF maksimal 25 MB.' }));
        req.resume(); return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (rejected) return;
      const data = Buffer.concat(chunks);
      if (data.length < 5 || data.subarray(0, 5).toString() !== '%PDF-') {
        res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Isi file bukan PDF yang valid.' })); return;
      }
      const presentation = room.presentation = { id: token(), data, pageCount, page: 1, active: true };
      const state = { id: presentation.id, pageCount, page: 1, active: true };
      broadcast(room, 'presentation_state', { presentation: state });
      res.writeHead(201, { 'content-type': 'application/json' }); res.end(JSON.stringify({ presentation: state }));
    });
    req.on('error', () => { if (!res.headersSent) { res.writeHead(400); res.end(); } });
    return;
  }
  if (pdfMatch && req.method === 'GET') {
    const room = rooms.get(pdfMatch[1]);
    if (!room?.presentation || requestUrl.searchParams.get('v') !== room.presentation.id) { res.writeHead(404); res.end('PDF tidak ditemukan'); return; }
    res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': room.presentation.data.length, 'cache-control': 'private, max-age=60', 'x-content-type-options': 'nosniff' });
    res.end(room.presentation.data); return;
  }
  if (vite) return vite.middlewares(req, res, () => {});
  const path = requestUrl.pathname;
  const file = path === '/' ? 'index.html' : `.${path}`;
  try {
    const body = await readFile(resolve(root, 'dist', file));
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.ogg':'audio/ogg', '.m4a':'audio/mp4', '.mp4':'video/mp4', '.json':'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
    const type = types[extname(file)] || 'application/octet-stream';
    if (type.startsWith('audio/')) {
      const range=req.headers.range;
      const headers={'content-type':type,'accept-ranges':'bytes','content-length':body.length};
      if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);let start=0,end=body.length-1;
        if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'content-range':`bytes */${body.length}`});res.end();return;}
        if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}else start=Math.max(0,body.length-Number(match[2]));
        if(start<0||start>end||start>=body.length||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){res.writeHead(416,{'content-range':`bytes */${body.length}`});res.end();return;}
        res.writeHead(206,{...headers,'content-length':end-start+1,'content-range':`bytes ${start}-${end}/${body.length}`});res.end(body.subarray(start,end+1));return;
      }
      res.writeHead(200,headers);res.end(body);return;
    }
    res.writeHead(200, { 'content-type': type }); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
};
const certPath = process.env.HTTPS_CERT;
const keyPath = process.env.HTTPS_KEY;
if (!!certPath !== !!keyPath) throw new Error('HTTPS_CERT dan HTTPS_KEY harus diatur bersama.');
const server = certPath
  ? createHttpsServer({ cert: await readFile(resolve(root, certPath)), key: await readFile(resolve(root, keyPath)) }, requestHandler)
  : createHttpServer(requestHandler);
const wss = new WebSocketServer({ noServer: true, maxPayload: 1_500_000 });
const rooms = new Map();
const sessionStore = new SessionStore(process.env.DATABASE_PATH || resolve(root, 'data/classroom.sqlite'));
const configuredPlayerSessionTtl = Number(process.env.PLAYER_SESSION_TTL_MS);
const PLAYER_SESSION_TTL_MS = Number.isFinite(configuredPlayerSessionTtl) && configuredPlayerSessionTtl > 0
  ? configuredPlayerSessionTtl
  : 30 * 60 * 1000;
const TEACHER_RECONNECT_GRACE_MS = 30_000;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => Array.from(randomBytes(6), b => alphabet[b % alphabet.length]).join('');
const token = () => randomBytes(24).toString('hex');
function iceServers() {
  try {
    const configured = JSON.parse(process.env.WEBRTC_ICE_SERVERS || 'null');
    if (Array.isArray(configured) && configured.length) return configured;
  } catch { /* Use the public STUN fallback until deployment provides ICE servers. */ }
  return [{ urls: 'stun:stun.l.google.com:19302' }];
}
function send(ws, type, data = {}) { if (ws.readyState === 1) ws.send(JSON.stringify({ type, ...data })); }
function presence(room) { return { teacher: !!room.teacher?.ws, players: [...room.players.values()].filter(slot => slot.ws).length, cctv: [...room.viewers.values()].filter(slot => slot.ws).length }; }
function audioPeerData(slot) {
  return { id: slot.token, role: slot.role, name: slot.role === 'teacher' ? 'Guru' : slot.name || 'Pemain' };
}
function audioPeers(room) {
  return [room.teacher, ...room.players.values(), ...room.viewers.values()].filter(slot => slot?.ws).map(audioPeerData);
}
function playerData(slot) { return { id: slot.token, name: slot.name, appearance: slot.appearance, seat: slot.seat, pose: slot.pose, connected: !!slot.ws }; }
function playersIn(room) { return [...room.players.values()].map(playerData); }
function roomSlot(room, role, sessionToken) {
  if (role === 'teacher') return room.teacher;
  if (role === 'player') return room.players.get(sessionToken);
  if (role === 'cctv') return room.viewers.get(sessionToken);
  return null;
}
function sendRoomJoined(ws, slot) {
  const { room } = slot;
  const state = room.state ? {
    ...room.state,
    classroom: { ...(room.state.classroom || {}), curtains: [...room.curtains] },
  } : null;
  send(ws, 'room_joined', {
    role: slot.role, code: room.code, token: slot.token,
    playerId: slot.role === 'player' ? slot.token : null,
    player: slot.role === 'player' ? playerData(slot) : null,
    full: slot.role === 'cctv' && slot.mode !== 'cctv',
    peers: presence(room), state, players: playersIn(room),
    boardStrokes: room.boardStrokes,
    audioPeers: audioPeers(room),
    presentation: room.presentation ? { id: room.presentation.id, pageCount: room.presentation.pageCount, page: room.presentation.page, active: room.presentation.active } : null,
    iceServers: iceServers(),
  });
}
function broadcast(room, type, data = {}, excluded = null) {
  const clients = [room.teacher?.ws, ...[...room.players.values()].map(slot => slot.ws), ...[...room.viewers.values()].map(slot => slot.ws)];
  for (const ws of clients) if (ws && ws !== excluded) send(ws, type, data);
}
function availableSeat(room) {
  const occupied = new Set();
  for (const player of room.players.values()) occupied.add(`${player.seat.x},${player.seat.z}`);
  return studentSeats.find(seat => !occupied.has(`${seat.x},${seat.z}`)) || null;
}
function cleanPose(raw, fallback, assignedSeat = null) {
  const pose = raw && typeof raw === 'object' ? raw : {};
  const value = (key, min, max) => Number.isFinite(pose[key]) ? Math.max(min, Math.min(max, pose[key])) : fallback[key];
  const clean = {
    x: value('x', -5.55, 5.55), y: value('y', 0, 1.5), z: value('z', -6.55, CLASSROOM_REAR_Z - 0.45),
    yaw: value('yaw', -Math.PI * 8, Math.PI * 8), pitch: value('pitch', -1.2, 1.2),
    anim: ['idle', 'walk', 'run', 'jump', 'sit', 'entering'].includes(pose.anim) ? pose.anim : 'idle',
  };
  const seatedSeat = clean.anim === 'sit'
    ? studentSeats.find(seat => Math.hypot(clean.x - seat.x, clean.z - seat.z) <= 0.08)
    : null;
  if (clean.anim === 'sit' && !seatedSeat) clean.anim = 'idle';
  if (seatedSeat) {
    clean.x = seatedSeat.x;
    clean.y = SEATED_AVATAR_ROOT_Y;
    clean.z = seatedSeat.z;
    clean.yaw = seatedSeat.yaw || 0;
  }
  const seated = !!seatedSeat;
  if (!seated && !canWalkTo(clean.x, clean.z, 0.28, clean.anim === 'entering' ? assignedSeat : null)) {
    clean.x = fallback.x; clean.z = fallback.z;
  }
  return clean;
}
function cleanTeacherState(room, state) {
  if (!state?.teacher) return state;
  const previous = room.state?.teacher || state.teacher;
  const teacher = { ...state.teacher };
  teacher.x = Number.isFinite(teacher.x) ? Math.max(-5.55, Math.min(5.55, teacher.x)) : previous.x;
  teacher.z = Number.isFinite(teacher.z) ? Math.max(-6.55, Math.min(CLASSROOM_REAR_Z - 0.45, teacher.z)) : previous.z;
  const seat = teacher.anim === 'sit' ? findSeatPosition(teacher.x, teacher.z) : null;
  const seated = !!seat;
  if (seated) {
    teacher.x = seat.x;
    teacher.y = seat.x === 4.9 && seat.z === -5.75 ? TEACHER_SEATED_AVATAR_ROOT_Y : SEATED_AVATAR_ROOT_Y;
    teacher.z = seat.z;
    teacher.yaw = seat.yaw || 0;
  } else {
    if (teacher.anim === 'sit') teacher.anim = 'idle';
    teacher.y = Number.isFinite(teacher.y) ? Math.max(0, Math.min(1.5, teacher.y)) : previous.y || 0;
  }
  if (!seated && !canWalkTo(teacher.x, teacher.z)) { teacher.x = previous.x; teacher.z = previous.z; }
  return {
    ...state,
    teacher,
    classroom: { ...(state.classroom || {}), curtains: [...room.curtains] },
  };
}
function canWriteBoard(room, slot) {
  if (!['teacher', 'player'].includes(slot.role)) return false;
  const pose = slot.role === 'teacher' ? room.state?.teacher : slot.pose;
  if (!pose || pose.anim === 'sit' || pose.anim === 'entering') return false;
  const boardX = Math.max(-2.6, Math.min(2.6, pose.x));
  const dx = boardX - pose.x;
  const dz = -6.625 - pose.z;
  const distance = Math.hypot(dx, dz);
  if (distance > 2.3) return false;
  if (distance < 0.001) return true;
  const forwardX = -Math.sin(pose.yaw || 0);
  const forwardZ = -Math.cos(pose.yaw || 0);
  return (forwardX * dx + forwardZ * dz) / distance >= 0.45;
}
function validBoardPoint(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0 && point.x <= 1500 && point.y >= 0 && point.y <= 520;
}
function handleBoardOperation(room, slot, ws, operation) {
  if (!canWriteBoard(room, slot)) return send(ws, 'board_error', { message: 'Berdiri dekat papan dan hadapkan pandangan ke papan untuk menulis.', boardStrokes: room.boardStrokes });
  if (!operation || typeof operation !== 'object') return;
  if (operation.type === 'clear') {
    room.boardStrokes = [];
    room.activeBoardStrokes.clear();
    broadcast(room, 'board_operation', { operation: { type: 'clear' } });
    return;
  }
  if (operation.type === 'text') {
    const colors = ['#f4f1df', '#f2d477', '#e79a83', '#9ac9cc'];
    const text = typeof operation.text === 'string' ? operation.text.trim().slice(0, 120) : '';
    if (!text || !validBoardPoint(operation.point) || !colors.includes(operation.color)) return;
    if (room.boardStrokes.length >= 500) return;
    const item = { type: 'text', text, point: operation.point, color: operation.color };
    room.boardStrokes.push(item);
    broadcast(room, 'board_operation', { operation: item });
    return;
  }
  if (operation.type === 'start') {
    if (typeof operation.id !== 'string' || operation.id.length > 100 || !validBoardPoint(operation.point)) return;
    if (room.activeBoardStrokes.has(operation.id)) return;
    const colors = ['#f4f1df', '#f2d477', '#e79a83', '#9ac9cc', '#354d48'];
    if (!colors.includes(operation.color) || ![8, 30].includes(operation.width)) return;
    const stroke = { id: operation.id, color: operation.color, width: operation.width, points: [operation.point], active: true };
    room.boardStrokes.push(stroke);
    room.activeBoardStrokes.set(stroke.id, { slotToken: slot.token, stroke });
    broadcast(room, 'board_operation', { operation: { type: 'start', id: stroke.id, point: operation.point, color: stroke.color, width: stroke.width } });
    return;
  }
  const active = room.activeBoardStrokes.get(operation.id);
  if (!active || active.slotToken !== slot.token) return;
  if (operation.type === 'point' && validBoardPoint(operation.point)) {
    if (active.stroke.points.length >= 20_000) return;
    active.stroke.points.push(operation.point);
    broadcast(room, 'board_operation', { operation: { type: 'point', id: operation.id, point: operation.point } });
  } else if (operation.type === 'end') {
    active.stroke.active = false;
    room.activeBoardStrokes.delete(operation.id);
    broadcast(room, 'board_operation', { operation: { type: 'end', id: operation.id } });
  }
}
function leave(slot) {
  if (!slot) return;
  const { room, role } = slot;
  broadcast(room, 'audio_peer_left', { peerId: slot.token });
  if (slot.ws?.slot === slot) slot.ws.slot = null;
  slot.ws = null;
  if (role === 'player') broadcast(room, 'player_presence', { playerId: slot.token, connected: false });
  if (slot.timer) clearTimeout(slot.timer);
  if (role === 'teacher') scheduleTeacherClose(room, TEACHER_RECONNECT_GRACE_MS);
  else {
    const expiresAt = Date.now() + PLAYER_SESSION_TTL_MS;
    sessionStore.setParticipantExpiry(slot, expiresAt);
    scheduleParticipantCleanup(slot, PLAYER_SESSION_TTL_MS);
  }
  if (room.teacher?.ws) send(room.teacher.ws, 'peer_presence', { peers: presence(room) });
}
function closeRoom(room, reason = 'teacher_disconnected') {
  if (rooms.get(room.code) !== room) return;
  broadcast(room, 'room_closed', { reason });
  for (const peer of [...room.players.values(), ...room.viewers.values()]) if (peer.timer) clearTimeout(peer.timer);
  if (room.teacher?.timer) clearTimeout(room.teacher.timer);
  rooms.delete(room.code);
  sessionStore.removeRoom(room);
}
function scheduleTeacherClose(room, delay) {
  if (room.teacher?.timer) clearTimeout(room.teacher.timer);
  const teacher = room.teacher;
  if (!teacher) return;
  teacher.timer = setTimeout(() => {
    if (room.teacher !== teacher || teacher.ws) return;
    closeRoom(room);
  }, delay);
}
function scheduleParticipantCleanup(slot, delay) {
  if (slot.timer) clearTimeout(slot.timer);
  slot.timer = setTimeout(() => {
    if (roomSlot(slot.room, slot.role, slot.token) !== slot || slot.ws) return;
    if (slot.role === 'player') {
      slot.room.players.delete(slot.token);
      broadcast(slot.room, 'player_left', { playerId: slot.token, seat: slot.seat });
      if (slot.room.teacher?.ws) send(slot.room.teacher.ws, 'peer_presence', { peers: presence(slot.room) });
    } else {
      slot.room.viewers.delete(slot.token);
      if (slot.room.teacher?.ws) send(slot.room.teacher.ws, 'peer_presence', { peers: presence(slot.room) });
    }
    sessionStore.removeParticipant(slot);
  }, delay);
}
function restoreRooms() {
  const now = Date.now();
  for (const saved of sessionStore.restore(now, PLAYER_SESSION_TTL_MS)) {
    const room = {
      code: saved.code, teacher: null, players: new Map(), viewers: new Map(), state: null,
      curtains: saved.curtains, boardStrokes: [], activeBoardStrokes: new Map(), presentation: null,
    };
    room.teacher = { room, role: 'teacher', token: saved.teacherToken, ws: null, timer: null };
    rooms.set(room.code, room);
    for (const participant of saved.participants) {
      const slot = {
        ...participant, room, ws: null, timer: null,
        pose: participant.role === 'player' ? { x: 0, y: 0, z: 6.15, yaw: 0, pitch: 0, anim: 'entering' } : undefined,
      };
      if (slot.role === 'player') room.players.set(slot.token, slot);
      else room.viewers.set(slot.token, slot);
      scheduleParticipantCleanup(slot, Math.max(0, slot.expiresAt - now));
    }
    scheduleTeacherClose(room, TEACHER_RECONNECT_GRACE_MS);
  }
}
function connect(ws, msg) {
  const fail = message => send(ws, 'room_error', { message });
  if (msg.type === 'create_room') {
    let roomCode; do roomCode = code(); while (rooms.has(roomCode));
    const room = { code: roomCode, teacher: null, players: new Map(), viewers: new Map(), state: null, curtains: [true, true, true, true], boardStrokes: [], activeBoardStrokes: new Map(), presentation: null };
    rooms.set(roomCode, room);
    const slot = { room, role: 'teacher', token: token(), ws };
    room.teacher = slot; ws.slot = slot;
    sessionStore.createRoom(room);
    sendRoomJoined(ws, slot);
    return;
  }
  if (msg.type === 'join_room') {
    const room = rooms.get(String(msg.code || '').toUpperCase());
    if (!room) return fail('Kode kelas tidak ditemukan.');
    const seat = availableSeat(room);
    const role = msg.mode === 'cctv' || !seat ? 'cctv' : 'player';
    const playerName = String(msg.name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24);
    const joined = { room, role, mode: msg.mode === 'cctv' ? 'cctv' : 'auto', token: token(), ws };
    if (role === 'player') {
      joined.seat = seat;
      joined.assignedSeat = seat;
      joined.name = playerName || `Pemain ${room.players.size + 1}`;
      joined.appearance = null;
      joined.pose = { x: 0, y: 0, z: 6.15, yaw: 0, pitch: 0, anim: 'entering' };
      room.players.set(joined.token, joined);
    } else room.viewers.set(joined.token, joined);
    ws.slot = joined;
    sessionStore.saveParticipant(joined);
    sendRoomJoined(ws, joined);
    if (role === 'player') broadcast(room, 'player_joined', { player: playerData(joined) }, ws);
    broadcast(room, 'audio_peer_joined', { peer: audioPeerData(joined) }, ws);
    if (room.teacher?.ws) send(room.teacher.ws, 'peer_presence', { peers: presence(room) });
    return;
  }
  if (msg.type === 'resume') {
    const room = rooms.get(String(msg.code || '').toUpperCase());
    const slot = room && roomSlot(room, msg.role, msg.token);
    if (!slot || slot.token !== msg.token || slot.ws) return fail('Sesi tidak dapat dilanjutkan.');
    clearTimeout(slot.timer); slot.timer = null;
    if (slot.role === 'teacher') {
      clearTimeout(room.teacher.timer);
      room.teacher.timer = null;
    } else sessionStore.setParticipantExpiry(slot, null);
    slot.ws = ws; ws.slot = slot;
    sendRoomJoined(ws, slot);
    if (slot.role === 'player') {
      broadcast(room, 'player_presence', { playerId: slot.token, connected: true }, ws);
      broadcast(room, 'player_joined', { player: playerData(slot) }, ws);
    }
    broadcast(room, 'audio_peer_joined', { peer: audioPeerData(slot) }, ws);
    return;
  }
  const slot = ws.slot;
  if (!slot) return fail('Buat atau gabung kelas terlebih dahulu.');
  if (msg.type === 'end_room') {
    if (slot.role !== 'teacher') return fail('Hanya guru yang dapat mengakhiri kelas.');
    closeRoom(slot.room, 'teacher_ended');
    return;
  }
  if (msg.type === 'teacher_state') {
    if (slot.role !== 'teacher') return fail('Hanya guru yang dapat mengubah keadaan kelas.');
    slot.room.state = cleanTeacherState(slot.room, msg.state);
    broadcast(slot.room, 'teacher_state', { state: slot.room.state }, ws);
    return;
  }
  if (msg.type === 'player_state') {
    if (slot.role !== 'player') return fail('Hanya pemain yang dapat mengirim gerakan karakter.');
    const previousSeat = JSON.stringify(slot.seat);
    const previousName = slot.name;
    const previousAppearance = JSON.stringify(slot.appearance);
    slot.pose = cleanPose(msg.pose, slot.pose, slot.assignedSeat || slot.seat);
    slot.seat = slot.pose.anim === 'sit'
      ? studentSeats.find(seat => seat.x === slot.pose.x && seat.z === slot.pose.z)
      : slot.assignedSeat || slot.seat;
    if (typeof msg.name === 'string') slot.name = msg.name.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24) || slot.name;
    if (msg.appearance && typeof msg.appearance === 'object') slot.appearance = msg.appearance;
    if (previousSeat !== JSON.stringify(slot.seat) || previousName !== slot.name || previousAppearance !== JSON.stringify(slot.appearance)) sessionStore.saveParticipant(slot);
    broadcast(slot.room, 'player_state', { player: playerData(slot) }, ws);
    return;
  }
  if (msg.type === 'curtain_toggle') {
    if (!['teacher', 'player'].includes(slot.role)) return;
    if (!Number.isInteger(msg.index) || msg.index < 0 || msg.index >= slot.room.curtains.length) return;
    const open = slot.room.curtains[msg.index] = !slot.room.curtains[msg.index];
    sessionStore.saveCurtains(slot.room);
    broadcast(slot.room, 'curtain_state', { index: msg.index, open });
    return;
  }
  if (msg.type === 'presentation_control') {
    if (slot.role !== 'teacher' || !slot.room.presentation) return;
    const presentation = slot.room.presentation;
    if (msg.action === 'close') presentation.active = false;
    else if (msg.action === 'open') presentation.active = true;
    else if (msg.action === 'next') presentation.page = Math.min(presentation.pageCount, presentation.page + 1);
    else if (msg.action === 'previous') presentation.page = Math.max(1, presentation.page - 1);
    else if (msg.action === 'page' && Number.isInteger(msg.page)) presentation.page = Math.max(1, Math.min(presentation.pageCount, msg.page));
    else return;
    broadcast(slot.room, 'presentation_state', { presentation: { id: presentation.id, pageCount: presentation.pageCount, page: presentation.page, active: presentation.active } });
    return;
  }
  if (msg.type === 'chat_message') {
    if (!['teacher', 'player'].includes(slot.role)) return send(ws, 'chat_error', { message: 'Penonton CCTV tidak dapat mengirim chat.' });
    const text = typeof msg.text === 'string'
      ? msg.text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LENGTH)
      : '';
    if (!text) return;
    broadcast(slot.room, 'chat_message', {
      id: slot.token,
      role: slot.role,
      name: slot.role === 'teacher' ? 'Guru' : slot.name || 'Pemain',
      text,
    });
    return;
  }
  if (msg.type === 'audio_signal') {
    if (!['teacher', 'player', 'cctv'].includes(slot.role) || typeof msg.to !== 'string' || !msg.signal || typeof msg.signal !== 'object') return;
    let signalSize = 0;
    try { signalSize = JSON.stringify(msg.signal).length; } catch { return; }
    if (signalSize > 80_000) return;
    const description = msg.signal.description;
    const candidate = msg.signal.candidate;
    if (description && !['offer', 'answer'].includes(description.type)) return;
    if (!description && (!candidate || typeof candidate !== 'object')) return;
    const target = [slot.room.teacher, ...slot.room.players.values(), ...slot.room.viewers.values()]
      .find(peer => peer?.token === msg.to && peer.ws);
    if (!target || target === slot) return;
    send(target.ws, 'audio_signal', { from: audioPeerData(slot), signal: msg.signal });
    return;
  }
  if (msg.type === 'board_operation') {
    handleBoardOperation(slot.room, slot, ws, msg.operation);
  }
}
restoreRooms();
wss.on('connection', ws => {
  ws.on('message', raw => { try { connect(ws, JSON.parse(raw)); } catch { send(ws, 'room_error', { message: 'Pesan tidak valid.' }); } });
  ws.on('close', () => leave(ws.slot));
});
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://localhost').pathname !== '/ws') return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
const port = Number(process.env.PORT || 5173);
server.listen(port, '0.0.0.0', () => console.log(`Ruang Kelas ${isDev ? 'dev' : 'server'} listening on ${certPath ? 'https' : 'http'} :${port}`));
process.on('SIGTERM', async () => { server.close(); await vite?.close(); sessionStore.close(); process.exit(0); });
