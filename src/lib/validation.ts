import { z } from 'zod';
import type { InputModality } from '../types/analysis';

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB for real phone recordings, screenshots, and short videos
export const MAX_TEXT_LENGTH = 6000;
export const MIN_TEXT_LENGTH = 10;

export const SUPPORTED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/ogg',
  'audio/opus',
  'audio/aac',
  'audio/x-aac',
  'audio/flac',
  'audio/x-flac',
  'audio/m4a',
  'audio/x-m4a',
  'audio/amr',
  'audio/3gpp',
  'video/webm', // Chromium MediaRecorder sometimes tags audio-only WebM as video/webm
] as const;

export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const SUPPORTED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/x-m4v',
  'video/webm',
  'video/quicktime',
  'video/3gpp',
  'video/mpeg',
] as const;

const MIME_ALIAS_TO_CANONICAL: Record<string, string> = {
  'audio/mp3': 'audio/mpeg',
  'audio/x-mpeg': 'audio/mpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/x-aac': 'audio/aac',
  'audio/x-flac': 'audio/flac',
  'audio/opus': 'audio/ogg',
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'video/x-m4v': 'video/mp4',
};

const EXTENSION_TO_CANONICAL_MIME: Record<
  string,
  { modality: Exclude<InputModality, 'text'>; mime: string }
> = {
  mp3: { modality: 'audio', mime: 'audio/mpeg' },
  wav: { modality: 'audio', mime: 'audio/wav' },
  m4a: { modality: 'audio', mime: 'audio/mp4' },
  aac: { modality: 'audio', mime: 'audio/aac' },
  ogg: { modality: 'audio', mime: 'audio/ogg' },
  oga: { modality: 'audio', mime: 'audio/ogg' },
  opus: { modality: 'audio', mime: 'audio/ogg' },
  flac: { modality: 'audio', mime: 'audio/flac' },
  amr: { modality: 'audio', mime: 'audio/amr' },
  weba: { modality: 'audio', mime: 'audio/webm' },
  png: { modality: 'image', mime: 'image/png' },
  jpg: { modality: 'image', mime: 'image/jpeg' },
  jpeg: { modality: 'image', mime: 'image/jpeg' },
  webp: { modality: 'image', mime: 'image/webp' },
  gif: { modality: 'image', mime: 'image/gif' },
  mp4: { modality: 'video', mime: 'video/mp4' },
  m4v: { modality: 'video', mime: 'video/mp4' },
  mov: { modality: 'video', mime: 'video/quicktime' },
  webm: { modality: 'video', mime: 'video/webm' },
  '3gp': { modality: 'video', mime: 'video/3gpp' },
};

export function normalizeMimeType(rawMimeType: string): string {
  const base = rawMimeType.split(';')[0].trim().toLowerCase();
  return MIME_ALIAS_TO_CANONICAL[base] ?? base;
}

export function extractFileExtension(filename?: string): string {
  if (!filename) return '';
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).trim().toLowerCase();
}

/**
 * Resolves a standard Gemini-compatible IANA MIME type using both the
 * declared browser MIME type and file extension fallback (essential when OS
 * file pickers emit empty MIME or application/octet-stream).
 */
