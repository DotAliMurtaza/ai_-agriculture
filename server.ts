import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ViteDevServer } from 'vite';
import { createApiApp } from './api/_app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = import.meta.dirname ?? path.dirname(__filename);

export { createApiApp };

export interface ServerConfig {
  port: number;
  host: string;
  isProduction: boolean;
}

export function resolveServerConfig(
  argv: string[] = process.argv,
  env: NodeJS.ProcessEnv = process.env
): ServerConfig {
  let rawPort = env.PORT;
  let rawHost = env.HOST;

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      rawPort = argv[++i];
    } else if (arg.startsWith('--port=')) {
      rawPort = arg.slice('--port='.length);
    } else if (arg === '--host' && argv[i + 1]) {
      rawHost = argv[++i];
    } else if (arg.startsWith('--host=')) {
      rawHost = arg.slice('--host='.length);
    }
  }

  const parsedPort = rawPort ? Number(rawPort) : 3000;
  const port =
    Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 3000;

  if (rawPort && port !== parsedPort) {
    console.warn(`Invalid PORT "${rawPort}" provided; falling back to default port 3000.`);
  }

  return {
    port,
    host: rawHost?.trim() || '0.0.0.0',
    isProduction: env.NODE_ENV === 'production',
  };
}

export async function checkPortAvailability(
  port: number,
  host: string
): Promise<{ available: true } | { available: false; code: string; message: string }> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.unref();

    probe.once('error', (err: NodeJS.ErrnoException) => {
      resolve({
        available: false,
        code: err.code || 'PORT_CHECK_FAILED',
        message: err.message,
      });
    });

    probe.listen({ port, host, exclusive: true }, () => {
      probe.close(() => {
        resolve({ available: true });
      });
    });
  });
}

export async function probeExistingHealthServer(
  port: number
): Promise<{ runningVerdantAI: boolean; aiConfigured?: boolean }> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(500),
    });
    if (!res.ok) return { runningVerdantAI: false };
    const data = (await res.json()) as { ok?: boolean; aiConfigured?: boolean; visionModel?: string };
    if (data?.ok === true && typeof data.visionModel === 'string') {
      return { runningVerdantAI: true, aiConfigured: Boolean(data.aiConfigured) };
    }
    return { runningVerdantAI: false };
  } catch {
    return { runningVerdantAI: false };
  }
}

export function formatPortConflictMessage(
  port: number,
  host: string,
  existing: { runningVerdantAI: boolean }
): string {
  const header = existing.runningVerdantAI
    ? `An instance of VerdantAI Smart Agriculture is already running on http://localhost:${port}.`
    : `Port ${port} on ${host} is already in use by another process (EADDRINUSE).`;

  return [
    `[Server Startup Aborted] ${header}`,
    `  • Open the existing server at: http://localhost:${port}`,
    `  • Or stop the process using port ${port} before retrying:`,
    `      Linux/macOS: lsof -ti :${port} | xargs kill`,
    `      Windows:     netstat -ano | findstr :${port}  (then taskkill /PID <pid> /F)`,
    `  • Or start on a custom port: PORT=${port === 65535 ? 3001 : port + 1} npm run dev`,
  ].join('\n');
}

export async function startServer(customConfig?: Partial<ServerConfig>): Promise<{
  server: http.Server;
  vite?: ViteDevServer;
  shutdown: (signal?: string) => Promise<void>;
}> {
  const config: ServerConfig = {
    ...resolveServerConfig(),
    ...customConfig,
  };

  const portStatus = await checkPortAvailability(config.port, config.host);
  if (!portStatus.available) {
    if (portStatus.code === 'EADDRINUSE') {
      const existing = await probeExistingHealthServer(config.port);
      console.error(formatPortConflictMessage(config.port, config.host, existing));
    } else {
      console.error(
        `[Server Startup Aborted] Unable to bind ${config.host}:${config.port} (${portStatus.code}): ${portStatus.message}`
      );
    }
    process.exit(1);
  }

  const app = createApiApp();
  const httpServer = http.createServer(app);
  let vite: ViteDevServer | undefined;

  httpServer.on('error', async (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      const existing = await probeExistingHealthServer(config.port);
      console.error(formatPortConflictMessage(config.port, config.host, existing));
    } else {
      console.error(`[Server Error] ${err.message}`);
    }
    if (vite) {
      await vite.close().catch(() => {});
    }
    process.exit(1);
  });

  if (!config.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        // Attach HMR WebSockets directly to httpServer on the same port instead of spawning standalone port 24678
        hmr: !disableHmr,
        ws: disableHmr ? (false as const) : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const publicPath = path.resolve(__dirname, 'public');
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath));
    }
    app.use(express.static(distPath));
    app.use((req, res) => {
      if (req.path.startsWith('/assets/') || path.extname(req.path)) {
        res.status(404).type('text/plain').send('Asset not found.');
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  let isShuttingDown = false;
  const shutdown = async (signal = 'SIGTERM') => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\nReceived ${signal}. Closing VerdantAI server cleanly...`);
    const forceTimer = setTimeout(() => {
      console.warn('Force exiting after graceful shutdown timeout.');
      process.exit(0);
    }, 2000);
    forceTimer.unref();

    try {
      if (vite) {
        await vite.close();
      }
      httpServer.closeAllConnections?.();
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    } finally {
      clearTimeout(forceTimer);
    }
  };

  const onSignal = (sig: NodeJS.Signals) => {
    void shutdown(sig).then(() => process.exit(0));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  process.once('SIGHUP', onSignal);

  await new Promise<void>((resolve) => {
    httpServer.listen(config.port, config.host, () => {
      const displayHost = config.host === '0.0.0.0' ? 'localhost' : config.host;
      const hmrNote = config.isProduction
        ? 'production static dist'
        : process.env.DISABLE_HMR === 'true'
          ? 'Vite middleware (HMR disabled)'
          : `Vite middleware + attached HMR ws://${displayHost}:${config.port}`;
      console.log(
        `VerdantAI Smart Agriculture server running on http://${displayHost}:${config.port} (${hmrNote})`
      );
      resolve();
    });
  });

  return { server: httpServer, vite, shutdown };
}

const isMainModule = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(__filename);
  }
})();

if (isMainModule && !process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  void startServer();
}
