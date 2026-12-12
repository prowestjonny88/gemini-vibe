import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runReconstructionPipeline } from './server/reconstruct.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '25mb' }));

// Simple in-memory safeguards against repeated expensive AI calls
const activeByIp = new Map<string, number>();
const requestHistoryByIp = new Map<string, number[]>();
const MAX_CONCURRENT_PER_IP = 2;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;

function checkRateLimit(ip: string): string | null {
  const active = activeByIp.get(ip) ?? 0;
  if (active >= MAX_CONCURRENT_PER_IP) {
    return 'Another reconstruction is already running for your session. Please wait or cancel it first.';
  }
  const now = Date.now();
  const recent = (requestHistoryByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return 'Rate limit reached for AI reconstruction. Please wait a few minutes or open a reconstructed example.';
  }
  recent.push(now);
  requestHistoryByIp.set(ip, recent);
  return null;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/reconstruct', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  const limitErr = checkRateLimit(clientIp);
  if (limitErr) {
    res.status(429).json({ error: limitErr });
    return;
  }

  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  if (!dataUrl || !/^data:image\/(png|jpeg|webp);base64,/i.test(dataUrl)) {
    res.status(400).json({
      error: 'Please upload a valid PNG, JPG, or WebP image file.',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const keepaliveTimer = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15_000);

  const sendEvent = (payload: unknown) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  activeByIp.set(clientIp, (activeByIp.get(clientIp) ?? 0) + 1);

  try {
    await runReconstructionPipeline({
      dataUrl,
      signal: abortController.signal,
      onEvent: (event) => {
        sendEvent(event);
      },
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg === 'CANCELLED' || abortController.signal.aborted) {
      // Client cancelled
    } else {
      let friendly = rawMsg;
      if (/PERMISSION_DENIED|API_KEY_INVALID|403|400/.test(rawMsg) && /key/i.test(rawMsg)) {
        friendly =
          'The server Gemini API key is invalid or lacks permission. Please verify it in Settings > Secrets.';
      } else if (/RESOURCE_EXHAUSTED|429/.test(rawMsg)) {
        friendly =
          'Gemini API quota limit reached. Please try again shortly or verify your billing-enabled API key in Settings > Secrets.';
      }
      sendEvent({
        type: 'error',
        message: friendly,
        retryable: !/PERMISSION_DENIED|API_KEY_INVALID/.test(rawMsg),
      });
    }
  } finally {
    clearInterval(keepaliveTimer);
    const remaining = Math.max(0, (activeByIp.get(clientIp) ?? 1) - 1);
    activeByIp.set(clientIp, remaining);
    if (!res.writableEnded) {
      res.end();
    }
  }
});

async function startServer() {
  const publicDir = path.resolve(__dirname, 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LivingPoster server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
