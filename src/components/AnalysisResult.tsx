import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  PhoneCall,
  RotateCcw,
  Share2,
  ShieldAlert,
  Square,
  Volume2,
} from 'lucide-react';
import {
  OFFICIAL_RESOURCES,
  buildSpeechAdviceText,
  buildTrustedPersonMessage,
} from '../lib/safety-guidance';
import type { AnalysisResult as AnalysisResultType } from '../types/analysis';
import { EvidenceCard } from './EvidenceCard';
import { RiskIndicator } from './RiskIndicator';

interface AnalysisResultProps {
  result: AnalysisResultType;
  onAnalyzeAgain: () => void;
  onOpenEmergencyShield: () => void;
}

export function AnalysisResult({
  result,
  onAnalyzeAgain,
  onOpenEmergencyShield,
}: AnalysisResultProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeech = () => {
    setSpeechNotice(null);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice(
        'Voice readout is not supported in this browser. Please read the protective steps below.',
      );
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      buildSpeechAdviceText(result),
    );
    utterance.lang = 'en-IN';
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeechNotice(
        'Could not play voice guidance on this device. All steps remain visible below.',
      );
    };
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleContactTrustedPerson = async () => {
    const message = buildTrustedPersonMessage(result);
    setShareFeedback(null);

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'FraudShield AI — Help Me Verify a Suspicious Call',
          text: message,
        });
        setShareFeedback('Shared safety message using your device share sheet.');
        return;
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }

    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        window.isSecureContext
      ) {
        await navigator.clipboard.writeText(message);
        setShareFeedback(
          'Safety message copied to clipboard. Paste it into WhatsApp or SMS to a trusted family member.',
        );
        return;
      }
    } catch {
      // Try textarea selection fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = message;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) {
        setShareFeedback(
          'Safety message copied to clipboard. Paste it into WhatsApp or SMS to a trusted family member.',
        );
        return;
      }
    } catch {
      // Manual fallback below
    }

    setShareFeedback(
      'Please call a trusted family member on a number you already know and tell them you paused a suspicious call.',
    );
  };

  return (
    <section
      aria-label="Safety analysis results"
      className="space-y-6"
      data-testid="analysis-results"
    >
      {/* Risk Banner + Immediate Action + Rationale */}
      <RiskIndicator
        riskLevel={result.riskLevel}
        riskLabel={result.riskLabel}
        immediateAction={result.immediateAction}
        riskRationale={result.riskRationale}
      />

      {/* Primary Action Strip: Voice, Share with Trusted Person, Analyze Again */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleToggleSpeech}
          className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--text-primary)] px-5 py-3 text-sm font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90"
        >
          {isSpeaking ? (
            <>
              <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Stop Voice Advice</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Listen to Safety Advice</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleContactTrustedPerson}
          className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-orange-hover)]"
        >
          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Contact Trusted Person</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
              window.speechSynthesis.cancel();
            }
            onAnalyzeAgain();
          }}
          className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {result.modality === 'image'
              ? 'Analyze Another Image'
              : result.modality === 'video'
                ? 'Analyze Another Video'
                : result.modality === 'audio'
                  ? 'Analyze Another Audio'
                  : 'Analyze Again'}
          </span>
        </button>
      </div>

      {speechNotice && (
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          {speechNotice}
        </p>
      )}

      {shareFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-2xl border border-[var(--status-success)]/30 bg-[var(--status-success-bg)] p-4 text-sm font-medium text-[var(--status-success)]"
        >
          <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{shareFeedback}</span>
        </div>
      )}

      {/* Plain-English Explanation + Key Extracted Claims */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
          <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Plain-English Explanation
          </h3>
          <p className="mt-2.5 text-base leading-relaxed text-[var(--text-primary)]">
            {result.summary}
          </p>

          {result.observedContent && (
            <div className="mt-5 rounded-2xl bg-[var(--bg-milk)] p-4">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                {result.modality === 'audio'
                  ? 'Observed spoken content from your audio'
                  : result.modality === 'video'
                    ? 'Observed speech & visible text from your video'
                    : 'Observed visible text from your image'}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
                “{result.observedContent}”
              </p>
            </div>
          )}

          <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              Recommended Protective Steps
            </h4>
            <ol className="mt-3 space-y-2.5">
              {result.recommendedActions.map((action, idx) => (
                <li
                  key={action}
                  className="flex items-start gap-3 text-sm leading-relaxed text-[var(--text-primary)]"
                >
                  <span className="font-mono-tabular font-bold text-[var(--brand-orange)]">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{action}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Structured Details Column */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Observed Claims & Demands
            </h3>

            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                  Claimed Impersonated Authority
                </dt>
                <dd className="mt-1 font-semibold text-[var(--text-primary)]">
                  {result.claimedAuthority || 'None observed in this sample'}
                </dd>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3">
                <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                  Potentially Requested Money
                </dt>
                <dd className="mt-1 font-semibold text-[var(--text-primary)]">
                  {result.requestedMoney || 'None observed in this sample'}
                </dd>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3">
                <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                  Requested Sensitive Information
                </dt>
                <dd className="mt-1 font-semibold text-[var(--text-primary)]">
                  {result.requestedSensitiveData.length > 0
                    ? result.requestedSensitiveData.join(' · ')
                    : 'None observed in this sample'}
                </dd>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3">
                <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                  Media Authenticity Status
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">
                  <strong className="font-bold">Unverified:</strong>{' '}
                  {result.mediaAuthenticity.explanation}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Observed Warning Signs / Findings */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Observed Warning Signs ({result.findings.length})
          </h3>
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Input type: {result.modality} · Only directly observed cues are
            listed
          </span>
        </div>

        {result.findings.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]">
            No specific digital arrest manipulation cues were extracted from the
            supplied sample. Remember: AI cannot guarantee that an unknown
            caller or message is genuine.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {result.findings.map((finding, idx) => (
              <EvidenceCard
                key={`${finding.category}-${idx}`}
                finding={finding}
                index={idx}
              />
            ))}
          </div>
        )}
      </div>

      {/* Emergency Help Strip */}
      <div className="rounded-3xl bg-[var(--brand-orange)] p-6 text-[var(--text-primary)] sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h3 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
              Need immediate help or already transferred money?
            </h3>
            <p className="mt-1.5 text-sm font-medium leading-relaxed text-[var(--text-primary)]/90 sm:text-base">
              Contact your bank immediately to block transfers, dial{' '}
              <strong>1930</strong> (National Financial Cybercrime Helpline),
              and report at <strong>cybercrime.gov.in</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={OFFICIAL_RESOURCES.helplineTelHref}
              className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--text-primary)] px-5 py-3 text-sm font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90"
            >
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Call 1930</span>
            </a>

            <a
              href={OFFICIAL_RESOURCES.cybercrimePortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--bg-milk)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-white"
            >
              <span>cybercrime.gov.in</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onOpenEmergencyShield}
              className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--text-primary)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--text-primary)]/10"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Full Emergency Shield</span>
            </button>
          </div>
        </div>
      </div>

      {/* Analysis Limitations */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5">
        <h3 className="text-sm font-bold text-[var(--text-primary)]">
          Analysis Limitations
        </h3>
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          {result.limitations.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
