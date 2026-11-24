const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

export class ClassroomAudio extends EventTarget {
  constructor(network) {
    super();
    this.network = network;
    this.role = null;
    this.peerId = null;
    this.peers = new Map();
    this.iceServers = ICE_SERVERS;
    this.connections = new Map();
    this.remoteAudio = new Map();
    this.meters = new Map();
    this.stream = null;
    this.audioContext = null;
    this.meterTimer = null;
    this.micEnabled = false;
    this.unlockPlayback = () => {
      this.audioContext?.resume().catch(() => {});
      for (const { audio } of this.remoteAudio.values()) audio.play().catch(() => {});
    };
    document.addEventListener('pointerdown', this.unlockPlayback);
    document.addEventListener('keydown', this.unlockPlayback);
    network.addEventListener('room_joined', event => this.setRoom(event.detail));
    network.addEventListener('audio_peer_joined', event => this.addPeer(event.detail.peer));
    network.addEventListener('audio_peer_left', event => this.removePeer(event.detail.peerId));
    network.addEventListener('audio_signal', event => this.handleSignal(event.detail));
    network.addEventListener('room_closed', () => this.leaveRoom());
    network.addEventListener('disconnect', () => this.clearConnections());
  }

  canSpeak() { return this.role === 'teacher' || this.role === 'player'; }

  preparePlayback() {
    try { this.ensureAudioContext(); } catch { /* Audio playback can still work without the meter. */ }
  }

  setRoom(room) {
    this.clearConnections();
    this.role = room.role;
    this.peerId = room.token;
    this.iceServers = Array.isArray(room.iceServers) && room.iceServers.length ? room.iceServers : ICE_SERVERS;
    this.peers.clear();
    for (const peer of room.audioPeers || []) this.addPeer(peer);
    this.dispatchEvent(new CustomEvent('room_audio_ready', { detail: { role: this.role, micEnabled: this.micEnabled } }));
  }

  addPeer(peer) {
    if (!peer?.id || peer.id === this.peerId || !this.role) return;
    this.peers.set(peer.id, peer);
    if (this.role === 'cctv' && peer.role === 'cctv') return;
    if (this.connections.has(peer.id)) return;
    this.createConnection(peer);
  }

