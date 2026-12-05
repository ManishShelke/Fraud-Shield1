import {
  FINDING_CATEGORY_LABELS,
  type HookFinding,
} from '../types/analysis';

interface EvidenceCardProps {
  finding: HookFinding;
  index: number;
}

const SEVERITY_TEXT: Record<HookFinding['severity'], { label: string; color: string }> = {
  high: { label: 'High severity', color: 'text-[var(--status-danger)]' },
  medium: { label: 'Medium severity', color: 'text-[var(--status-caution)]' },
  low: { label: 'Low severity', color: 'text-[var(--text-secondary)]' },
};

export function EvidenceCard({ finding, index }: EvidenceCardProps) {
  const severity = SEVERITY_TEXT[finding.severity];
  const categoryLabel =
    FINDING_CATEGORY_LABELS[finding.category] || finding.category;

  return (
    <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-lg font-bold text-[var(--text-primary)]">
          {String(index + 1).padStart(2, '0')}. {categoryLabel}
        </h4>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className={severity.color}>{severity.label}</span>
          <span aria-hidden="true" className="text-[var(--text-secondary)]">
            ·
          </span>
          <span className="text-[var(--text-secondary)]">
            Source: {finding.source}
          </span>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-[var(--bg-milk)] p-3.5">
        <p className="text-xs font-semibold text-[var(--text-secondary)]">
          Observed evidence
        </p>
        <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
          “{finding.evidence}”
        </p>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
        {finding.explanation}
      </p>
    </article>
  );
}
