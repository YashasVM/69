/// <reference types="@cloudflare/workers-types" />

type Role = 'a' | 'b';

type WireMsg =
  | { t: 'hello'; v: 1; role: Role; peers: number }
  | { t: 'waiting' }
  | { t: 'peer-joined' }
  | { t: 'peer-left' }
  | { t: 'relay'; payload: unknown };

export class Room implements DurableObject {
  private sessions = new Set<WebSocket>();
  private waiting: WebSocket[] = [];
  private peers = new Map<WebSocket, WebSocket>();

  constructor(private state: DurableObjectState) {
    // In-memory matchmaker and relay.
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') {
      return new Response('Upgrade required', { status: 426 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    server.accept();
    this.sessions.add(server);
    this.enqueue(server);

    server.addEventListener('message', (evt) => {
      let msg: unknown;
      try {
        msg = JSON.parse(String(evt.data));
      } catch {
        return;
      }

      if (msg && typeof msg === 'object' && (msg as { t?: string }).t === 'skip') {
        this.skip(server);
        return;
      }

      const peer = this.peers.get(server);
      if (!peer) return;
      this.send(peer, { t: 'relay', payload: msg });
    });

    const onClose = () => {
      this.disconnect(server);
    };

    server.addEventListener('close', onClose);
    server.addEventListener('error', onClose);

    return new Response(null, { status: 101, webSocket: client });
  }

  private enqueue(ws: WebSocket) {
    if (!this.sessions.has(ws)) return;
    if (this.peers.has(ws)) return;
    if (this.waiting.includes(ws)) return;

    this.waiting.push(ws);
    this.send(ws, { t: 'hello', v: 1, role: 'a', peers: 1 });
    this.send(ws, { t: 'waiting' });
    this.matchWaiting();
  }

  private matchWaiting() {
    while (true) {
      const a = this.nextWaiting();
      const b = this.nextWaiting();

      if (!a || !b) {
        if (a) this.waiting.unshift(a);
        return;
      }

      this.peers.set(a, b);
      this.peers.set(b, a);

      this.send(a, { t: 'hello', v: 1, role: 'a', peers: 2 });
      this.send(b, { t: 'hello', v: 1, role: 'b', peers: 2 });
      this.send(a, { t: 'peer-joined' });
      this.send(b, { t: 'peer-joined' });
    }
  }

  private nextWaiting(): WebSocket | undefined {
    while (this.waiting.length > 0) {
      const ws = this.waiting.shift();
      if (!ws) return undefined;
      if (!this.sessions.has(ws)) continue;
      if (this.peers.has(ws)) continue;
      return ws;
    }

    return undefined;
  }

  private skip(ws: WebSocket) {
    if (!this.sessions.has(ws)) return;

    const peer = this.peers.get(ws);
    if (peer) {
      this.peers.delete(ws);
      this.peers.delete(peer);

      if (this.sessions.has(peer)) {
        this.send(peer, { t: 'peer-left' });
        this.enqueue(peer);
      }
    }

    this.removeFromWaiting(ws);
    this.enqueue(ws);
  }

  private disconnect(ws: WebSocket) {
    if (!this.sessions.delete(ws)) return;

    this.removeFromWaiting(ws);

    const peer = this.peers.get(ws);
    if (peer) {
      this.peers.delete(ws);
      this.peers.delete(peer);

      if (this.sessions.has(peer)) {
        this.send(peer, { t: 'peer-left' });
        this.enqueue(peer);
      }
    }
  }

  private removeFromWaiting(ws: WebSocket) {
    this.waiting = this.waiting.filter((entry) => entry !== ws);
  }

  private send(ws: WebSocket, msg: WireMsg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // best-effort
    }
  }
}
