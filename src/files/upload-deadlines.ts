import 'server-only';
import type { IncomingMessage } from 'node:http';

// Node has a single requestTimeout per server. Keep the short body deadline
// until a specific request has passed CSRF, admission, session, reservation
// and size checks. Neither a route nor an untrusted header buys more time.
const extensions = new WeakMap<Request, () => void>();
export const uploadBodyMs = 120000;
export function watchRequestBody(input: IncomingMessage, ordinaryMs: number) {
  const expire = () => {
    if (!input.complete && !input.destroyed) input.destroy();
  };
  let timer = setTimeout(expire, ordinaryMs).unref();
  const stop = () => {
    clearTimeout(timer);
    input.off('end', stop);
    input.off('close', stop);
  };
  input.once('end', stop);
  input.once('close', stop);
  return (request: Request) => {
    extensions.set(request, () => {
      if (input.complete || input.destroyed) return;
      clearTimeout(timer);
      timer = setTimeout(expire, uploadBodyMs).unref();
    });
  };
}
export function allowFileBody(request: Request) {
  extensions.get(request)?.();
  extensions.delete(request);
}
