/// <reference types="@cloudflare/workers-types" />

import { Room } from './room';

export { Room };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === '/health') {
      return new Response('ok', {
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'access-control-allow-origin': '*'
        }
      });
    }

    // Random matchmaking WebSocket endpoint.
    if (url.pathname === '/ws' || url.pathname === '/ws/random') {
      const id = env.ROOM.idFromName('RANDOM_POOL');
      const stub = env.ROOM.get(id);
      return stub.fetch(req);
    }

    return new Response('Not found', { status: 404 });
  }
} satisfies ExportedHandler<Env>;

interface Env {
  ROOM: DurableObjectNamespace;
}
