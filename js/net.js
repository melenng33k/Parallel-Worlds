'use strict';
/* Parallel Worlds — réseau P2P (PeerJS : signalisation cloud publique, flux de jeu en WebRTC direct)
   Salon jusqu'à 4 joueurs en topologie étoile : l'hôte (slot 0) relaie les messages
   entre invités (slots 1..3). Chaque invité reçoit un numéro de slot via « welcome ». */

class Net {
  constructor(maxPeers) {
    this.maxPeers = Math.max(2, maxPeers || 4);
    this.peer = null;
    this.conns = [];          // côté hôte : [{ id, conn }] — id = slot (1..3)
    this.conn = null;         // côté invité : connexion vers l'hôte
    this.role = null;         // 'host' | 'guest'
    this.code = null;
    this.myId = 0;            // slot local (0 = hôte)
    this.onStatus = null;
    this.onMessage = null;    // (msg, fromId)
    this._retries = 0;
    this._nextId = 1;
  }

  _status(kind, data) { if (this.onStatus) this.onStatus(kind, data); }

  _genCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }

  host() {
    if (typeof Peer === 'undefined') { this._status('error', 'librairie réseau indisponible'); return; }
    this.role = 'host';
    this.myId = 0;
    this.code = this._genCode();
    this._openHost();
  }

  _openHost() {
    this.peer = new Peer('pw-' + this.code, { debug: 0 });
    this.peer.on('open', () => this._status('waiting', this.code));
    this.peer.on('connection', (c) => {
      if (this.conns.length >= this.maxPeers - 1) { try { c.close(); } catch (e) {} return; }
      this._bindHost(c);
    });
    this.peer.on('error', (err) => {
      const type = (err && err.type) || 'inconnue';
      if (type === 'unavailable-id' && this._retries < 4) {
        this._retries++;
        this.code = this._genCode();
        try { this.peer.destroy(); } catch (e) {}
        this._openHost();
      } else {
        this._status('error', type);
      }
    });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
  }

  _bindHost(c) {
    const id = this._nextId++;
    c.on('open', () => {
      this.conns.push({ id: id, conn: c });
      try { c.send({ t: 'welcome', id: id }); } catch (e) {}
      this._status('joined', { id: id, count: this.conns.length + 1 });
    });
    c.on('data', (d) => this._hostData(id, d));
    c.on('close', () => { this._drop(id); this._status('lost'); });
    c.on('error', () => { this._drop(id); this._status('lost'); });
  }

  // message reçu d'un invité : routage (« route ») ou message direct
  _hostData(fromId, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'route') {
      const m = d.m;
      if (!m || typeof m !== 'object') return;
      m.from = fromId;
      if (d.to === -1 || d.to === undefined) {
        // destinataire : l'hôte lui-même ET diffusion aux autres invités
        if (this.onMessage) this.onMessage(m, fromId);
        this._relay(m, fromId);
      } else if ((d.to | 0) === this.myId) {
        // privé adressé à l'hôte lui-même (slot 0) : livraison locale
        if (this.onMessage) this.onMessage(m, fromId);
      } else {
        this._sendConn(d.to | 0, m);   // privé : routé vers un seul invité
      }
      return;
    }
    if (d.t === 'welcome') return;
    if (this.onMessage) { d.from = fromId; this.onMessage(d, fromId); }
  }

  _relay(m, exceptId) {
    for (const c of this.conns) {
      if (c.id === exceptId) continue;
      try { c.conn.send(m); } catch (e) {}
    }
  }

  _sendConn(id, m) {
    const c = this.conns.find((x) => x.id === id);
    if (c) { try { c.conn.send(m); } catch (e) {} }
  }

  _drop(id) { this.conns = this.conns.filter((x) => x.id !== id); }

  join(code) {
    if (typeof Peer === 'undefined') { this._status('error', 'librairie réseau indisponible'); return; }
    this.role = 'guest';
    this.code = code;
    this.myId = 0;   // provisoire : le vrai slot arrive avec « welcome »
    this.peer = new Peer({ debug: 0 });
    this.peer.on('open', () => {
      const c = this.peer.connect('pw-' + code, { reliable: true });
      this._bindGuest(c);
      setTimeout(() => {
        if (!(this.conn && this.conn.open)) this._status('error', 'code introuvable ou hôte absent');
      }, 9000);
    });
    this.peer.on('error', (err) => {
      const type = (err && err.type) || 'inconnue';
      if (type === 'peer-unavailable') this._status('error', 'code introuvable — vérifie le code');
      else this._status('error', type);
    });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
  }

  _bindGuest(c) {
    this.conn = c;
    c.on('open', () => { /* on attend le « welcome » qui attribue le slot */ });
    c.on('data', (d) => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'welcome') { this.myId = d.id | 0; this._status('connected', this.code); return; }
      if (this.onMessage) this.onMessage(d, d.from === undefined ? 0 : d.from);
    });
    c.on('close', () => this._status('lost'));
    c.on('error', () => this._status('lost'));
  }

  connected() {
    if (this.role === 'host') return this.conns.length > 0;
    return !!(this.conn && this.conn.open);
  }

  count() { return this.role === 'host' ? this.conns.length + 1 : 1; }

  // diffusion : hôte → tous les invités ; invité → hôte (qui relaie à tous)
  send(obj) {
    if (this.role === 'host') { this._relay(obj, -1); return; }
    if (this.conn && this.conn.open) { try { this.conn.send({ t: 'route', to: -1, m: obj }); } catch (e) {} }
  }

  // envoi privé vers un slot précis (via l'hôte pour les invités)
  sendTo(id, obj) {
    id = id | 0;
    if (id === this.myId) return;
    if (this.role === 'host') { this._sendConn(id, obj); return; }
    if (this.conn && this.conn.open) { try { this.conn.send({ t: 'route', to: id, m: obj }); } catch (e) {} }
  }

  destroy() {
    try { for (const c of this.conns) c.conn.close(); } catch (e) {}
    try { if (this.conn) this.conn.close(); } catch (e) {}
    try { if (this.peer) this.peer.destroy(); } catch (e) {}
    this.conns = [];
    this.conn = null;
    this.peer = null;
  }
}
