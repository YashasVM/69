import { el } from './dom';

export function renderCall(opts: {
  status?: string;
  error?: string;
  localStream?: MediaStream;
  remoteStream?: MediaStream;
  micOn: boolean;
  camOn: boolean;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onSkip: () => void;
  onLeave: () => void;
}) {
  const top = el(
    'div',
    { class: 'callTop' },
    el('div', { class: 'roomPill' },
      el('div', { class: 'roomLabel', text: 'APP' }),
      el('div', { class: 'roomCode', text: '69 RANDOM' })
    ),
    el('div', { class: 'callHint', text: opts.status || 'Ready.' })
  );

  const remoteVideo = el('video', { class: 'vid vid--remote', autoplay: true, playsinline: true });
  const localVideo = el('video', { class: 'vid vid--local', autoplay: true, muted: true, playsinline: true });

  // Streams are assigned after node creation.
  if (opts.remoteStream) {
    const v = remoteVideo as HTMLVideoElement;
    v.srcObject = opts.remoteStream;
    void v.play().catch(() => {});
  }
  if (opts.localStream) {
    const v = localVideo as HTMLVideoElement;
    v.srcObject = opts.localStream;
    void v.play().catch(() => {});
  }

  const stage = el(
    'div',
    { class: 'stage' },
    remoteVideo,
    el('div', { class: 'localWrap' }, localVideo)
  );

  const controls = el(
    'div',
    { class: 'controls' },
    el('button', {
      class: `ctl ${opts.micOn ? '' : 'ctl--off'}`,
      type: 'button',
      text: opts.micOn ? 'Mic' : 'Mic off',
      onclick: () => opts.onToggleMic()
    }),
    el('button', {
      class: `ctl ${opts.camOn ? '' : 'ctl--off'}`,
      type: 'button',
      text: opts.camOn ? 'Cam' : 'Cam off',
      onclick: () => opts.onToggleCam()
    }),
    el('button', {
      class: 'ctl',
      type: 'button',
      text: 'Skip',
      onclick: () => opts.onSkip()
    }),
    el('button', {
      class: 'ctl ctl--danger',
      type: 'button',
      text: 'Leave',
      onclick: () => opts.onLeave()
    })
  );

  const error = opts.error
    ? el('div', { class: 'error callError' }, el('div', { class: 'errorText', text: opts.error }))
    : null;

  return el('div', { class: 'callWrap' }, top, stage, controls, error);
}
