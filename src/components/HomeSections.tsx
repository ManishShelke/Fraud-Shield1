import { ExternalLink, PhoneCall, ShieldAlert } from 'lucide-react';
import { OFFICIAL_RESOURCES } from '../lib/safety-guidance';
import { FraudAwarenessSection } from './FraudAwarenessSection';

interface HomeSectionsProps {
  onOpenHelp: () => void;
}

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Provide suspicious content',
    description:
      'Record a short audio snippet, upload a WhatsApp screenshot or fake warrant image/video (up to 10 MB), or simply type what the caller said.',
  },
  {
    number: '02',
    title: 'Hook Intervention Engine checks manipulation patterns',
    description:
      'Google Gemini extracts observed evidence from your input, and transparent deterministic server rules evaluate authority impersonation, arrest threats, secrecy, isolation, and money demands.',
  },
  {
    number: '03',
    title: 'Take calm protective action before loss occurs',
    description:
      'Get a clear risk assessment without confusing scores, listen to voice safety guidance, alert a trusted family member, or reach India’s official 1930 helpline immediately.',
  },
] as const;

const HOOK_WARNING_PATTERNS = [
  {
    title: 'Impersonated Authority',
    detail:
      'Callers pose as Police, CBI, Enforcement Directorate, Customs, TRAI, RBI, or Supreme Court officials—often wearing uniforms or showing fake badges on video.',
  },
  {
    title: 'Manufactured Panic & Arrest Threats',
    detail:
      'They claim your Aadhaar, SIM, bank account, or a courier parcel is linked to money laundering or narcotics and send fabricated arrest warrants.',
  },
  {
    title: 'Forced Secrecy & Video-Call Isolation',
    detail:
      'They order you to lock the door, keep your camera on continuously ("digital arrest"), and forbid calling family members under false threats of national secrecy.',
  },
  {
    title: 'Coercive Financial Clearance',
    detail:
      'They demand urgent transfers to a "safe verification account," ask for OTPs/PINs, or pressure you to install remote screen-sharing apps like AnyDesk.',
  },
] as const;

export function HomeSections({ onOpenHelp }: HomeSectionsProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6 lg:px-8">
      {/* How FraudShield Works */}
      <section aria-labelledby="how-it-works-heading">
        <p className="text-xs font-bold text-[var(--text-secondary)]">
          Three steps · No technical knowledge needed
        </p>
        <h2
          id="how-it-works-heading"
          className="font-display mt-2 text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl"
        >
          How FraudShield Works
        </h2>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
            >
              <p className="font-mono-tabular text-sm font-bold text-[var(--brand-orange)]">
                {step.number}.
              </p>
              <h3 className="font-display mt-2 text-xl font-bold text-[var(--text-primary)]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Digital Arrest Awareness — Stage 02: The Hook */}
      <section aria-labelledby="awareness-heading">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold text-[var(--text-secondary)]">
              Stage 02 · The Hook
            </p>
            <h2
              id="awareness-heading"
              className="font-display mt-2 text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl"
            >
              Why digital arrest scams work—and how to break the hook
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
              Once a scammer gets you on the line, Stage 02 (“The Hook”) uses
              fear, fake authority, and isolation to stop you from thinking
              clearly or checking with family. Recognizing the script breaks
              their control before any money leaves your bank.
            </p>
            <a
              href={OFFICIAL_RESOURCES.mhaAdvisoryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-[var(--text-primary)] underline decoration-[var(--brand-orange)] decoration-2 underline-offset-4 hover:opacity-80"
            >
              <span>Read Ministry of Home Affairs Advisory</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {HOOK_WARNING_PATTERNS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Real-World Awareness: More Common Frauds to Watch Out For */}
      <FraudAwarenessSection />

      {/* Orange Emergency Assistance Band */}
      <section
        aria-labelledby="emergency-band-heading"
        className="rounded-3xl bg-[var(--brand-orange)] p-6 text-[var(--text-primary)] sm:p-8 lg:p-10"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[var(--text-primary)]/80">
              Immediate assistance · Available without AI
            </p>
            <h2
              id="emergency-band-heading"
              className="font-display mt-1.5 text-3xl font-extrabold text-[var(--text-primary)]"
            >
              On a threatening call right now?
            </h2>
            <p className="mt-2 text-base font-medium leading-relaxed text-[var(--text-primary)]/90">
              Open Emergency Shield for calm step-by-step instructions, spoken
              voice guidance, a one-tap trusted-person message, and India’s
              official 1930 cybercrime helpline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--text-primary)] px-6 py-3 text-base font-bold text-[var(--bg-milk)] transition-opacity hover:opacity-90"
            >
              <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Open Emergency Shield</span>
            </button>

            <a
              href={OFFICIAL_RESOURCES.helplineTelHref}
              className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--bg-milk)] px-5 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-white"
            >
              <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Call 1930</span>
            </a>
          </div>
        </div>
      </section>

      {/* Privacy & AI Limitations Notice */}
      <section
        aria-labelledby="privacy-limitations-heading"
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
      >
        <h2
          id="privacy-limitations-heading"
          className="font-display text-xl font-extrabold text-[var(--text-primary)]"
        >
          Privacy & AI Limitations
        </h2>
        <div className="mt-4 grid gap-6 text-sm leading-relaxed text-[var(--text-secondary)] md:grid-cols-2">
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              How your data is handled
            </p>
            <p className="mt-1.5">
              Content you submit is sent only after your explicit consent to our
              server and processed via the Google Gemini API to return your
              safety assessment. FraudShield AI does not store audio, images,
              videos, or conversation logs in a database. Avoid sharing OTPs,
              PINs, passwords, or Aadhaar numbers.
            </p>
          </div>
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              What AI cannot verify
            </p>
            <p className="mt-1.5">
              Media authenticity is not verified—FraudShield AI does not claim
              to prove whether a voice or video is real or AI-generated, nor can
              it confirm that an unknown caller is legitimate. A web browser
              also cannot automatically monitor cellular or WhatsApp calls.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