export function resolveCanonicalMimeType(params: {
  rawMimeType?: string;
  filename?: string;
  modality: Exclude<InputModality, 'text'>;
}): string | null {
  const rawBase = (params.rawMimeType || '').split(';')[0].trim().toLowerCase();
  const ext = extractFileExtension(params.filename);

  if (params.modality === 'audio') {
    if (
      rawBase &&
      rawBase !== 'application/octet-stream' &&
      (SUPPORTED_AUDIO_MIME_TYPES as readonly string[]).includes(rawBase)
    ) {
      if (rawBase === 'video/webm') return 'audio/webm';
      return normalizeMimeType(rawBase);
    }
    if (ext === 'webm') return 'audio/webm';
    if (ext === 'mp4') return 'audio/mp4';
    const byExt = EXTENSION_TO_CANONICAL_MIME[ext];
    if (byExt && byExt.modality === 'audio') return byExt.mime;
    return null;
  }

  if (params.modality === 'image') {
    if (
      rawBase &&
      rawBase !== 'application/octet-stream' &&
      (SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(rawBase)
    ) {
      return normalizeMimeType(rawBase);
    }
    const byExt = EXTENSION_TO_CANONICAL_MIME[ext];
    if (byExt && byExt.modality === 'image') return byExt.mime;
    return null;
  }

  if (params.modality === 'video') {
    if (
      rawBase &&
      rawBase !== 'application/octet-stream' &&
      (SUPPORTED_VIDEO_MIME_TYPES as readonly string[]).includes(rawBase)
    ) {
      return normalizeMimeType(rawBase);
    }
    const byExt = EXTENSION_TO_CANONICAL_MIME[ext];
    if (byExt && byExt.modality === 'video') return byExt.mime;
    return null;
  }

  return null;
}

export function isSupportedMimeForModality(
  modality: Exclude<InputModality, 'text'>,
  rawMimeType: string,
  filename?: string,
): boolean {
  return (
    resolveCanonicalMimeType({
      rawMimeType,
      filename,
      modality,
    }) !== null
  );
}

export function inferVisionModalityFromFile(
  rawMimeType: string,
  filename?: string,
): { modality: 'image' | 'video'; canonicalMime: string } | null {
  const imgMime = resolveCanonicalMimeType({
    rawMimeType,
    filename,
    modality: 'image',
  });
  if (imgMime) {
    return { modality: 'image', canonicalMime: imgMime };
  }
  const vidMime = resolveCanonicalMimeType({
    rawMimeType,
    filename,
    modality: 'video',
  });
  if (vidMime) {
    return { modality: 'video', canonicalMime: vidMime };
  }
  return null;
}

/**
 * Verifies leading file magic bytes for supported image formats (JPEG, PNG,
 * WebP, GIF) so corrupted or renamed non-image files are caught before inference.
 */
export function hasValidImageMagicBytes(
  buffer: Uint8Array,
  canonicalMime: string,
): boolean {
  if (!buffer || buffer.length < 12) return false;
  const mime = normalizeMimeType(canonicalMime);

  if (mime === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mime === 'image/webp') {
    return (
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    );
  }
  if (mime === 'image/gif') {
    return (
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    );
  }
  return true;
}

const normalizeEnumInput = (val: unknown): unknown =>
  typeof val === 'string' ? val.trim().toLowerCase() : val;

const clampText = (max: number) =>
  z.string().transform((s) => {
    const trimmed = s.trim();
    return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
  });

const nullableClampedText = (max: number) =>
  z
    .string()
    .nullish()
    .transform((val) => {
      if (typeof val !== 'string') return null;
      const trimmed = val.trim();
      if (
        !trimmed ||
        trimmed.toLowerCase() === 'null' ||
        trimmed.toLowerCase() === 'none'
      ) {
        return null;
      }
      return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
    });

export const AnalyzeModalitySchema = z.preprocess(
  normalizeEnumInput,
  z.enum(['text', 'audio', 'image', 'video']),
);

export const RiskLevelSchema = z.enum([
  'high',
  'caution',
  'no_clear_indicators',
  'inconclusive',
]);

export const ApiErrorCodeSchema = z.enum([
  'INVALID_INPUT',
  'FILE_TOO_LARGE',
  'UNSUPPORTED_MEDIA',
  'RATE_LIMITED',
  'AI_UNAVAILABLE',
  'AI_TIMEOUT',
  'AI_INVALID_RESPONSE',
  'INTERNAL_ERROR',
]);

export const FindingCategorySchema = z.preprocess(
  normalizeEnumInput,
  z.enum([
    'authority_impersonation',
    'arrest_threats',
    'financial_coercion',
    'sensitive_data_requests',
    'forced_secrecy',
    'isolation',
    'artificial_urgency',
    'continuous_call_pressure',
    'remote_access_requests',
  ]),
);

export const FindingSeveritySchema = z.preprocess(
  normalizeEnumInput,
  z.enum(['low', 'medium', 'high']),
);

export const HookFindingSchema = z.object({
  category: FindingCategorySchema,
  evidence: clampText(600).refine((s) => s.length >= 1),
  explanation: clampText(700).refine((s) => s.length >= 1),
  severity: FindingSeveritySchema,
  source: AnalyzeModalitySchema.optional().default('text'),
});

const safeStringArray = (maxLen: number, maxItems: number) =>
  z
    .preprocess((val) => (Array.isArray(val) ? val : []), z.array(z.unknown()))
    .transform((arr) =>
      arr
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
        .map((s) => (s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s))
        .slice(0, maxItems),
    );

export const GeminiExtractionSchema = z.object({
  contentQuality: z.preprocess(
    normalizeEnumInput,
    z.enum(['sufficient', 'partial', 'insufficient']),
  ),
  contextClassification: z.preprocess(
    normalizeEnumInput,
    z.enum([
      'active_interaction',
      'educational_or_news',
      'benign_discussion',
      'unclear',
    ]),
  ),
  summary: clampText(1800).refine((s) => s.length >= 1),
  observedContent: nullableClampedText(1500),
  claimedAuthority: nullableClampedText(240),
  findings: z
    .preprocess((val) => (Array.isArray(val) ? val : []), z.array(z.unknown()))
    .transform((items) => {
      const valid: Array<z.infer<typeof HookFindingSchema>> = [];
      for (const item of items) {
        const parsed = HookFindingSchema.safeParse(item);
        if (parsed.success) {
          valid.push(parsed.data);
          if (valid.length >= 20) break;
        }
      }
      return valid;
    }),
  requestedMoney: nullableClampedText(240),
  requestedSensitiveData: safeStringArray(160, 15),
  evidenceLimitations: safeStringArray(350, 10),
});

export const AnalysisResultSchema = z.object({
  modality: AnalyzeModalitySchema,
  analysisStatus: z.literal('completed'),
  riskLevel: RiskLevelSchema,
  riskLabel: z.string().min(1),
  riskRationale: z.string().min(1),
  suspectedScam: z.enum(['digital_arrest', 'none_detected', 'unclear']),
  immediateAction: z.string().min(1),
  summary: z.string().min(1),
  observedContent: z.string().nullable(),
  claimedAuthority: z.string().nullable(),
  findings: z.array(HookFindingSchema),
  requestedMoney: z.string().nullable(),
  requestedSensitiveData: z.array(z.string()),
  mediaAuthenticity: z.object({
    status: z.literal('unverified'),
    explanation: z.string().min(1),
  }),
  recommendedActions: z.array(z.string()),
  limitations: z.array(z.string()),
  modelUsed: z.string().min(1),
  analyzedAt: z.string().min(1),
});

export const AnalyzeApiSuccessSchema = z.object({
  success: z.literal(true),
  data: AnalysisResultSchema,
});

export const AnalyzeApiErrorSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    retryable: z.boolean(),
  }),
});

