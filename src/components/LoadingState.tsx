import { Loader2, ShieldAlert, X } from 'lucide-react';
import type { InputModality } from '../types/analysis';

interface LoadingStateProps {
  modality: InputModality;
  onCancel: () => void;
  onOpenHelp: () => void;
}

const MODALITY_LABELS: Record<InputModality, string> = {
  text: 'conversation text',
  audio: 'audio recording',
  image: 'image or screenshot',
  video: 'short video clip',
};

export function LoadingState({
  modality,
  onCancel,
  onOpenHelp,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
    >
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-orange)] text-[var(--text-primary)]">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
              Analyzing your {MODALITY_LABELS[modality]}…
            </h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Checking for authority impersonation, arrest threats, secrecy,
              isolation, and financial coercion using Gemini AI and our Hook
              Intervention Engine.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Cancel Analysis</span>
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-[var(--bg-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          On a stressful call right now? You do not have to wait for AI analysis
          to protect yourself.
        </p>
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--text-primary)] px-4 py-2 text-sm font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90"
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>Open Emergency Shield</span>
        </button>
      </div>
    </div>
  );
}
