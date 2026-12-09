import { parseOrderEvent } from '@/lib/events';
import { createSubscriber, KEYS } from '@/lib/redis';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const HEARTBEAT_MS = 20_000;

/**
 * Server-Sent Events fed by Redis pub/sub. Without `orderId` the client gets
 * every order change (kitchen display), with it only that order (guest page).
 */
export async function GET(req: Request) {
  const orderId = new URL(req.url).searchParams.get('orderId');
  const subscriber = createSubscriber();
  const encoder = new TextEncoder();
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        subscriber.disconnect();
        try {
          controller.close();
        } catch {
          // already closed by the runtime
        }
      };

      subscriber.on('message', (_channel: string, raw: string) => {
        const event = parseOrderEvent(raw);
        if (!event || (orderId && event.order.id !== orderId)) return;
        send(`event: order\ndata: ${raw}\n\n`);
      });

      req.signal.addEventListener('abort', close);

      try {
        await subscriber.subscribe(KEYS.ordersChannel);
      } catch (err) {
        console.error('order stream subscribe failed', err);
        close();
        return;
      }

      send('retry: 3000\n\n');
      send(': connected\n\n');
      heartbeat = setInterval(() => send(': ping\n\n'), HEARTBEAT_MS);
    },
    cancel() {
      closed = true;
      clearInterval(heartbeat);
      subscriber.disconnect();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
