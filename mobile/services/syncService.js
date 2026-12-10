import { getWebSocketUrl } from './api';

class SyncService {
  constructor() {
    this.ws = null;
    this.token = null;
    this.listeners = new Set();
    this.reconnectTimer = null;
    this.shouldReconnect = false;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event, payload) {
    this.listeners.forEach((fn) => {
      try {
        fn(event, payload);
      } catch (_) {}
    });
  }

  connect(token) {
    if (!token) return;
    this.token = token;
    this.shouldReconnect = true;
    this._openSocket();
  }

  _openSocket() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }
    if (!this.token || typeof WebSocket === 'undefined') return;

    try {
      const ws = new WebSocket(getWebSocketUrl(this.token));
      this.ws = ws;

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg && msg.event) {
            this.emit(msg.event, msg.payload || {});
          }
        } catch (_) {}
      };

      ws.onclose = (e) => {
        this.ws = null;
        if (e?.code === 4001) {
          this.shouldReconnect = false;
          this.emit('session_revoked', { reason: 'Session expired or revoked' });
          return;
        }
        if (this.shouldReconnect) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this._openSocket(), 5000);
        }
      };

      ws.onerror = () => {};
    } catch (_) {}
  }

  disconnect() {
    this.shouldReconnect = false;
    this.token = null;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }
  }
}

export const syncService = new SyncService();
export default syncService;

