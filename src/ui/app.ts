import { el } from './dom';
import { renderLanding } from './landing';
import { getSignalWsUrl, SignalClient, type SignalEvent } from '../lib/signal';
import type { SignalRelay } from '../lib/signal';
import { getLocalStream, setEnabled, stopStream, type MediaQuality } from '../lib/media';
import { RtcSession, type RtcRole } from '../lib/webrtc';
import { renderCall } from './call';

type AppState = {
  view: 'landing' | 'call';
  status?: string;
  error?: string;
};

class App {
  private state: AppState = {
    view: 'landing'
  };

  private signal?: SignalClient;
  private rtc?: RtcSession;
  private local?: MediaStream;
  private remote?: MediaStream;
  private role?: RtcRole;

  private micOn = true;
  private camOn = true;
  private quality: MediaQuality = 'auto';

  constructor(private root: HTMLElement) {
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.render(), 100);
    });

    let resizeTimeout: number;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = window.setTimeout(() => this.render(), 200);
    });
  }

  render() {
    this.root.innerHTML = '';

    const view =
      this.state.view === 'call'
        ? renderCall({
            status: this.state.status,
            error: this.state.error,
            localStream: this.local,
            remoteStream: this.remote,
            micOn: this.micOn,
            camOn: this.camOn,
            onToggleMic: () => this.toggle('audio'),
            onToggleCam: () => this.toggle('video'),
            onSkip: () => this.skip(),
            onLeave: () => this.leave()
          })
        : renderLanding({
            state: this.state,
            onPrimary: () => {
              void this.start();
            }
          });

    this.root.appendChild(el('div', { class: 'shell' }, view));
  }

  private async start() {
    this.state.error = undefined;
    this.state.status = 'Preparing camera and microphone...';
    this.state.view = 'call';
    this.render();

    if (!this.local) {
      try {
        this.local = await getLocalStream({ quality: this.quality, audio: true, video: true });
        this.micOn = true;
        this.camOn = true;
      } catch (e) {
        this.state.error = e instanceof Error ? e.message : 'Camera/mic permission denied';
        this.state.status = undefined;
        this.state.view = 'landing';
        this.render();
        return;
      }
    }

    this.connectSignal();
  }

  private connectSignal() {
    this.signal?.close();
    const signal = new SignalClient(getSignalWsUrl());
    this.signal = signal;

    signal.onEvent = (evt: SignalEvent) => {
      if (evt.t === 'hello') {
        this.role = evt.role;
        if (evt.peers >= 2) {
          this.state.status = 'Matched. Negotiating...';
          this.ensureRtc();
          this.rtc?.setPeerPresent(true);
          void this.rtc?.maybeStart();
        } else {
          this.resetPeerSession();
          this.state.status = 'Finding someone...';
        }
        this.render();
        return;
      }

      if (evt.t === 'waiting') {
        this.resetPeerSession();
        this.state.status = 'Finding someone...';
        this.render();
        return;
      }

      if (evt.t === 'peer-joined') {
        this.state.status = 'Matched. Negotiating...';
        this.ensureRtc();
        this.rtc?.setPeerPresent(true);
        void this.rtc?.maybeStart();
        this.render();
        return;
      }

      if (evt.t === 'peer-left') {
        this.state.status = 'Stranger left. Finding next...';
        this.resetPeerSession();
        this.render();
        return;
      }

      if (evt.t === 'disconnected') {
        this.state.status = undefined;
        this.state.error = 'Disconnected from signaling server.';
        this.resetPeerSession();
        this.render();
        return;
      }

      if (evt.t === 'relay') {
        const payload = evt.payload as SignalRelay;
        if (payload && typeof payload === 'object' && 't' in payload) {
          this.ensureRtc();
          void this.rtc?.handle(payload as SignalRelay);
        }
      }
    };

    void this.openSignal(signal);
  }

  private async openSignal(signal: SignalClient) {
    try {
      await signal.connect();
      this.state.status = 'Finding someone...';
      this.render();
    } catch (e) {
      this.state.error = e instanceof Error ? e.message : 'Failed to connect';
      this.state.status = undefined;
      this.render();
    }
  }

  private ensureRtc() {
    if (this.rtc || !this.local || !this.signal || !this.role) return;
    const rtc = new RtcSession(
      this.role,
      this.local,
      (msg) => this.signal?.send(msg),
      {
        onRemoteStream: (s) => {
          this.remote = s;
          this.render();
        },
        onStatus: (s) => {
          this.state.status = s;
          this.render();
        },
        onError: (e) => {
          this.state.error = e;
          this.render();
        }
      }
    );
    this.rtc = rtc;
  }

  private resetPeerSession() {
    this.rtc?.close();
    this.rtc = undefined;
    stopStream(this.remote);
    this.remote = undefined;
    this.role = undefined;
  }

  private toggle(kind: 'audio' | 'video') {
    if (!this.local) return;
    if (kind === 'audio') this.micOn = !this.micOn;
    else this.camOn = !this.camOn;
    setEnabled(this.local, kind, kind === 'audio' ? this.micOn : this.camOn);
    this.render();
  }

  private skip() {
    if (!this.signal) return;
    this.state.error = undefined;
    this.state.status = 'Skipping...';
    this.resetPeerSession();
    this.signal.sendSkip();
    this.render();
  }

  private leave() {
    if (this.signal) this.signal.onEvent = undefined;
    this.signal?.close();
    this.signal = undefined;
    this.resetPeerSession();
    stopStream(this.local);
    this.local = undefined;
    this.micOn = true;
    this.camOn = true;
    this.state.status = undefined;
    this.state.error = undefined;
    this.state.view = 'landing';
    this.render();
  }
}

export function mountApp(root: HTMLElement | null) {
  if (!root) throw new Error('Missing #app');
  new App(root).render();
}
