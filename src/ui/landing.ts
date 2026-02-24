import { el } from './dom';

type LandingState = {
  status?: string;
  error?: string;
};

type LandingHandlers = {
  onPrimary: () => void;
};

export function renderLanding(opts: { state: LandingState } & LandingHandlers) {
  const { state } = opts;

  const brand = el(
    'div',
    { class: 'brand' },
    el('div', { class: 'logo', text: '69.' }),
    el('div', { class: 'tag', text: 'Random P2P video chat. No login. No storage.' })
  );

  const primary = el('button', {
    class: 'btn btn--primary',
    type: 'button',
    text: 'Start random chat',
    onclick: () => opts.onPrimary()
  });

  const note = el(
    'div',
    { class: 'note' },
    el('div', { class: 'noteCaps', text: 'TIP' }),
    el('div', { class: 'noteText', text: 'Use Skip anytime to jump to a new random person.' })
  );

  const status = state.status
    ? el('div', { class: 'status' }, el('div', { class: 'statusText', text: state.status }))
    : null;

  const error = state.error
    ? el('div', { class: 'error' }, el('div', { class: 'errorText', text: state.error }))
    : null;

  const card = el('div', { class: 'card', 'data-view': 'landing' },
    el('div', { class: 'slot' },
      el('div', { class: 'actions' }, primary),
      note,
      status,
      error
    )
  );

  const footer = el(
    'div',
    { class: 'footer' },
    el('div', { class: 'footerCaps', text: 'END-TO-END  /  FAST P2P  /  NO STORAGE' }),
    el(
      'div',
      { class: 'credit' },
      'Made by ',
      el('a', {
        href: 'https://github.com/YashasVM',
        target: '_blank',
        rel: 'noreferrer',
        class: 'creditLink',
        text: '@Yashas.VM'
      })
    )
  );

  const wrap = el('div', { class: 'wrap' }, brand, card, footer);
  wrap.style.animation = 'rise 420ms ease-out both';
  return wrap;
}
