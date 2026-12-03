import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApiExpressApp } from '../server/index.ts';

let appPromise: ReturnType<typeof buildApiExpressApp> | null = null;

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  if (!appPromise) {
    appPromise = buildApiExpressApp();
  }
  const app = await appPromise;
  return app(req, res);
}
