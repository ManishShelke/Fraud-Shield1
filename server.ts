import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  AnalysisServiceError,
  getConfiguredGeminiModel,
  isGeminiConfigured,
  runMultimodalAnalysis,
} from './src/lib/gemini';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_TEXT_LENGTH,
  hasValidImageMagicBytes,
  validateAnalyzeRequest,
} from './src/lib/validation';
import type {
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
  ApiErrorCode,
  HealthResponse,
} from './src/types/analysis';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Lightweight single-instance in-memory sliding-window rate limiter.
// Note: Intended as basic per-instance abuse protection, not distributed rate limiting.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 18;
const ipRequestTimestamps = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (ipRequestTimestamps.get(clientKey) ?? []).filter(
    (ts) => ts > windowStart,
  );
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestTimestamps.set(clientKey, recent);
    return true;
  }
  recent.push(now);
  ipRequestTimestamps.set(clientKey, recent);

  // Prevent unbounded memory growth across many unique IPs
  if (ipRequestTimestamps.size > 1000) {
    for (const [key, timestamps] of ipRequestTimestamps.entries()) {
      const kept = timestamps.filter((ts) => ts > windowStart);
      if (kept.length === 0) {
        ipRequestTimestamps.delete(key);
      } else {
        ipRequestTimestamps.set(key, kept);
      }
    }
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 10,
    fieldSize: 32 * 1024,
  },
});

function sendApiError(
  res: Response,
  status: number,
  payload: {
    code: ApiErrorCode;
    message: string;
    retryable: boolean;
  },
): void {
  const envelope: AnalyzeApiErrorResponse = {
    success: false,
    error: {
      code: payload.code,
      message: payload.message,
      retryable: payload.retryable,
    },
  };
  res
    .status(status)
    .setHeader('Content-Type', 'application/json; charset=utf-8')
    .setHeader('Cache-Control', 'no-store')
    .json(envelope);
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview hosting
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const body: HealthResponse = {
      status: 'ok',
      aiConfigured: isGeminiConfigured(),
      model: getConfiguredGeminiModel(),
      maxUploadBytes: MAX_FILE_SIZE_BYTES,
      maxTextLength: MAX_TEXT_LENGTH,
    };
    res
      .status(200)
      .setHeader('Content-Type', 'application/json; charset=utf-8')
      .setHeader('Cache-Control', 'no-store')
      .json(body);
  });

  app.post('/api/analyze', (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      sendApiError(res, 429, {
        message:
          'Too many analysis requests in a short time. Please wait a minute before trying again, or use Emergency Shield right away.',
        code: 'RATE_LIMITED',
        retryable: true,
      });
      return;
    }

    upload.single('file')(req, res, async (multerErr: unknown) => {
      if (multerErr) {
        if (multerErr instanceof multer.MulterError) {
          if (multerErr.code === 'LIMIT_FILE_SIZE') {
            sendApiError(res, 413, {
              message:
                'File exceeds the 10 MB safety limit. Please upload a shorter clip or smaller image, or use Text Analysis.',
              code: 'FILE_TOO_LARGE',
              retryable: false,
            });
            return;
          }
          sendApiError(res, 400, {
            message:
              'Invalid upload payload. Please check your file and try again.',
            code: 'INVALID_INPUT',
            retryable: false,
          });
          return;
        }
        sendApiError(res, 400, {
          message: 'Could not read the submitted upload. Please try again.',
          code: 'INVALID_INPUT',
          retryable: false,
        });
        return;
      }

      const validation = validateAnalyzeRequest({
        modality: req.body?.modality,
        text: req.body?.text,
        consent: req.body?.consent,
        file: req.file
          ? {
              mimetype: req.file.mimetype,
              originalname: req.file.originalname,
              size: req.file.size,
            }
          : undefined,
      });

      if (!validation.ok) {
        sendApiError(res, validation.status, {
          message: validation.message,
          code: validation.code,
          retryable: false,
        });
        return;
      }

      if (
        validation.modality === 'image' &&
        req.file &&
        validation.canonicalMimeType &&
        !hasValidImageMagicBytes(req.file.buffer, validation.canonicalMimeType)
      ) {
        sendApiError(res, 415, {
          message:
            'The uploaded image file appears to be corrupted or is not a valid JPG, PNG, or WebP image. Please upload an intact screenshot or use Text Check.',
          code: 'UNSUPPORTED_MEDIA',
          retryable: false,
        });
        return;
      }

      try {
        const result = await runMultimodalAnalysis({
          modality: validation.modality,
          text: validation.text,
          file: req.file
            ? {
                buffer: req.file.buffer,
                mimetype: validation.canonicalMimeType || req.file.mimetype,
              }
            : undefined,
        });

        // Do not log user text, transcripts, or media bytes.
        const envelope: AnalyzeApiSuccessResponse = {
          success: true,
          data: result,
        };
        res
          .status(200)
          .setHeader('Content-Type', 'application/json; charset=utf-8')
          .setHeader('Cache-Control', 'no-store')
          .json(envelope);
      } catch (err: unknown) {
        if (err instanceof AnalysisServiceError) {
          sendApiError(res, err.status, {
            message: err.message,
            code: err.code,
            retryable: err.retryable,
          });
          return;
        }

        console.error(
          `[FraudShield AI] Unexpected /api/analyze error (modality=${validation.modality}):`,
          err instanceof Error ? err.message.slice(0, 140) : 'unknown',
        );
        sendApiError(res, 500, {
          message:
            'An unexpected error prevented the safety check from completing. Emergency Shield remains available immediately.',
          code: 'INTERNAL_ERROR',
          retryable: true,
        });
      }
    });
  });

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
  console.error('Failed to start FraudShield AI server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
