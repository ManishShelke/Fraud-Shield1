import {
  MAX_FILE_SIZE_BYTES,
  SUPPORTED_AUDIO_MIME_TYPES,
  inferVisionModalityFromFile,
  normalizeMimeType,
  resolveCanonicalMimeType,
} from './validation';

/**
 * Candidate MediaRecorder MIME types ordered by compatibility with both
 * modern browsers and Google Gemini native audio understanding.
 */
const PREFERRED_RECORDER_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
] as const;

export interface RecorderSupportInfo {
  supported: boolean;
  mimeType: string | null;
  reason?: string;
}

export function detectBrowserRecorderSupport(): RecorderSupportInfo {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      mimeType: null,
      reason: 'Browser recording is only available on the client.',
    };
  }

  if (
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    return {
      supported: false,
      mimeType: null,
      reason:
        'Your browser does not allow microphone access here. You can upload an audio file or describe the call in Text Analysis.',
    };
  }

  if (typeof MediaRecorder === 'undefined') {
    return {
      supported: false,
      mimeType: null,
      reason:
        'Your browser does not support in-page audio recording. Please upload an audio file or use Text Analysis.',
    };
  }

  for (const candidate of PREFERRED_RECORDER_MIME_TYPES) {
    if (
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(candidate)
    ) {
      const base = normalizeMimeType(candidate);
      if ((SUPPORTED_AUDIO_MIME_TYPES as readonly string[]).includes(base)) {
        return { supported: true, mimeType: candidate };
      }
    }
  }

  return {
    supported: false,
    mimeType: null,
    reason:
      'No recording format supported by both your browser and our AI audio engine was detected. Please upload an MP3, WAV, M4A, or WebM file, or use Text Analysis.',
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateClientFile(
  file: File,
  kind: 'audio' | 'vision',
):
  | { ok: true; modality: 'audio' | 'image' | 'video'; canonicalMime: string }
  | { ok: false; error: string } {
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'The selected file is empty. Please choose another file.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `This file is ${formatBytes(file.size)}, which exceeds the 10 MB limit. Please upload a shorter clip or smaller image, or describe what happened in Text Analysis.`,
    };
  }

  if (kind === 'audio') {
    const audioMime = resolveCanonicalMimeType({
      rawMimeType: file.type || '',
      filename: file.name,
      modality: 'audio',
    });
    if (audioMime) {
      return { ok: true, modality: 'audio', canonicalMime: audioMime };
    }
    return {
      ok: false,
      error:
        'Unsupported audio format. Please upload MP3, WAV, M4A, WebM, OGG, AAC, FLAC, or AMR (up to 10 MB).',
    };
  }

  const vision = inferVisionModalityFromFile(file.type || '', file.name);
  if (vision) {
    return {
      ok: true,
      modality: vision.modality,
      canonicalMime: vision.canonicalMime,
    };
  }

  return {
    ok: false,
    error:
      'Unsupported file format. Please upload a PNG, JPG, WebP, or GIF image/screenshot, or an MP4, WebM, or MOV short video (up to 10 MB).',
  };
}

/**
 * Verifies that a browser-selected image file can actually be decoded into
 * valid pixel dimensions, catching corrupted or renamed non-image files early.
 */
export async function verifyImageDecodable(
  file: File,
): Promise<{ ok: true; width: number; height: number } | { ok: false; error: string }> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return { ok: true, width: 0, height: 0 };
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ ok: true, width: img.naturalWidth, height: img.naturalHeight });
      } else {
        resolve({
          ok: false,
          error:
            'This image file appears empty or unreadable. Please choose a clear JPG, PNG, or WebP screenshot.',
        });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        error:
          'This file could not be decoded as a valid image. Please upload an intact JPG, PNG, or WebP file, or describe what happened in Text Check.',
      });
    };
    img.src = url;
  });
}

/**
 * Downscales large smartphone screenshots/photos (> 2.5 MB) to crisp JPEG
 * (up to 1800px longest side) so uploads stay fast and serverless-safe while
 * preserving fine document text for OCR and fraud analysis.
 */
export async function compressImageIfLarge(file: File): Promise<File> {
  if (file.size <= 2.5 * 1024 * 1024) return file;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  return new Promise<File>((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.88,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export function getExtensionForMime(mimeType: string): string {
  const base = normalizeMimeType(mimeType);
  if (base === 'audio/mp4') return 'm4a';
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/wav') return 'wav';
  if (base === 'audio/mpeg') return 'mp3';
  return 'webm';
}
