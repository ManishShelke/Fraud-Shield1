import { AlertCircle, FileText, RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorStateProps {
  message: string;
  retryable?: boolean;
  onRetry?: () => void;
  onReset: () => void;
  onSwitchToText?: () => void;
  onOpenHelp: () => void;
}

export function ErrorState({
  message,
  retryable = true,
  onRetry,
  onReset,
  onSwitchToText,
  onOpenHelp,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-3xl border border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] p-6 sm:p-8"
    >
      <div className="flex items-start gap-3.5">
        <AlertCircle
          className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-danger)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-bold text-[var(--status-danger)]">
            Could not complete safety analysis
          </h3>
          <p className="mt-2 text-base text-[var(--text-primary)]">{message}</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            If someone is pressuring you to pay money or stay on a video call,
            do not wait for this check—open Emergency Shield right now.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {retryable && onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--text-primary)] px-4 py-2.5 text-sm font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <span>Edit Input</span>
            </button>

            {onSwitchToText && (
              <button
                type="button"
                onClick={onSwitchToText}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Describe in Text Instead</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--brand-orange-hover)]"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Emergency Shield</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
