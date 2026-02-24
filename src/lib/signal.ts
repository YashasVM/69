export type SignalEvent =
  | { t: 'hello'; v: number; role: 'a' | 'b'; peers: number }
  | { t: 'waiting' }
  | { t: 'peer-joined' }
  | { t: 'peer-left' }
  | { t: 'disconnected' }
  | { t: 'relay'; payload: unknown };

export type SignalRelay =
  | { t: 'offer'; sdp: RTCSessionDescriptionInit }
  | { t: 'answer'; sdp: RTCSessionDescriptionInit }
  | { t: 'ice'; candidate: RTCIceCandidateInit }
  | { t: 'chat'; text: string; ts: number };

function toWsBase(base: string): string {
  const b = base.trim().replace(/\/$/, '');
  if (b.startsWith('ws://') || b.startsWith('wss://')) return b;
  if (b.startsWith('http://')) return 'ws://' + b.slice('http://'.length);
  if (b.startsWith('https://')) return 'wss://' + b.slice('https://'.length);
  return b;
}

export function getSignalWsUrl(): string {
  const raw = (import.meta as any).env?.VITE_SIGNAL_BASE as string | undefined;
  const base = raw ? toWsBase(raw) : '';

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const fallbackBase = `${proto}//${location.host}`;

  return `${base || fallbackBase}/ws`;
}

export class SignalClient {
  private ws?: WebSocket;
  private closing = false;

  onEvent?: (evt: SignalEvent) => void;

  constructor(private url: string) {}

  async connect(): Promise<void> {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.closing = false;

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(this.url);
      this.ws = ws;

      const onOpen = () => resolve();
      const onErr = () => reject(new Error('WebSocket failed to connect'));
      const onMsg = (e: MessageEvent) => {
        try {
          const evt = JSON.parse(String(e.data)) as SignalEvent;
          this.onEvent?.(evt);
        } catch {
          // ignore
        }
      };

      ws.addEventListener('open', onOpen, { once: true });
      ws.addEventListener('error', onErr, { once: true });
      ws.addEventListener('message', onMsg);
      ws.addEventListener('close', () => {
        this.ws = undefined;
        if (!this.closing) this.onEvent?.({ t: 'disconnected' });
      });
    });
  }

  send(payload: unknown) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }

  sendSkip() {
    this.send({ t: 'skip' });
  }

  close() {
    this.closing = true;
    try {
      this.ws?.close(1000, 'bye');
    } catch {
      // ignore
    }
    this.ws = undefined;
  }
}
