import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { AnalysisResult, InputModality } from '../types/analysis';
import {
  FRAUDSHIELD_SYSTEM_INSTRUCTION,
  buildModalityUserPrompt,
} from './analysis-prompt';
import { buildAnalysisResult } from './fraud-engine';
import { GeminiExtractionSchema, normalizeMimeType } from './validation';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;
const ANALYSIS_TIMEOUT_MS = 35_000;
const MAX_TRANSIENT_RETRIES = 1;
const TEMP_RATE_LIMIT_COOLDOWN_MS = 60_000;
const DAILY_QUOTA_COOLDOWN_MS = 10 * 60_000;
const MODEL_UNAVAILABLE_COOLDOWN_MS = 15 * 60_000;

const DEPRECATED_OR_QUOTA_LIMITED_PREFIXES = [
  'gemini-1.5-',
  'gemini-2.0-',
  'gemini-2.5-',
  'gemini-pro',
];

const REPLACED_EXHAUSTED_MODELS = new Set(['gemini-4-hydrogen']);

// Per-model cooldown map to avoid sending duplicate failing requests to a model
// whose quota is currently exhausted.
const modelCooldownUntil = new Map<string, number>();

export class AnalysisServiceError extends Error {
  public readonly status: number;
  public readonly code:
    | 'AI_UNAVAILABLE'
    | 'AI_TIMEOUT'
    | 'RATE_LIMITED'
    | 'AI_INVALID_RESPONSE';
  public readonly retryable: boolean;

  constructor(params: {
    message: string;
    status: number;
    code:
      | 'AI_UNAVAILABLE'
      | 'AI_TIMEOUT'
      | 'RATE_LIMITED'
      | 'AI_INVALID_RESPONSE';
    retryable: boolean;
  }) {
    super(params.message);
    this.name = 'AnalysisServiceError';
    this.status = params.status;
    this.code = params.code;
    this.retryable = params.retryable;
  }
}

/**
 * Validates GEMINI_MODEL so a misplaced token/key, deprecated model string,
 * or exhausted default can never break API calls or leak via /api/health.
 */
