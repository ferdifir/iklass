const SESSION_KEY = 'iklass-network-session';

export class ClassroomNetwork extends EventTarget {
  constructor() { super(); this.ws = null; this.role = null; this.code = null; this.sessionToken = null; this.connected = false; this.retryTimer = null; }
  emit(type, detail = {}) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  connect(action, data = {}) {
    if (this.ws && this.ws.readyState < WebSocket.CLOSING) return;
    this.action = action; this.actionData = data;
    const wsUrl = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;
    const ws = this.ws = new WebSocket(wsUrl);
    ws.addEventListener('open', () => {
      if (action === 'resume') this.send('resume', { code: this.code, role: this.role, token: this.sessionToken });
      else this.send(action, data);
    });
    ws.addEventListener('message', event => {
      let message; try { message = JSON.parse(event.data); } catch { return; }
      if (message.type === 'room_joined') {
        this.role = message.role; this.code = message.code; this.sessionToken = message.token; this.connected = true;
        this.playerId = message.playerId || null;
        localStorage.setItem(SESSION_KEY, JSON.stringify({ role: this.role, code: this.code, token: this.sessionToken, playerName: this.playerName || '' }));
      } else if (message.type === 'room_closed') {
        this.connected = false; localStorage.removeItem(SESSION_KEY); this.code = null; this.sessionToken = null;
        this.ws = null; ws.close(); this.emit('room_closed'); return;
      } else if (message.type === 'room_error') {
        this.emit('error', { message: message.message });
        if (this.action === 'resume') { this.code = null; this.sessionToken = null; localStorage.removeItem(SESSION_KEY); }
        this.ws = null; ws.close(); return;
      }
      this.emit(message.type, message);
    });
    ws.addEventListener('close', () => {
      if (this.ws === ws) this.ws = null;
      this.connected = false; this.emit('disconnect');
      if (this.code && this.sessionToken) this.retryTimer = setTimeout(() => this.connect('resume'), 1500);
    });
    ws.addEventListener('error', () => this.emit('error', { message: 'Koneksi ke server kelas gagal.' }));
  }
  createRoom() { this.connect('create_room'); }
  joinRoom(code, name = '', mode = 'player') { this.playerName = name; this.connect('join_room', { code, name, mode }); }
  resumeSaved() {
    try { const saved = JSON.parse(localStorage.getItem(SESSION_KEY)); if (!saved) return false; Object.assign(this, { role: saved.role, code: saved.code, sessionToken: saved.token }); this.connect('resume'); return true; } catch { return false; }
  }
  send(type, data = {}) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type, ...data })); }
  publishState(state) { if (this.role === 'teacher') this.send('teacher_state', { state }); }
  publishPlayerState(player) { if (this.role === 'player') this.send('player_state', player); }
  publishBoardOperation(operation) {
    if (this.connected && (this.role === 'teacher' || this.role === 'player')) this.send('board_operation', { operation });
  }
  sendChatMessage(text) {
    if (this.connected && (this.role === 'teacher' || this.role === 'player')) this.send('chat_message', { text });
  }
  toggleCurtain(index) {
    if (this.connected && (this.role === 'teacher' || this.role === 'player')) this.send('curtain_toggle', { index });
  }
  async uploadPresentation(file, pageCount) {
    if (!this.connected || this.role !== 'teacher') throw new Error('Hanya guru yang dapat mengunggah presentasi.');
    const response = await fetch(`/api/rooms/${this.code}/presentation`, {
      method: 'POST',
      headers: { 'content-type': 'application/pdf', 'x-pdf-pages': String(pageCount), authorization: `Bearer ${this.sessionToken}` },
      body: file,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'PDF gagal diunggah.');
    return result.presentation;
  }
  controlPresentation(action) {
    if (this.connected && this.role === 'teacher') this.send('presentation_control', { action });
  }
  endRoom() {
    if (this.connected && this.role === 'teacher') this.send('end_room');
  }
  sendAudioSignal(to, signal) {
    if (this.connected && to && signal) this.send('audio_signal', { to, signal });
  }
  close() { clearTimeout(this.retryTimer); this.ws?.close(); }
}
