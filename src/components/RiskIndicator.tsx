import {
  AlertTriangle,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { RISK_LEVEL_META, type RiskLevel } from '../types/analysis';

interface RiskIndicatorProps {
  riskLevel: RiskLevel;
  riskLabel: string;
  immediateAction: string;
  riskRationale: string;
}

export function RiskIndicator({
  riskLevel,
  riskLabel,
  immediateAction,
  riskRationale,
}: RiskIndicatorProps) {
  const meta = RISK_LEVEL_META[riskLevel];

  const stylesByRisk: Record<
    RiskLevel,
    {
      container: string;
      iconWrap: string;
      title: string;
      Icon: typeof ShieldAlert;
    }
  > = {
    high: {
      container:
        'border-[var(--status-danger)]/35 bg-[var(--status-danger-bg)]',
      iconWrap: 'bg-[var(--status-danger)] text-white',
      title: 'text-[var(--status-danger)]',
      Icon: ShieldAlert,
    },
    caution: {
      container:
        'border-[var(--status-caution)]/35 bg-[var(--status-caution-bg)]',
      iconWrap: 'bg-[var(--brand-orange)] text-[var(--text-primary)]',
      title: 'text-[var(--status-caution)]',
      Icon: AlertTriangle,
    },
    no_clear_indicators: {
      container:
        'border-[var(--status-success)]/30 bg-[var(--status-success-bg)]',
      iconWrap: 'bg-[var(--status-success)] text-white',
      title: 'text-[var(--status-success)]',
      Icon: ShieldCheck,
    },
    inconclusive: {
      container: 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]',
      iconWrap: 'bg-[var(--text-primary)] text-[var(--bg-milk)]',
      title: 'text-[var(--text-primary)]',
      Icon: HelpCircle,
    },
  };

  const { container, iconWrap, title, Icon } = stylesByRisk[riskLevel];

  return (
    <div className={`rounded-3xl border p-6 sm:p-8 ${container}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${iconWrap}`}
        >
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            Hook Intervention Assessment
          </p>
          <h2
            className={`font-display mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl ${title}`}
          >
            {riskLabel}
          </h2>
          <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">
            {meta.subtitle}
          </p>

          <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <p className="text-xs font-bold text-[var(--text-secondary)]">
              Immediate recommended action
            </p>
            <p className="mt-1.5 text-base font-bold leading-relaxed text-[var(--text-primary)] sm:text-lg">
              {immediateAction}
            </p>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">
              Why this risk level was assigned:
            </strong>{' '}
            {riskRationale}
          </p>
        </div>
      </div>
    </div>
  );
}
