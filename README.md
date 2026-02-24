# 69

A free, no-login, random 1:1 P2P video chat app.

- Random stranger matching (Omegle-style flow)
- Skip button to jump to another person
- P2P media via WebRTC
- Designed to host the frontend on Cloudflare Pages
- Signaling + matchmaking via a Cloudflare Worker Durable Object

## Local dev

1. Install deps:

```bash
npm install
```

2. Run the signaling worker (WebSocket matchmaking + signaling):

```bash
npm run dev:signal
```

3. In another terminal, run the web app:

```bash
npm run dev
```

4. Set `.env` (optional):

```bash
cp .env.example .env
```

Set `VITE_SIGNAL_BASE=ws://127.0.0.1:8787` for local signaling.

## Deploy (Cloudflare)

1. Deploy signaling worker:

```bash
npm run deploy:signal
```

2. Deploy Pages:

- Build: `npm run build`
- Output dir: `dist`
- Environment variable: `VITE_SIGNAL_BASE` set to `wss://<your-worker>.workers.dev`

Or CLI:

```bash
npm run build
npm run deploy:pages
```

## Notes

- STUN-only by default. Some restrictive networks may require TURN (not included).
- Durable Objects and TURN can have billing implications depending on your Cloudflare plan.