export function resolveSafeGeminiModel(rawModel?: string): string {
  if (!rawModel) return DEFAULT_GEMINI_MODEL;
  const cleaned = rawModel.trim().replace(/^models\//i, '');
  if (!/^gemini-[a-z0-9][a-z0-9.-]{1,60}$/i.test(cleaned)) {
    return DEFAULT_GEMINI_MODEL;
  }
  const lower = cleaned.toLowerCase();
  if (
    REPLACED_EXHAUSTED_MODELS.has(lower) ||
    DEPRECATED_OR_QUOTA_LIMITED_PREFIXES.some((prefix) =>
      lower.startsWith(prefix),
    )
  ) {
    return DEFAULT_GEMINI_MODEL;
  }
  return cleaned;
}

export function getConfiguredGeminiModel(): string {
  return resolveSafeGeminiModel(process.env.GEMINI_MODEL);
}

/**
 * Builds the deduplicated ordered list of candidate models, preferring models
 * not currently in quota cooldown to prevent unnecessary duplicate API calls.
 */
export function buildCandidateModels(
  configuredModel: string,
  nowMs: number = Date.now(),
): string[] {
  const ordered: string[] = [];
  for (const m of [configuredModel, ...FALLBACK_GEMINI_MODELS]) {
    if (!ordered.includes(m)) {
      ordered.push(m);
    }
  }

  const healthy = ordered.filter(
    (m) => (modelCooldownUntil.get(m) ?? 0) <= nowMs,
  );
  // If every candidate is cooled down, still try them in priority order so recovery can happen
  return healthy.length > 0 ? healthy : ordered;
}

function markModelCooldown(model: string, durationMs: number): void {
  modelCooldownUntil.set(model, Date.now() + durationMs);
}

function isRateLimitMessage(lower: string): boolean {
  return (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota')
  );
}

function isDailyQuotaMessage(lower: string): boolean {
  return (
    lower.includes('per day') ||
    lower.includes('perday') ||
    lower.includes('daily')
  );
}

function isModelNotFoundMessage(lower: string): boolean {
  return (
    lower.includes('404') ||
    lower.includes('not_found') ||
    lower.includes('is not found') ||
    lower.includes('no longer available')
  );
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 0 && key !== 'MY_GEMINI_API_KEY');
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AnalysisServiceError({
      message:
        'AI analysis is temporarily unavailable because the server AI configuration is not set up. You can still use Emergency Shield immediately.',
      status: 503,
      code: 'AI_UNAVAILABLE',
      retryable: false,
    });
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    contentQuality: {
      type: Type.STRING,
      enum: ['sufficient', 'partial', 'insufficient'],
      description:
        'Whether the submitted content contained enough clear evidence to evaluate.',
    },
    contextClassification: {
      type: Type.STRING,
      enum: [
        'active_interaction',
        'educational_or_news',
        'benign_discussion',
        'unclear',
      ],
      description:
        'Distinguish active coercion from educational/news/awareness content or ordinary benign conversation.',
    },
    summary: {
      type: Type.STRING,
      description:
        'Concise, plain-English, compassionate explanation of what was observed in the submitted content.',
    },
    observedContent: {
      type: Type.STRING,
      nullable: true,
      description:
        'For audio: concise transcript of what was spoken. For image/video: key visible text or spoken words observed. For text or unintelligible media: null.',
    },
    claimedAuthority: {
      type: Type.STRING,
      nullable: true,
      description:
        'The police, government agency, court, or authority claimed by the caller/sender, or null if none claimed.',
    },
    findings: {
      type: Type.ARRAY,
      description:
        'Only directly observed manipulation findings from the supplied content. Empty array if none observed.',
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            enum: [
              'authority_impersonation',
              'arrest_threats',
              'financial_coercion',
              'sensitive_data_requests',
              'forced_secrecy',
              'isolation',
              'artificial_urgency',
              'continuous_call_pressure',
              'remote_access_requests',
            ],
          },
          evidence: {
            type: Type.STRING,
            description:
              'Direct quote, observed visual text, or specific observed statement from the input.',
          },
          explanation: {
            type: Type.STRING,
            description:
              'Plain-English explanation of why this observed cue is concerning in a digital arrest scam.',
          },
          severity: {
            type: Type.STRING,
            enum: ['low', 'medium', 'high'],
          },
          source: {
            type: Type.STRING,
            enum: ['text', 'audio', 'image', 'video'],
          },
        },
        required: ['category', 'evidence', 'explanation', 'severity', 'source'],
      },
    },
    requestedMoney: {
      type: Type.STRING,
      nullable: true,
      description:
        'Observed money demand or payment instruction (e.g., "Rs 50,000 verification transfer"), or null if none observed.',
    },
    requestedSensitiveData: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'List of sensitive data types requested in the input (e.g., "OTP", "Aadhaar number", "bank account details"). Empty if none.',
    },
    evidenceLimitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Specific limitations observed in this input (e.g., background noise, cropped screenshot, short clip).',
    },
  },
  required: [
    'contentQuality',
    'contextClassification',
    'summary',
    'observedContent',
    'claimedAuthority',
    'findings',
    'requestedMoney',
    'requestedSensitiveData',
    'evidenceLimitations',
  ],
};

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new AnalysisServiceError({
          message:
            'The AI safety check took too long to respond. Please try again with a shorter clip or describe what happened in Text Analysis.',
          status: 504,
          code: 'AI_TIMEOUT',
          retryable: true,
        }),
      );
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientProviderError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('500') ||
    msg.includes('internal') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset')
  );
}

export function extractJsonPayload(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    return candidate;
  }
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

export function parseRetryDelayMs(errorMessage: string): number {
  const match = errorMessage.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (!match) return 1500;
  const parsedMs = Math.round(Number(match[1]) * 1000);
  if (!Number.isFinite(parsedMs) || parsedMs <= 0) return 1500;
  // Cap interactive retry delay at 4s so frightened users never stall indefinitely
  return Math.min(4000, Math.max(1000, parsedMs));
}

