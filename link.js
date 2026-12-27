'use strict';

// All game data travels over an ordered RTCDataChannel or between tabs.
// PeerServer is the rendezvous point for the WebRTC handshake only.
class RoomLink {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.links = new Map();
    this.closed = false;
    this.onHide = () => this.close();
  }

  static random(length) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(length)), (x) => letters[x % 32]).join('');
  }

  host() {
    this.start(RoomLink.random(6), true);
    this.callbacks.onOpen(this.code);
    this.online();
    return this.code;
  }

  join(code) {
    code = String(code).trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return this.fail('방 코드 6자리를 확인해 줘.');
    this.start(code, false);
    this.callbacks.onStatus?.('방 찾는 중');
    // Give an existing tab priority. A probe alone never consumes a player slot.
    this.local('host', 'probe');
    this.waitLocal = setTimeout(() => this.online(), this.channel ? 350 : 0);
    this.deadline = setTimeout(() => {
      this.fail('방에 연결할 수 없어. 코드와 네트워크를 확인해 줘.');
    }, 15000);
  }

  start(code, hosting) {
    this.code = code;
    this.hosting = hosting;
    this.id = hosting ? 'host' : 'g-' + RoomLink.random(16);
    this.address = 'island-ops-v1-' + code;
    window.addEventListener('pagehide', this.onHide);
    try {
      this.channel = new BroadcastChannel(this.address);
    } catch {
      // Some embedded browsers allow WebRTC but disable BroadcastChannel.
      return;
    }
    this.channel.onmessage = ({ data }) => {
      if (this.closed || data?.to !== this.id) return;
      const { from, action, body } = data;
      if (hosting ? !/^g-[A-Z0-9]{16}$/.test(from) : from !== 'host') return;
      if (hosting && action === 'probe') return this.local(from, 'offer');
      if (!hosting && action === 'offer' && !this.links.size) {
        this.stopPeer();
        this.local(from, 'accept');
        this.connected(from, null);
        return;
      }
      if (hosting && action === 'accept' && !this.links.has(from)) {
        this.connected(from, null);
        return;
      }
      const entry = this.links.get(from);
      if (!entry || entry.conn) return;
      entry.last = Date.now();
      if (action === 'leave') this.lost(from);
      if (action === 'message') this.callbacks.onData(from, body);
    };
    // pagehide covers regular exits, a lease clears abandoned tabs after crashes.
    this.heartbeat = setInterval(() => {
      for (const [id, entry] of this.links) {
        if (entry.conn) continue;
        if (Date.now() - entry.last > 20000) this.lost(id);
        else this.local(id, 'heartbeat');
      }
    }, 3000);
  }

  local(to, action, body) {
    this.channel?.postMessage({ from: this.id, to, action, body });
  }

  online() {
    if (this.closed || (!this.hosting && this.links.size)) return;
    this.callbacks.onStatus?.('온라인 연결 중');
    let peer;
    try {
      peer = new Peer(this.hosting ? this.address : this.id, window.ISLAND_PEER_OPTIONS || {});
    } catch {
      this.offline();
      return;
    }
    this.peer = peer;
    peer.on('open', () => {
      if (peer !== this.peer) return;
      clearTimeout(this.waitOnline);
      if (this.hosting) {
        this.callbacks.onStatus?.('온라인');
      } else {
        const conn = peer.connect(this.address, { reliable: true, serialization: 'raw' });
        if (conn) this.bind(conn);
        else this.offline();
      }
    });
    peer.on('connection', (conn) => {
      if (peer !== this.peer || !this.hosting || conn.serialization !== 'raw') return conn.close();
      this.bind(conn);
    });
    peer.on('error', ({ type }) => {
      if (peer !== this.peer) return;
      if (type === 'unavailable-id') return this.fail('방 코드가 중복됐어. 다시 시도해 줘.');
      if (!this.hosting && !this.links.size) {
        if (type === 'peer-unavailable') return this.fail('방을 찾을 수 없어. 코드를 확인해 줘.');
        this.offline();
      }
    });
    // A signaling outage needn't stop existing peer-to-peer matches.
    peer.on('disconnected', () => {
      if (peer !== this.peer || !this.hosting) return;
      this.offline();
      this.retry = setTimeout(() => {
        if (this.peer !== peer || !peer.disconnected) return;
        if (peer.destroyed) this.online();
        else peer.reconnect();
      }, 6000);
    });
    if (this.hosting)
      this.waitOnline = setTimeout(() => {
        if (peer === this.peer && !peer.open) this.offline();
      }, 8000);
  }

  offline() {
    if (!this.hosting || !this.channel) this.fail('온라인 연결에 실패했어. 네트워크를 확인해 줘.');
    else this.callbacks.onStatus?.('이 브라우저에서만 초대 가능');
  }

  bind(conn) {
    const id = this.hosting ? conn.peer : 'host';
    if (this.hosting && !/^g-[A-Z0-9]{16}$/.test(id)) return conn.close();
    conn.on('open', () => {
      if (this.closed || this.links.has(id)) return conn.close();
      this.connected(id, conn);
    });
    conn.on('data', (raw) => {
      if (this.links.get(id)?.conn !== conn) return;
      if (typeof raw !== 'string' || raw.length > 64000) return this.drop(id);
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return this.drop(id);
      }
      this.callbacks.onData(id, body);
    });
    const closed = () => {
      if (this.links.get(id)?.conn === conn) this.lost(id);
    };
    conn.on('close', closed);
    conn.on('error', closed);
  }

  connected(id, conn) {
    this.links.set(id, { conn, last: Date.now() });
    if (this.hosting) this.callbacks.onJoin(id);
    else {
      clearTimeout(this.deadline);
      clearTimeout(this.waitLocal);
      this.callbacks.onStatus?.(conn ? '온라인' : '같은 브라우저 연결');
      this.callbacks.onOpen(this.code);
    }
  }

  send(id, msg) {
    const entry = this.links.get(id);
    if (!entry) return;
    if (!entry.conn) this.local(id, 'message', msg);
    else if (entry.conn.open) entry.conn.send(JSON.stringify(msg));
  }

  drop(id) {
    const entry = this.links.get(id);
    if (!entry) return;
    this.lost(id);
    if (entry.conn) setTimeout(() => entry.conn.close(), 150);
    else if (!this.closed) this.local(id, 'leave');
  }

  lost(id) {
    if (!this.links.delete(id)) return;
    if (this.hosting) this.callbacks.onLeave(id);
    else this.fail('방장과 연결이 끊겼어.');
  }

  fail(message) {
    if (this.closed) return;
    this.close();
    this.callbacks.onError(message);
  }

  stopPeer() {
    const peer = this.peer;
    this.peer = null;
    peer?.destroy();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('pagehide', this.onHide);
    clearInterval(this.heartbeat);
    for (const timer of [this.retry, this.waitOnline, this.deadline, this.waitLocal])
      clearTimeout(timer);
    for (const [id, entry] of this.links) if (!entry.conn) this.local(id, 'leave');
    this.links.clear();
    this.channel?.close();
    this.stopPeer();
  }
}
