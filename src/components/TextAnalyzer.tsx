import { useState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { MAX_TEXT_LENGTH, MIN_TEXT_LENGTH } from '../lib/validation';
import type { AnalyzeSubmission } from './AudioRecorder';

interface TextAnalyzerProps {
  disabled: boolean;
  onSubmit: (payload: AnalyzeSubmission) => void;
}

export function TextAnalyzer({ disabled, onSubmit }: TextAnalyzerProps) {
  const [text, setText] = useState('');
  const [consent, setConsent] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmed = text.trim();
    if (trimmed.length < MIN_TEXT_LENGTH) {
      setValidationError(
        'Please write or paste at least one short sentence describing what the caller said or sent.',
      );
      return;
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      setValidationError(
        `Please keep your text under ${MAX_TEXT_LENGTH.toLocaleString()} characters.`,
      );
      return;
    }
    if (!consent) {
      setValidationError(
        'Please tick the consent box before sending your text for AI safety analysis.',
      );
      return;
    }

    onSubmit({
      modality: 'text',
      text: trimmed,
      consent: true,
    });
  };

  return (
    <form onSubmit={handleAnalyze} className="space-y-5" noValidate>
      <div>
        <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Describe What Happened
        </h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
          Paste a suspicious WhatsApp/SMS message or describe in your own words
          what the caller threatened or asked you to do.
        </p>
      </div>

      {/* Accessible large textarea */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="scam-text-input"
            className="text-sm font-bold text-[var(--text-primary)]"
          >
            Suspicious conversation or message
          </label>
          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
            {text.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()}
          </span>
        </div>

        <textarea
          id="scam-text-input"
          rows={6}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (validationError) setValidationError(null);
          }}
          maxLength={MAX_TEXT_LENGTH}
          disabled={disabled}
          placeholder="Example: A person claiming to be from Mumbai Police called on WhatsApp video, said an arrest warrant is out for me, told me not to inform my family, and asked me to transfer money to verify my bank account..."
          className="mt-2 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-base leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
        />

        <p className="mt-2 text-xs font-medium text-[var(--text-secondary)]">
          Safety reminder: Do not type real OTPs, bank PINs, passwords, full
          bank account numbers, or Aadhaar numbers.
        </p>
      </div>

      {/* Explicit Consent */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-4">
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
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
            I consent to send this text to FraudShield AI’s server and Google
            Gemini API for digital arrest scam analysis. Nothing is saved to a
            database.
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
          disabled={disabled}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-6 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-orange-hover)] disabled:opacity-50"
        >
          <span>Analyze Text</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        {text.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setText('');
              setValidationError(null);
            }}
            disabled={disabled}
            className="min-h-[44px] px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            Clear text
          </button>
        )}
      </div>
    </form>
  );
}
