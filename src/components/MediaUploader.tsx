import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  compressImageIfLarge,
  formatBytes,
  validateClientFile,
  verifyImageDecodable,
} from '../lib/media-utils';
import { MEDIA_AUTHENTICITY_UNVERIFIED_TEXT } from '../lib/safety-guidance';
import type { AnalyzeSubmission } from './AudioRecorder';

interface MediaUploaderProps {
  disabled: boolean;
  onSubmit: (payload: AnalyzeSubmission) => void;
  onSwitchToText: () => void;
  onMediaChanged?: () => void;
}

export function MediaUploader({
  disabled,
  onSubmit,
  onSwitchToText,
  onMediaChanged,
}: MediaUploaderProps) {
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaModality, setMediaModality] = useState<'image' | 'video' | null>(
    null,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPreparingFile, setIsPreparingFile] = useState(false);

  // Optional consent-based camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const setSelectedFile = (
    file: File | null,
    modality: 'image' | 'video' | null,
  ) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setMediaFile(file);
    setMediaModality(modality);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setValidationError(null);
    onMediaChanged?.();
  };

  const processIncomingMediaFile = async (file: File): Promise<boolean> => {
    setCameraError(null);
    setValidationError(null);
    setIsPreparingFile(true);

    try {
      const initialCheck = validateClientFile(file, 'vision');
      const isLikelyImage =
        file.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif)$/i.test(file.name);

      // If oversized image (> 10 MB) or large photo (> 2.5 MB), decode & compress first
      let candidate = file;
      if (isLikelyImage && file.size > 0) {
        const decodeCheck = await verifyImageDecodable(file);
        if (!decodeCheck.ok) {
          setValidationError(decodeCheck.error);
          return false;
        }
        if (file.size > 2.5 * 1024 * 1024) {
          candidate = await compressImageIfLarge(file);
        }
      } else if (!initialCheck.ok) {
        setValidationError(initialCheck.error);
        return false;
      }

      const finalCheck = validateClientFile(candidate, 'vision');
      if (!finalCheck.ok) {
        setValidationError(finalCheck.error);
        return false;
      }

      if (finalCheck.modality === 'image' || finalCheck.modality === 'video') {
        setSelectedFile(candidate, finalCheck.modality);
        return true;
      }
      return false;
    } catch {
      setValidationError(
        'Could not process the selected file. Please try another JPG, PNG, WebP, or MP4 file.',
      );
      return false;
    } finally {
      setIsPreparingFile(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input immediately so re-selecting the exact same image always triggers onChange
    e.target.value = '';
    if (!file) return;
    await processIncomingMediaFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processIncomingMediaFile(file);
    }
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    setValidationError(null);
    if (
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraError(
        'Camera capture is not supported in this browser. Please upload a screenshot or image file instead.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 0);
    } catch {
      setCameraError(
        'Could not open the camera (permission denied or unavailable). Please upload a photo or screenshot instead.',
      );
    }
  };

  const handleCapturePhoto = () => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      setCameraError('Camera preview is still loading. Please try again.');
      return;
    }

    const canvas = document.createElement('canvas');
    const maxDim = 1600;
    const scale = Math.min(
      1,
      maxDim / Math.max(videoEl.videoWidth, videoEl.videoHeight),
    );
    canvas.width = Math.round(videoEl.videoWidth * scale);
    canvas.height = Math.round(videoEl.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        stopCameraStream();
        if (!blob) {
          setCameraError(
            'Could not capture photo. Please try uploading instead.',
          );
          return;
        }
        const photoFile = new File([blob], 'camera-capture.jpg', {
          type: 'image/jpeg',
        });
        const check = validateClientFile(photoFile, 'vision');
        if (!check.ok) {
          setValidationError(check.error);
          return;
        }
        setSelectedFile(photoFile, 'image');
      },
      'image/jpeg',
      0.88,
    );
  };

  const handleClear = () => {
    setSelectedFile(null, null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isPreparingFile) return;
    setValidationError(null);

    if (!mediaFile || !mediaModality) {
      setValidationError(
        'Please upload a screenshot, photo, or short video clip first.',
      );
      return;
    }
    if (!consent) {
      setValidationError(
        'Please tick the consent box before sending your media for AI safety analysis.',
      );
      return;
    }

    onSubmit({
      modality: mediaModality,
      text: note.trim(),
      file: mediaFile,
      consent: true,
    });
  };

  const submitLabel = disabled
    ? mediaModality === 'video'
      ? 'Analyzing Video...'
      : 'Analyzing Image...'
    : mediaModality === 'image'
      ? 'Analyze Image'
      : mediaModality === 'video'
        ? 'Analyze Video'
        : 'Analyze Image';

  return (
    <form
      onSubmit={handleAnalyze}
      className="space-y-6"
      noValidate
      data-testid="vision-guard-form"
    >
      <div>
        <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Vision Guard
        </h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
          Upload a screenshot of a WhatsApp threat, a fake arrest warrant or CBI
          letter, or a short video clip (JPG, JPEG, PNG, WebP, MP4, WebM, MOV ·
          up to 10 MB; large images are automatically optimized).
        </p>
      </div>

      {/* Upload & Camera Controls */}
      <div className="grid gap-4 md:grid-cols-2">
        <div
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          data-testid="vision-dropzone"
          className={`flex flex-col justify-between rounded-2xl border-2 border-dashed p-5 transition-colors ${
            isDragging
              ? 'border-[var(--brand-orange)] bg-[var(--brand-orange)]/10'
              : 'border-[var(--border-subtle)] bg-[var(--bg-milk)]'
          }`}
        >
          <div>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Drag &amp; Drop or Browse Files
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Supported images: JPG, JPEG, PNG, WebP · Short videos: MP4, WebM,
              MOV · Up to 10 MB.
            </p>
          </div>
          <div className="mt-4">
            <input
              ref={fileInputRef}
              id="vision-file-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov,.3gp"
              onChange={handleFileChange}
              disabled={disabled || isPreparingFile}
              className="sr-only"
            />
            <label
              htmlFor="vision-file-upload"
              className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--text-primary)] px-4 py-3 text-sm font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90 ${
                disabled || isPreparingFile
                  ? 'pointer-events-none opacity-50'
                  : ''
              }`}
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isPreparingFile
                  ? 'Preparing File...'
                  : mediaFile
                    ? mediaModality === 'image'
                      ? 'Replace Image'
                      : 'Replace File'
                    : 'Browse Files'}
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-5">
          <div>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Optional: Take Photo of Another Screen or Letter
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Uses your camera only after you grant permission. No face
              identification is performed.
            </p>
          </div>
          <div className="mt-4">
            {!cameraOpen ? (
              <button
                type="button"
                onClick={handleOpenCamera}
                disabled={disabled || isPreparingFile}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Open Camera Capture</span>
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--brand-orange)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--brand-orange-hover)]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Capture Photo</span>
                </button>
                <button
                  type="button"
                  onClick={stopCameraStream}
                  aria-label="Close camera"
                  className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          {cameraError && (
            <p
              role="alert"
              className="mt-3 text-xs font-medium text-[var(--status-danger)]"
            >
              {cameraError}
            </p>
          )}
        </div>
      </div>

      {/* Live Camera Viewfinder */}
      {cameraOpen && (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            className="max-h-72 w-full object-contain"
          />
        </div>
      )}

      {/* Actual Media Preview (stays visible during loading, error, and results) */}
      {mediaFile && previewUrl && mediaModality && (
        <div
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-5"
          data-testid="vision-media-preview"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                {mediaFile.name}
              </p>
              <p className="font-mono-tabular mt-0.5 text-xs text-[var(--text-secondary)]">
                {mediaModality.toUpperCase()} · {formatBytes(mediaFile.size)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled || isPreparingFile}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-milk)] disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {mediaModality === 'image' ? 'Replace Image' : 'Replace File'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={disabled || isPreparingFile}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {mediaModality === 'image' ? 'Remove Image' : 'Remove'}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {mediaModality === 'image' ? (
              <img
                src={previewUrl}
                alt="Preview of uploaded screenshot or document for scam analysis"
                className="max-h-80 w-full object-contain"
              />
            ) : (
              <video
                controls
                src={previewUrl}
                className="max-h-80 w-full"
                aria-label="Uploaded short video preview"
              />
            )}
          </div>
        </div>
      )}

      {/* Optional context */}
      <div>
        <label
          htmlFor="vision-context-note"
          className="block text-sm font-semibold text-[var(--text-primary)]"
        >
          Optional context (who sent this image or video?)
        </label>
        <input
          id="vision-context-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          disabled={disabled}
          placeholder="Example: Received this 'arrest warrant' on WhatsApp while someone was on video call."
          className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
        />
      </div>

      {/* Honesty & Consent */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-4">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          <strong className="font-semibold text-[var(--text-primary)]">
            {MEDIA_AUTHENTICITY_UNVERIFIED_TEXT}
          </strong>{' '}
          Vision Guard examines coercive language, claimed authority, payment
          demands, and purported legal notices. It does not identify faces, judge
          a person by appearance or uniform, or prove whether an image or video
          is a deepfake.
        </p>

        <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              if (e.target.checked) setValidationError(null);
            }}
            disabled={disabled}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand-orange)]"
          />
          <span className="text-sm font-medium text-[var(--text-primary)]">
            I consent to send this image or short video to FraudShield AI’s
            server and Google Gemini API for digital arrest scam analysis.
          </span>
        </label>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{validationError}</span>
          </div>
          <button
            type="button"
            onClick={onSwitchToText}
            className="inline-flex w-fit items-center gap-1.5 text-xs font-bold underline"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Describe what you saw in Text Analysis instead</span>
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={disabled || isPreparingFile}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-6 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-orange-hover)] disabled:opacity-50"
        >
          <span>{submitLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="text-xs text-[var(--text-secondary)]">
          Images auto-optimized near 3 MB · Never share OTPs, PINs, or Aadhaar
          photos
        </span>
      </div>
    </form>
  );
}