  createConnection(peer) {
    if (!globalThis.RTCPeerConnection) {
      this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: 'Browser ini belum mendukung audio WebRTC.' } }));
      return;
    }
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const entry = { pc, peer, transceiver: null, pendingCandidates: [], audio: null, stream: null, meter: null };
    this.connections.set(peer.id, entry);
    const direction = this.canSpeak() ? 'sendrecv' : 'recvonly';
    entry.transceiver = pc.addTransceiver('audio', { direction });
    if (this.stream?.getAudioTracks()[0]) entry.transceiver.sender.replaceTrack(this.stream.getAudioTracks()[0]).catch(() => {});
    pc.onicecandidate = event => {
      if (event.candidate) this.network.sendAudioSignal(peer.id, { candidate: event.candidate });
    };
    pc.ontrack = event => this.attachRemoteAudio(peer.id, event.streams[0] || new MediaStream([event.track]));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: 'Koneksi audio terputus.' } }));
    };
    if (this.peerId.localeCompare(peer.id) < 0) this.makeOffer(entry);
  }

  async makeOffer(entry) {
    try {
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      this.network.sendAudioSignal(entry.peer.id, { description: entry.pc.localDescription });
    } catch (error) {
      this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: error.message || 'Audio tidak dapat tersambung.' } }));
    }
  }

  async handleSignal({ from, signal }) {
    if (!from?.id || !signal || (this.role === 'cctv' && from.role === 'cctv')) return;
    this.addPeer(from);
    const entry = this.connections.get(from.id);
    if (!entry) return;
    try {
      if (signal.description) {
        await entry.pc.setRemoteDescription(signal.description);
        while (entry.pendingCandidates.length) await entry.pc.addIceCandidate(entry.pendingCandidates.shift());
        if (signal.description.type === 'offer') {
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          this.network.sendAudioSignal(from.id, { description: entry.pc.localDescription });
        }
      } else if (signal.candidate) {
        if (entry.pc.remoteDescription) await entry.pc.addIceCandidate(signal.candidate);
        else entry.pendingCandidates.push(signal.candidate);
      }
    } catch (error) {
      this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: error.message || 'Negosiasi audio gagal.' } }));
    }
  }

  async toggleMicrophone() {
    if (!this.canSpeak() || !this.network.connected) return false;
    if (this.micEnabled) {
      await this.disableMicrophone();
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: 'Akses mikrofon memerlukan browser yang mendukung dan koneksi aman (HTTPS).' } }));
      return false;
    }
    try {
      this.audioContext ||= new AudioContext();
      await this.audioContext.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.stream = stream;
      this.micEnabled = true;
      const track = stream.getAudioTracks()[0];
      for (const entry of this.connections.values()) await entry.transceiver.sender.replaceTrack(track);
      this.startMeter(this.peerId, stream);
      this.dispatchEvent(new CustomEvent('mic_state', { detail: { enabled: true } }));
      return true;
    } catch (error) {
      this.micEnabled = false;
      this.dispatchEvent(new CustomEvent('mic_state', { detail: { enabled: false } }));
      this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: error.name === 'NotAllowedError' ? 'Izin mikrofon ditolak.' : error.message || 'Mikrofon tidak dapat diaktifkan.' } }));
      return false;
    }
  }

  async disableMicrophone() {
    for (const entry of this.connections.values()) await entry.transceiver.sender.replaceTrack(null).catch(() => {});
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.micEnabled = false;
    this.stopMeter(this.peerId);
    this.dispatchEvent(new CustomEvent('mic_state', { detail: { enabled: false } }));
  }

  ensureAudioContext() {
    if (!this.audioContext) this.audioContext = new AudioContext();
    if (this.audioContext.state === 'suspended') this.audioContext.resume().catch(() => {});
    return this.audioContext;
  }

  startMeter(peerId, stream) {
    this.stopMeter(peerId);
    let context;
    try { context = this.ensureAudioContext(); } catch { return; }
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    const source = context.createMediaStreamSource(stream);
    const silentGain = context.createGain();
    silentGain.gain.value = 0;
    source.connect(analyser);
    analyser.connect(silentGain);
    silentGain.connect(context.destination);
    const meter = { analyser, source, silentGain, samples: new Uint8Array(analyser.fftSize), speaking: false, loudFrames: 0, quietFrames: 0 };
    this.meters.set(peerId, meter);
    if (!this.meterTimer) this.meterTimer = setInterval(() => this.sampleMeters(), 80);
  }

  sampleMeters() {
    for (const [peerId, meter] of this.meters) {
      meter.analyser.getByteTimeDomainData(meter.samples);
      let sum = 0;
      for (const sample of meter.samples) { const value = (sample - 128) / 128; sum += value * value; }
      const rms = Math.sqrt(sum / meter.samples.length);
      if (rms > 0.035) { meter.loudFrames++; meter.quietFrames = 0; }
      else { meter.quietFrames++; meter.loudFrames = 0; }
      if (!meter.speaking && meter.loudFrames >= 2) this.setSpeaking(peerId, meter, true);
      if (meter.speaking && meter.quietFrames >= 7) this.setSpeaking(peerId, meter, false);
    }
    if (!this.meters.size) { clearInterval(this.meterTimer); this.meterTimer = null; }
  }

  setSpeaking(peerId, meter, speaking) {
    meter.speaking = speaking;
    this.dispatchEvent(new CustomEvent('speaking', { detail: { peerId, speaking } }));
  }

  attachRemoteAudio(peerId, stream) {
    const old = this.remoteAudio.get(peerId);
    if (old?.stream === stream) return;
    if (old) this.removeRemoteAudio(peerId);
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.srcObject = stream;
    audio.dataset.classroomPeer = peerId;
    audio.style.display = 'none';
    document.body.append(audio);
    this.remoteAudio.set(peerId, { audio, stream });
    audio.play().catch(() => this.dispatchEvent(new CustomEvent('audio_error', { detail: { message: 'Ketuk layar agar audio kelas dapat diputar.' } })));
    this.startMeter(peerId, stream);
  }

  stopMeter(peerId) {
    const meter = this.meters.get(peerId);
    if (!meter) return;
    meter.source.disconnect(); meter.analyser.disconnect(); meter.silentGain.disconnect();
    if (meter.speaking) this.dispatchEvent(new CustomEvent('speaking', { detail: { peerId, speaking: false } }));
    this.meters.delete(peerId);
  }

  removeRemoteAudio(peerId) {
    const remote = this.remoteAudio.get(peerId);
    if (remote) { remote.audio.pause(); remote.audio.srcObject = null; remote.audio.remove(); this.remoteAudio.delete(peerId); }
    this.stopMeter(peerId);
  }

  removePeer(peerId) {
    if (!peerId) return;
    const entry = this.connections.get(peerId);
    if (entry) { entry.pc.close(); this.connections.delete(peerId); }
    this.removeRemoteAudio(peerId);
    this.peers.delete(peerId);
  }

  clearConnections() {
    for (const peerId of [...this.connections.keys()]) this.removePeer(peerId);
  }

  async leaveRoom() {
    await this.disableMicrophone();
    this.clearConnections();
    this.role = null; this.peerId = null; this.peers.clear();
  }
}