export async function runMultimodalAnalysis(params: {
  modality: InputModality;
  text: string;
  file?: {
    buffer: Buffer;
    mimetype: string;
  };
}): Promise<AnalysisResult> {
  const ai = createGeminiClient();
  const model = getConfiguredGeminiModel();

  const promptText = buildModalityUserPrompt(params.modality, params.text);
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (params.file && params.modality !== 'text') {
    parts.push({
      inlineData: {
        mimeType: normalizeMimeType(params.file.mimetype),
        data: params.file.buffer.toString('base64'),
      },
    });
  }

  parts.push({ text: promptText });

  const candidateModels = buildCandidateModels(model);

  let activeModel = candidateModels[0] ?? DEFAULT_GEMINI_MODEL;
  let rawResponseText: string | undefined;
  let lastFinishReason: string | undefined;
  let lastError: unknown = null;

  for (let idx = 0; idx < candidateModels.length; idx++) {
    const candidateModel = candidateModels[idx];
    const hasFallbackRemaining = idx < candidateModels.length - 1;
    activeModel = candidateModel;

    const config: Record<string, unknown> = {
      systemInstruction: FRAUDSHIELD_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: EXTRACTION_RESPONSE_SCHEMA,
      maxOutputTokens: 2048,
    };

    if (candidateModel.startsWith('gemini-4-')) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }

    let shouldTryFallback = false;

    for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: candidateModel,
            contents: { parts },
            config,
          }),
          ANALYSIS_TIMEOUT_MS,
        );
        rawResponseText = response.text;
        lastFinishReason = response.candidates?.[0]?.finishReason;
        lastError = null;
        modelCooldownUntil.delete(candidateModel);
        break;
      } catch (err: unknown) {
        lastError = err;
        if (err instanceof AnalysisServiceError) {
          if (err.code === 'AI_TIMEOUT' && hasFallbackRemaining) {
            shouldTryFallback = true;
            break;
          }
          if (err.code === 'AI_TIMEOUT' && attempt < MAX_TRANSIENT_RETRIES) {
            await sleep(1000);
            continue;
          }
          throw err;
        }

        const rawMsg = err instanceof Error ? err.message : '';
        const msgLower = rawMsg.toLowerCase();

        if (isRateLimitMessage(msgLower)) {
          const dailyExhausted = isDailyQuotaMessage(msgLower);
          markModelCooldown(
            candidateModel,
            dailyExhausted
              ? DAILY_QUOTA_COOLDOWN_MS
              : TEMP_RATE_LIMIT_COOLDOWN_MS,
          );

          // If daily quota is exhausted or a fallback model is available, fall back immediately
          // without wasting duplicate requests against the rate-limited model.
          if (hasFallbackRemaining) {
            shouldTryFallback = true;
            break;
          }

          // Only retry once on a temporary per-minute rate limit when no alternate model remains
          if (!dailyExhausted && attempt < MAX_TRANSIENT_RETRIES) {
            await sleep(parseRetryDelayMs(rawMsg));
            continue;
          }
          break;
        }

        if (isModelNotFoundMessage(msgLower)) {
          markModelCooldown(candidateModel, MODEL_UNAVAILABLE_COOLDOWN_MS);
          if (hasFallbackRemaining) {
            shouldTryFallback = true;
          }
          break;
        }

        if (isTransientProviderError(err)) {
          if (hasFallbackRemaining) {
            shouldTryFallback = true;
            break;
          }
          if (attempt < MAX_TRANSIENT_RETRIES) {
            await sleep(1200);
            continue;
          }
        }
        break;
      }
    }

    if (!lastError && rawResponseText) {
      break;
    }

    if (!shouldTryFallback) {
      break;
    }
  }

  if (lastError) {
    const message =
      lastError instanceof Error
        ? lastError.message
        : 'Unexpected AI provider error.';
    const lower = message.toLowerCase();

    // Log only sanitized error category (never user media, text, or API keys)
    console.error(
      `[FraudShield AI] Gemini request failed (modality=${params.modality}, model=${activeModel}):`,
      message.slice(0, 180),
    );

    if (
      lower.includes('429') ||
      lower.includes('resource_exhausted') ||
      lower.includes('quota')
    ) {
      throw new AnalysisServiceError({
        message:
          'The AI analysis service is currently rate-limited. Please wait a moment and try again, or open Emergency Shield immediately.',
        status: 429,
        code: 'RATE_LIMITED',
        retryable: true,
      });
    }

    if (
      lower.includes('api_key_invalid') ||
      lower.includes('permission_denied') ||
      lower.includes('403') ||
      lower.includes('401') ||
      lower.includes('not_found')
    ) {
      throw new AnalysisServiceError({
        message:
          'AI analysis could not connect to the configured Gemini model. Please check the Gemini API key in Settings > Secrets. Emergency Shield remains fully available.',
        status: 503,
        code: 'AI_UNAVAILABLE',
        retryable: false,
      });
    }

    if (
      lower.includes('unsupported') ||
      lower.includes('unable to process') ||
      lower.includes('invalid argument')
    ) {
      throw new AnalysisServiceError({
        message:
          'The uploaded audio, image, or video file could not be decoded by the AI engine. Try a standard MP3/WAV/M4A audio file, PNG/JPG screenshot, or MP4 video, or describe what happened in Text Check.',
        status: 400,
        code: 'AI_INVALID_RESPONSE',
        retryable: false,
      });
    }

    throw new AnalysisServiceError({
      message:
        'AI analysis encountered a temporary service issue. Please try again in a few seconds, or use Emergency Shield for immediate steps.',
      status: 503,
      code: 'AI_UNAVAILABLE',
      retryable: true,
    });
  }

  if (!rawResponseText || rawResponseText.trim().length === 0) {
    const refused =
      lastFinishReason === 'SAFETY' ||
      lastFinishReason === 'BLOCKLIST' ||
      lastFinishReason === 'PROHIBITED_CONTENT';
    console.error(
      `[FraudShield AI] Empty Gemini response (modality=${params.modality}, model=${activeModel}, finishReason=${lastFinishReason ?? 'unknown'})`,
    );
    throw new AnalysisServiceError({
      message: refused
        ? 'The AI safety filter could not process this media directly. Please describe what happened in Text Check or open Emergency Shield immediately.'
        : 'The AI model returned an empty response. Please try again with clearer input.',
      status: 502,
      code: 'AI_INVALID_RESPONSE',
      retryable: !refused,
    });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJsonPayload(rawResponseText));
  } catch {
    console.error(
      `[FraudShield AI] JSON parse failure (modality=${params.modality}, model=${activeModel}, finishReason=${lastFinishReason ?? 'unknown'}, length=${rawResponseText.length})`,
    );
    throw new AnalysisServiceError({
      message:
        lastFinishReason === 'MAX_TOKENS'
          ? 'The AI response was cut off before finishing. Please try again with a tighter crop or shorter clip.'
          : 'The AI model returned an unreadable response format. Please retry the safety check.',
      status: 502,
      code: 'AI_INVALID_RESPONSE',
      retryable: true,
    });
  }

  const validated = GeminiExtractionSchema.safeParse(parsedJson);
  if (!validated.success) {
    console.error(
      `[FraudShield AI] Schema validation mismatch (modality=${params.modality}, model=${activeModel}):`,
      validated.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
    );
    throw new AnalysisServiceError({
      message:
        'The AI analysis output failed safety validation. Please retry your request.',
      status: 502,
      code: 'AI_INVALID_RESPONSE',
      retryable: true,
    });
  }

  const normalizedExtraction = {
    ...validated.data,
    findings: validated.data.findings.map((finding) => ({
      ...finding,
      source: finding.source || params.modality,
    })),
  };

  return buildAnalysisResult({
    modality: params.modality,
    extraction: normalizedExtraction,
    modelUsed: activeModel,
  });
}
