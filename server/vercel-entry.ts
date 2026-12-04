import type { IncomingMessage, ServerResponse } from 'node:http';

// Prevent standalone HTTP server startup when bundled or imported in serverless runtimes
process.env.VCCLOSET_SERVERLESS = '1';

import { buildApiExpressApp } from './index';

let appPromise: ReturnType<typeof buildApiExpressApp> | null = null;

function normalizeVercelRequestUrl(req: IncomingMessage): void {
  const rawUrl = req.url || '/';
  try {
    if (rawUrl.startsWith('/api/index')) {
      const parsed = new URL(rawUrl, 'http://localhost');
      const subPath = parsed.searchParams.get('__vcpath') || '';
      parsed.searchParams.delete('__vcpath');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${subPath.replace(/^\/+/, '')}${qs ? `?${qs}` : ''}`;
      return;
    }

    if (!rawUrl.startsWith('/api')) {
      req.url = `/api${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    }

    if (req.url && req.url.includes('__vcpath=')) {
      const parsed = new URL(req.url, 'http://localhost');
      parsed.searchParams.delete('__vcpath');
      const qs = parsed.searchParams.toString();
      req.url = `${parsed.pathname}${qs ? `?${qs}` : ''}`;
    }
  } catch {
    // Keep original req.url on malformed URI edge cases
  }
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  try {
    normalizeVercelRequestUrl(req);
    if (!appPromise) {
      appPromise = buildApiExpressApp().catch((err) => {
        appPromise = null;
        throw err;
      });
    }
    const app = await appPromise;
    return app(req, res);
  } catch (err) {
    console.error('Vercel Serverless Handler Error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error:
            err instanceof Error
              ? `Falha na inicialização da API: ${err.message}`
              : 'Erro interno na função serverless.',
        })
      );
    }
  }
}
