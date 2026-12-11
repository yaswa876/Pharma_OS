import api, { getWebSocketUrl } from './api';

class SyncService {
  constructor() {
    this.ws = null;
    this.token = null;
    this.listeners = new Set();
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.shouldReconnect = false;
    this.lastEventId = 0;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event, payload) {
    if (payload && typeof payload.event_id === 'number' && payload.event_id > this.lastEventId) {
      this.lastEventId = payload.event_id;
    }
    this.listeners.forEach((fn) => {
      try {
        fn(event, payload);
      } catch (_) {}
    });
  }

  async getEvents(sinceId = 0, limit = 50) {
    const response = await api.get('/sync/events', { params: { since_id: sinceId, limit } });
    return response.data;
  }

  async publishEvent(eventType, payload = {}) {
    const response = await api.post('/sync/events', { event_type: eventType, payload });
    return response.data;
  }

  async getDatabaseStatus() {
    const response = await api.get('/sync/status');
    return response.data;
  }

  connect(token) {
    if (!token) return;
    this.token = token;
    this.shouldReconnect = true;
    this._openSocket();
  }

  _startHeartbeat() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) {
        try {
          this.ws.send('ping');
        } catch (_) {}
      }
    }, 30000);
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

      ws.onopen = () => {
        this._startHeartbeat();
      };

      ws.onmessage = (e) => {
        if (e.data === 'pong') return;
        try {
          const msg = JSON.parse(e.data);
          if (msg && msg.event) {
            this.emit(msg.event, msg.payload || {});
          }
        } catch (_) {}
      };

      ws.onclose = (e) => {
        this.ws = null;
        clearInterval(this.heartbeatTimer);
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
    clearInterval(this.heartbeatTimer);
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
