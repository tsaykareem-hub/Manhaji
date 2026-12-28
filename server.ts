import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, 'dist');

const isProd = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// ---------- Security Headers ----------
const cspDirectives = [
  "default-src 'self'",
  isProd
    ? "script-src 'self' https://apis.google.com https://accounts.google.com https://www.gstatic.com"
    : "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://*.ggpht.com",
  isProd
    ? "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://securetoken.googleapis.com https://identitytoolkit.googleapis.com https://firestore.googleapis.com https://www.googleapis.com"
    : "connect-src 'self' ws: wss: https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://securetoken.googleapis.com https://identitytoolkit.googleapis.com https://firestore.googleapis.com https://www.googleapis.com",
  "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://apis.google.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Content-Security-Policy', cspDirectives);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// ---------- Sliding-Window HTTP Rate Limiter ----------
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = isProd ? 120 : 600;
const ipHits = new Map<string, number[]>();

// Periodically evict stale IP entries to keep memory bounded
setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [ip, hits] of ipHits.entries()) {
    const active = hits.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      ipHits.delete(ip);
    } else {
      ipHits.set(ip, active);
    }
  }
}, RATE_WINDOW_MS).unref();

app.use((req: Request, res: Response, next: NextFunction) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= RATE_MAX_REQUESTS) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    return;
  }

  recent.push(now);
  ipHits.set(ip, recent);
  next();
});

// ---------- Block Sensitive Files & Dotfiles ----------
const BLOCKED_PATH_PATTERN = /^\/(\.|scripts(\/|$)|package\.json|package-lock\.json|bun\.lock|tsconfig\.json|vite\.config\.ts|server\.ts|eslint\.config\.js|firestore\.rules|firebase-blueprint\.json|firebase-applet-config\.json|security_spec\.md|metadata\.json)/i;

app.use((req: Request, res: Response, next: NextFunction) => {
  let decodedPath = '';
  try {
    decodedPath = decodeURIComponent(req.path || '');
  } catch {
    res.status(400).type('text/plain').send('Bad Request');
    return;
  }

  // Vite dev server loads imported JSON as "/firebase-applet-config.json?import".
  // Keep raw config access blocked in dev and block everything in production (bundled in dist/).
  const isDevFirebaseConfigImport =
    !isProd &&
    decodedPath === '/firebase-applet-config.json' &&
    Object.prototype.hasOwnProperty.call(req.query, 'import');

  if (!isDevFirebaseConfigImport && (BLOCKED_PATH_PATTERN.test(decodedPath) || decodedPath.includes('..'))) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  next();
});

// ---------- Restrict Unused HTTP Methods & Wildcard CORS ----------
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.status(405).type('text/plain').send('Method Not Allowed');
    return;
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ status: 'ok' });
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        dotfiles: 'ignore',
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base === 'index.html'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );

    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(503).type('text/plain').send('Application build unavailable.');
      }
    });
  }

  // Generic production error handler (no stack traces or internal details leaked)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (!isProd) {
      console.error('Server error:', err);
    }
    res.status(500).type('text/plain').send('Internal Server Error');
  });

  app.listen(port, '0.0.0.0', () => {
    if (!isProd) {
      console.info(`Server running on http://localhost:${port}`);
    }
  });
}

void startServer();
