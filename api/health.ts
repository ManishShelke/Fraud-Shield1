import express, { type NextFunction, type Request, type Response } from 'express';
import {
  applySecurityHeaders,
  handleHealth,
  sendApiError,
} from '../src/server/api-handlers';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(applySecurityHeaders);

app.get('*', handleHealth);
app.all('*', (_req: Request, res: Response) => {
  sendApiError(res, 405, {
    code: 'INVALID_INPUT',
    message: 'Method not allowed. Use GET /api/health.',
    retryable: false,
  });
});

app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  sendApiError(res, 500, {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected server error occurred.',
    retryable: true,
  });
});

export default app;
