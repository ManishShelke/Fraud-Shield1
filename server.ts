import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  applySecurityHeaders,
  handleAnalyze,
  handleHealth,
  sendApiError,
} from './src/server/api-handlers';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview hosting
  app.use(applySecurityHeaders);

  app.get('/api/health', handleHealth);
  app.post('/api/analyze', handleAnalyze);

  // Catch-all for unknown /api/* routes so they return clean JSON rather than HTML
  app.use('/api', (_req: Request, res: Response) => {
    sendApiError(res, 404, {
      message: 'API endpoint not found.',
      code: 'INVALID_INPUT',
      retryable: false,
    });
  });

  // Generic error handler preventing stack traces from leaking to clients
  app.use(
    (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      sendApiError(res, 500, {
        message: 'An unexpected server error occurred.',
        code: 'INTERNAL_ERROR',
        retryable: true,
      });
    },
  );

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `FraudShield AI server listening on http://0.0.0.0:${PORT} (mode: ${IS_PRODUCTION ? 'production' : 'development'})`,
    );
  });
}

startServer().catch((err) => {
  console.error(
    'Failed to start FraudShield AI server:',
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});