export const AnalyzeApiResponseSchema = z.discriminatedUnion('success', [
  AnalyzeApiSuccessSchema,
  AnalyzeApiErrorSchema,
]);

export interface RequestValidationResult {
  ok: true;
  modality: InputModality;
  text: string;
  canonicalMimeType?: string;
}

export interface RequestValidationError {
  ok: false;
  status: 400 | 413 | 415;
  code: 'INVALID_INPUT' | 'FILE_TOO_LARGE' | 'UNSUPPORTED_MEDIA';
  message: string;
}

export function validateAnalyzeRequest(params: {
  modality: unknown;
  text: unknown;
  consent: unknown;
  file?: {
    mimetype: string;
    originalname?: string;
    size: number;
  };
}): RequestValidationResult | RequestValidationError {
  const parsedModality = AnalyzeModalitySchema.safeParse(params.modality);
  if (!parsedModality.success) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message:
        'Please select a valid analysis type: text, audio, image, or video.',
    };
  }

  const modality = parsedModality.data;
  const consentGiven = params.consent === true || params.consent === 'true';

  if (!consentGiven) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message:
        'Please confirm consent so FraudShield AI can send your submitted content for AI safety analysis.',
    };
  }

  const rawText = typeof params.text === 'string' ? params.text.trim() : '';

  if (rawText.length > MAX_TEXT_LENGTH) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: `Text input is too long. Please keep descriptions under ${MAX_TEXT_LENGTH.toLocaleString()} characters.`,
    };
  }

  if (modality === 'text') {
    if (rawText.length < MIN_TEXT_LENGTH) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_INPUT',
        message:
          'Please enter at least a short sentence describing what the caller said or wrote.',
      };
    }
    return { ok: true, modality, text: rawText };
  }

  if (!params.file) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: `Please attach or record a supported ${modality} file before starting analysis.`,
    };
  }

  if (params.file.size <= 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message:
        'The submitted file appears to be empty. Please try recording or uploading again.',
    };
  }

  if (params.file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      status: 413,
      code: 'FILE_TOO_LARGE',
      message:
        'File exceeds the 10 MB safety limit. Please upload a shorter clip or smaller image, or describe what happened in Text Analysis.',
    };
  }

  const canonicalMime = resolveCanonicalMimeType({
    rawMimeType: params.file.mimetype,
    filename: params.file.originalname,
    modality,
  });

  if (!canonicalMime) {
    return {
      ok: false,
      status: 415,
      code: 'UNSUPPORTED_MEDIA',
      message: `Unsupported ${modality} format (${normalizeMimeType(params.file.mimetype) || 'unknown'}). Please upload a supported format or use Text Analysis instead.`,
    };
  }

  return { ok: true, modality, text: rawText, canonicalMimeType: canonicalMime };
}
