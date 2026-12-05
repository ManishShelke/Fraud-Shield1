import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Mic,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  detectBrowserRecorderSupport,
  formatBytes,
  formatDuration,
  getExtensionForMime,
  validateClientFile,
} from '../lib/media-utils';

export interface AnalyzeSubmission {
  modality: 'text' | 'audio' | 'image' | 'video';
  text: string;
  file?: File;
  consent: boolean;
}

interface AudioRecorderProps {
  disabled: boolean;
  onSubmit: (payload: AnalyzeSubmission) => void;
  onSwitchToText: () => void;
}

const RECOMMENDED_MAX_SECONDS = 30;
const HARD_MAX_SECONDS = 45;

export function AudioRecorder({
  disabled,
  onSubmit,
  onSwitchToText,
}: AudioRecorderProps) {
  const [recorderSupport] = useState(() => detectBrowserRecorderSupport());
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState<number>(0);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(
    null,
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Real measured Web Audio API waveform refs (active strictly during live recording)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const stopAudioVisualsAndTracks = () => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      stopAudioVisualsAndTracks();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const replaceAudioFile = (file: File | null, durationSec = 0) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setAudioFile(file);
    setRecordedDuration(durationSec);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setValidationError(null);
  };

  const drawLiveWaveform = (analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.fftSize;
    const dataArray = new Uint8Array(bufferLength);

    const renderFrame = () => {
      animationFrameRef.current = requestAnimationFrame(renderFrame);
      analyser.getByteTimeDomainData(dataArray);

      const width = canvas.width;
      const height = canvas.height;
      ctx.fillStyle = '#FDFDF1';
      ctx.fillRect(0, 0, width, height);

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#EC5E27';
      ctx.beginPath();

      const sliceWidth = width / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * height) / 2;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }
      ctx.lineTo(width, height / 2);
      ctx.stroke();
    };

    renderFrame();
  };

  const handleStartRecording = async () => {
    setValidationError(null);
    setMicPermissionError(null);

    if (!recorderSupport.supported || !recorderSupport.mimeType) {
      setMicPermissionError(
        recorderSupport.reason ||
          'Browser recording is unavailable. Please upload an audio file or use Text Check.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = recorderSupport.mimeType;
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      // Attach real AudioContext AnalyserNode for live measured mic waveform
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          audioContextRef.current = audioCtx;
          window.setTimeout(() => drawLiveWaveform(analyser), 0);
        }
      } catch {
        // Waveform visualization is optional if AudioContext is restricted
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = Math.max(
          1,
          Math.round((Date.now() - startTimeRef.current) / 1000),
        );
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const ext = getExtensionForMime(mimeType);
        const recordedFile = new File(
          [blob],
          `recorded-call-sample.${ext}`,
          { type: mimeType },
        );

        stopAudioVisualsAndTracks();
        setIsRecording(false);
        setElapsedSeconds(0);

        const check = validateClientFile(recordedFile, 'audio');
        if (!check.ok) {
          setValidationError(check.error);
          return;
        }
        replaceAudioFile(recordedFile, elapsed);
      };

      recorder.onerror = () => {
        stopAudioVisualsAndTracks();
        setIsRecording(false);
        setElapsedSeconds(0);
        setMicPermissionError(
          'Recording stopped unexpectedly. Please try again, upload an audio file, or describe the call in Text Check.',
        );
      };

      startTimeRef.current = Date.now();
      setElapsedSeconds(0);
      setIsRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSeconds(secs);
        if (secs >= HARD_MAX_SECONDS && recorder.state === 'recording') {
          recorder.stop();
        }
      }, 250);
    } catch (err: unknown) {
      stopAudioVisualsAndTracks();
      setIsRecording(false);
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermissionError(
          'Microphone permission was denied. Allow microphone access in your browser settings, or upload an existing audio clip or describe the call in Text Check.',
        );
      } else if (name === 'NotFoundError') {
        setMicPermissionError(
          'No microphone was detected on this device. You can still upload an audio file or use Text Check.',
        );
      } else {
        setMicPermissionError(
          'Could not access the microphone. Please upload an audio file or describe what happened in Text Check.',
        );
      }
    }
  };

  const handleStopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === 'recording'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const processIncomingAudioFile = (file: File) => {
    setMicPermissionError(null);
    const check = validateClientFile(file, 'audio');
    if (!check.ok) {
      setValidationError(check.error);
      return;
    }
    replaceAudioFile(file, 0);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processIncomingAudioFile(file);
    if (!validateClientFile(file, 'audio').ok) {
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (disabled || isRecording) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processIncomingAudioFile(file);
    }
  };

  const handleClear = () => {
    replaceAudioFile(null, 0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (isRecording) {
      setValidationError('Please stop recording before starting analysis.');
      return;
    }
    if (!audioFile) {
      setValidationError(
        'Please record a short audio clip or upload an audio file first.',
      );
      return;
    }
    if (!consent) {
      setValidationError(
        'Please tick the consent box before sending your audio for AI safety analysis.',
      );
      return;
    }

    onSubmit({
      modality: 'audio',
      text: note.trim(),
      file: audioFile,
      consent: true,
    });
  };

  return (
    <form onSubmit={handleAnalyze} className="space-y-6" noValidate>
      <div>
        <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Audio Guard
        </h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
          Record a 10–30 second clip of a suspicious speakerphone call or voice
          note, or upload an audio file (MP3, WAV, M4A, WebM, OGG, AAC · up to
          10 MB).
        </p>
      </div>

      {/* Microphone Recorder & Upload Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Live Microphone Recording Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-5">
          <div>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Option 1: Record with Microphone
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Recommended: 10–30 seconds (stops automatically at 45s to stay
              within the 3 MB upload limit).
            </p>
          </div>

          {!recorderSupport.supported ? (
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-sm text-[var(--text-secondary)]">
              <p>{recorderSupport.reason}</p>
              <button
                type="button"
                onClick={onSwitchToText}
                className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--text-primary)] underline"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Use Text Analysis instead</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {isRecording && (
                <div className="rounded-xl border border-[var(--brand-orange)] bg-[var(--bg-surface)] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                    <span>Recording live microphone input</span>
                    <span className="font-mono-tabular text-sm font-bold text-[var(--brand-orange)]">
                      {formatDuration(elapsedSeconds)} /{' '}
                      {formatDuration(RECOMMENDED_MAX_SECONDS)} rec.
                    </span>
                  </div>
                  <canvas
                    ref={canvasRef}
                    width={360}
                    height={56}
                    aria-label="Live measured microphone audio level"
                    className="h-14 w-full rounded-lg border border-[var(--border-subtle)]"
                  />
                </div>
              )}

              {!isRecording ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleStartRecording}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--text-primary)] px-4 py-3 text-sm font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {audioFile ? 'Record New Clip' : 'Start Microphone Recording'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--status-danger)] px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-95"
                >
                  <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Stop Recording ({formatDuration(elapsedSeconds)})</span>
                </button>
              )}
            </div>
          )}

          {micPermissionError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]"
            >
              <p className="font-medium">{micPermissionError}</p>
              <button
                type="button"
                onClick={onSwitchToText}
                className="mt-1.5 font-bold underline"
              >
                Switch to Describe What Happened
              </button>
            </div>
          )}
        </div>

        {/* Audio File Upload Card */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-5"
        >
          <div>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Option 2: Upload or Drop an Audio File
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Supported formats: MP3, WAV, M4A, WebM, OGG, AAC, FLAC, AMR · Max
              10 MB.
            </p>
          </div>

          <div className="mt-4">
            <input
              ref={fileInputRef}
              id="audio-file-upload"
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg,.opus,.aac,.flac,.amr"
              onChange={handleFileChange}
              disabled={disabled || isRecording}
              className="sr-only"
            />
            <label
              htmlFor="audio-file-upload"
              className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
                disabled || isRecording ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{audioFile ? 'Replace Audio File' : 'Choose Audio File'}</span>
            </label>
          </div>
        </div>
      </div>

      {/* Audio Playback Preview */}
      {audioFile && previewUrl && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                {audioFile.name}
              </p>
              <p className="font-mono-tabular mt-0.5 text-xs text-[var(--text-secondary)]">
                {formatBytes(audioFile.size)}
                {recordedDuration > 0
                  ? ` · ${formatDuration(recordedDuration)} recorded`
                  : ''}
                {audioFile.type ? ` · ${audioFile.type.split(';')[0]}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClear}
              disabled={disabled}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
          <audio
            controls
            src={previewUrl}
            className="mt-3 w-full"
            aria-label="Audio playback preview"
          />
        </div>
      )}

      {/* Optional brief context */}
      <div>
        <label
          htmlFor="audio-context-note"
          className="block text-sm font-semibold text-[var(--text-primary)]"
        >
          Optional context (what happened before this clip?)
        </label>
        <input
          id="audio-context-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          disabled={disabled}
          placeholder="Example: Caller contacted me on WhatsApp video claiming a parcel had illegal items."
          className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
        />
      </div>

      {/* Transparency & Consent */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-4">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Honest limitation: Audio Guard analyzes spoken threats, claimed
          authority, secrecy, and payment demands. It does not claim to detect
          cloned or AI-generated voices. Never include OTPs, PINs, passwords, or
          Aadhaar numbers.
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
            I consent to send this audio clip to FraudShield AI’s server and
            Google Gemini API for digital arrest scam analysis. I understand
            media authenticity is not verified.
          </span>
        </label>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={disabled || isRecording}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-6 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-orange-hover)] disabled:opacity-50"
        >
          <span>Analyze Audio</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="text-xs text-[var(--text-secondary)]">
          Max upload size: 10 MB · No audio saved in a database
        </span>
      </div>
    </form>
  );
}
