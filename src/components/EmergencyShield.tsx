import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  PhoneCall,
  Share2,
  Square,
  Volume2,
} from 'lucide-react';
import {
  EMERGENCY_STEPS,
  INDIA_LEGAL_FACT,
  MONEY_ALREADY_TRANSFERRED_GUIDANCE,
  OFFICIAL_RESOURCES,
  buildSpeechAdviceText,
  buildTrustedPersonMessage,
} from '../lib/safety-guidance';

interface EmergencyShieldProps {
  onBackToCheck: () => void;
}

export function EmergencyShield({ onBackToCheck }: EmergencyShieldProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [trustedMessage, setTrustedMessage] = useState(() =>
    buildTrustedPersonMessage(),
  );
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeech = () => {
    setSpeechNote(null);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNote(
        'Voice playback is not supported in this browser. Follow the numbered steps below.',
      );
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(buildSpeechAdviceText());
    utterance.lang = 'en-IN';
    utterance.rate = 0.92;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeechNote('Could not start voice playback on this device.');
    };
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopyMessage = async () => {
    setShareStatus(null);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(trustedMessage);
        setShareStatus(
          'Copied! Paste this message into WhatsApp or SMS to a trusted family member or friend.',
        );
        return;
      }
    } catch {
      // Try textarea selection copy fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = trustedMessage;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) {
        setShareStatus(
          'Copied! Paste this message into WhatsApp or SMS to a trusted family member or friend.',
        );
        return;
      }
    } catch {
      // Manual fallback below
    }

    setShareStatus(
      'Select the message text above to copy it, or call your trusted contact directly.',
    );
  };

  const handleShareMessage = async () => {
    setShareStatus(null);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Please help me verify a suspicious call',
          text: trustedMessage,
        });
        setShareStatus('Opened your device share menu.');
        return;
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }
    await handleCopyMessage();
  };

  return (
    <section
      aria-label="Emergency Shield immediate assistance"
      className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10"
    >
      <button
        type="button"
        onClick={onBackToCheck}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Safety Check</span>
      </button>

      {/* Immediate Orange Calm Banner */}
      <div className="mt-4 rounded-3xl bg-[var(--brand-orange)] p-6 text-[var(--text-primary)] sm:p-8 lg:p-10">
        <p className="text-xs font-bold text-[var(--text-primary)]/80">
          Emergency Shield · Immediate protection without waiting for AI
        </p>
        <h1
          className="font-display mt-2 font-extrabold tracking-tight text-[var(--text-primary)]"
          style={{ fontSize: 'clamp(2rem, 3.8vw, 3.1rem)', lineHeight: 1.08 }}
        >
          Pause. Take a breath. You are not under digital arrest.
        </h1>
        <p className="mt-3 max-w-3xl text-base font-semibold leading-relaxed text-[var(--text-primary)]/95 sm:text-lg">
          {INDIA_LEGAL_FACT}
        </p>

        {/* Functional Immediate Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={OFFICIAL_RESOURCES.helplineTelHref}
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--text-primary)] px-5 py-3 text-base font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90"
          >
            <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Call 1930 (Helpline)</span>
          </a>

          <a
            href={OFFICIAL_RESOURCES.cybercrimePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--bg-milk)] px-5 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-white"
          >
            <span>Open cybercrime.gov.in</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={handleToggleSpeech}
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--text-primary)] bg-transparent px-5 py-3 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--text-primary)]/10"
          >
            {isSpeaking ? (
              <>
                <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Stop Voice Guide</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Listen to Safety Steps</span>
              </>
            )}
          </button>
        </div>

        {speechNote && (
          <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
            {speechNote}
          </p>
        )}
      </div>

      {/* 6 Practical Numbered Steps */}
      <div className="mt-8">
        <h2 className="font-display text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
          Do these 6 steps right now
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {EMERGENCY_STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
            >
              <p className="font-mono-tabular text-sm font-bold text-[var(--brand-orange)]">
                Step {step.number}
              </p>
              <h3 className="font-display mt-1 text-lg font-bold text-[var(--text-primary)]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Money Already Transferred Alert */}
      <div className="mt-8 rounded-3xl border border-[var(--status-danger)]/35 bg-[var(--status-danger-bg)] p-6 sm:p-8">
        <h2 className="font-display text-xl font-extrabold text-[var(--status-danger)] sm:text-2xl">
          Already transferred money or shared banking details?
        </h2>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-primary)]">
          {MONEY_ALREADY_TRANSFERRED_GUIDANCE}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            href={OFFICIAL_RESOURCES.helplineTelHref}
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--status-danger)] px-5 py-3 text-sm font-bold text-white hover:opacity-95"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Dial 1930 Immediately</span>
          </a>
          <a
            href={OFFICIAL_RESOURCES.cybercrimePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--status-danger)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-bold text-[var(--status-danger)] hover:bg-white"
          >
            <span>Report on cybercrime.gov.in</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
          <a
            href={OFFICIAL_RESOURCES.mhaAdvisoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <span>Read MHA Official Advisory</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Contact a Trusted Person */}
      <div className="mt-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <h2 className="font-display text-xl font-extrabold text-[var(--text-primary)] sm:text-2xl">
          Message a trusted family member or friend
        </h2>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Scammers try to keep you isolated. Share or copy this note and send it
          to someone you already know and trust.
        </p>

        <label htmlFor="trusted-person-message" className="sr-only">
          Trusted person safety message
        </label>
        <textarea
          id="trusted-person-message"
          rows={3}
          value={trustedMessage}
          onChange={(e) => setTrustedMessage(e.target.value)}
          className="mt-4 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] p-4 text-base text-[var(--text-primary)]"
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleShareMessage}
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--brand-orange-hover)]"
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Share Safety Message</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-milk)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Copy Message</span>
          </button>
        </div>

        {shareStatus && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-start gap-2 rounded-xl bg-[var(--status-success-bg)] p-3.5 text-sm font-medium text-[var(--status-success)]"
          >
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{shareStatus}</span>
          </div>
        )}

        <p className="mt-5 text-xs text-[var(--text-secondary)]">
          Transparency notice: FraudShield AI does not automatically contact
          anyone, submit official reports, or block phone calls on your device.
          All actions happen only when you choose them.
        </p>
      </div>
    </section>
  );
}
